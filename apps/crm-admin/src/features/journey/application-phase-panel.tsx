import { useState } from "react";
import { Badge, Button, Input, Select } from "@social-crm/ui";
import {
  useApplicationsQuery,
  useDeleteApplicationMutation,
  useOrdersQuery,
  usePermissions,
  useRequestedOrdersQuery,
  useRecordInterviewSituationMutation,
  useUpdateApplicationMutation,
  type ApplicationRecord,
  type CandidateRef,
  type InterviewSituation,
} from "@social-crm/api";
import { useI18n } from "@/i18n";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import {
  applicationStatusOptions,
  applicationToDraft,
  CLOSING_LABELS,
  hasApplicationNextStatus,
  isDraftDirty,
  isOpenApplication,
  isRecruiting,
  requiresInterviewDate,
  toDateInputValue,
  toneForApplicationStatus,
  type ApplicationDraft,
} from "../applications/application-logic";
import { PositionStatus } from "../applications/position-status";
import { CRITERIA } from "../applications/criteria";
import { matchReason } from "../applications/match-reason";
import { SlotControls, SlotHistory } from "../applications/slot-controls";
import { currentSlot, slotOfApplication } from "../applications/slots";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { CloseApplicationDialog } from "./close-application-dialog";
import { NominatePanel } from "./nominate-panel";

/**
 * Journey §3: the current application, or the check and nomination when there is
 * none, and every earlier attempt below. The rules live in application-logic and
 * on the server.
 */
export function ApplicationPhasePanel(props: {
  leadId: string;
  leadStatus: string;
  candidate: CandidateRef | null;
  /** Order-first flow: pre-select and lock the target order. */
  presetOrderId?: string;
}) {
  const { copy } = useI18n();
  const query = useApplicationsQuery({ offset: 0, limit: 50, leadId: props.leadId }, { enabled: Boolean(props.leadId) });
  const requested = useRequestedOrdersQuery(props.leadId);
  const [chosen, setOrderId] = useState(props.presetOrderId);
  // Starts at the order with an exception to work on, when there is one.
  const orderId = chosen ?? requested.data?.[0] ?? "";
  const applications = query.data?.data ?? [];
  const current = applications.find(isOpenApplication);
  const closed = applications.filter((application) => !isOpenApplication(application));

  if (query.isPending) return <p className="text-sm text-slate-500">{copy({ en: "Loading…", vi: "Đang tải…" })}</p>;
  if (query.isError) return <p className="text-sm text-rose-700">{copy({ en: "The applications could not be loaded.", vi: "Không tải được các lần ứng tuyển." })}</p>;

  return (
    <div className="space-y-6">
      {current ? (
        // A new revision means saved elsewhere or just now: start again from it.
        <CurrentApplication key={`${current.id}-${current.revision}`} application={current} />
      ) : (
        <NominatePanel
          leadId={props.leadId}
          leadStatus={props.leadStatus.toLowerCase()}
          candidate={props.candidate}
          orderId={orderId}
          onOrderChange={setOrderId}
          locked={Boolean(props.presetOrderId)}
        />
      )}
      {closed.length ? <ClosedApplications applications={closed} onApplyAgain={current || props.presetOrderId ? undefined : setOrderId} /> : null}
    </div>
  );
}

/** Every criterion missed at the last check had an approved exception. */
const byException = ({ matchResult }: ApplicationRecord) =>
  Boolean(matchResult && !matchResult.eligible && matchResult.gaps?.length && matchResult.gaps.every((gap) => matchResult.exceptions?.includes(gap)));

/** The contract step needs a slot. */
const waitsForSlot = (application: ApplicationRecord) => application.status === "interview_passed" && !currentSlot(application);

function CurrentApplication({ application }: { application: ApplicationRecord }) {
  const { copy, formatApplicationStatus } = useI18n();
  const { canManageRecruitment, isAdmin } = usePermissions();
  const updateApplication = useUpdateApplicationMutation();
  const deleteApplication = useDeleteApplicationMutation();
  const [draft, setDraft] = useState<ApplicationDraft>(() => applicationToDraft(application));
  const [dialog, setDialog] = useState<"delete" | "close" | InterviewSituation | null>(null);

  const hasNextStatus = hasApplicationNextStatus(application.status) && !waitsForSlot(application);
  const missingInterviewDate = requiresInterviewDate(draft.status) && !draft.interviewDate;
  const dirty = isDraftDirty(application, draft);
  const waitingForInterview = application.status === "interview_scheduled";
  const canDelete = isAdmin && ["matching", "referred"].includes(application.status);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium text-slate-400">{copy({ en: "Order", vi: "Đơn hàng" })}</span>
        <span className="text-sm font-semibold text-slate-900">{application.order?.name ?? application.order_id}</span>
        <Badge tone={toneForApplicationStatus(application.status)}>{formatApplicationStatus(application.status)}</Badge>
        {application.situation ? (
          <Badge tone="warning">
            {application.situation === "no_show" ? copy({ en: "Missed the interview", vi: "Vắng phỏng vấn" }) : copy({ en: "Interview postponed", vi: "Hoãn phỏng vấn" })}
          </Badge>
        ) : null}
      </div>
      {application.situation && application.situationNote ? <p className="text-sm text-slate-600">{application.situationNote}</p> : null}
      <PositionStatus application={application} />
      <SlotControls item={slotOfApplication(application)} orderId={application.order_id} personName={application.lead?.displayName ?? application.lead?.fullName} />
      <SlotHistory slots={application.slots ?? []} />
      {byException(application) ? (
        <p className="text-sm text-slate-600">
          {copy({ en: "Nominated with an approved exception for: ", vi: "Ứng viên được tiến cử theo ngoại lệ đã duyệt cho tiêu chí: " })}
          {application.matchResult!.exceptions!.map((criterion) => copy(CRITERIA[criterion])).join(", ")}.
        </p>
      ) : application.matchResult && !application.matchResult.eligible ? (
        <p className="text-sm text-amber-800">
          {copy({ en: "The last check: the requirements are not met. ", vi: "Lần đối chiếu gần nhất: ứng viên chưa đáp ứng yêu cầu tuyển. " })}
          {application.matchResult.rejectReason ? copy(matchReason(application.matchResult.rejectReason)) : ""}
        </p>
      ) : null}

      {canManageRecruitment ? (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <Select
              label={copy({ en: "Step", vi: "Bước ứng tuyển" })}
              value={draft.status}
              onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}
              disabled={!hasNextStatus}
            >
              {applicationStatusOptions(application.status).map((status) => (
                <option key={status} value={status}>
                  {formatApplicationStatus(status)}
                </option>
              ))}
            </Select>
            <Input
              label={copy({ en: "Interview date", vi: "Ngày phỏng vấn" })}
              type="date"
              value={draft.interviewDate}
              hint={missingInterviewDate ? copy({ en: "This step needs an interview date.", vi: "Bước này cần có ngày phỏng vấn." }) : undefined}
              onChange={(e) => setDraft((d) => ({ ...d, interviewDate: e.target.value }))}
            />
          </div>
          {waitsForSlot(application) ? (
            <p className="text-sm text-slate-500">{application.positionPending ? copy({ en: "The next step opens once the position is confirmed and this person has a slot.", vi: "Bạn có thể chuyển sang bước tiếp theo sau khi vị trí được xác nhận và ứng viên được phân suất." }) : copy({ en: "The next step opens once this person has a slot.", vi: "Bạn có thể chuyển sang bước tiếp theo sau khi ứng viên được phân suất." })}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={!dirty || missingInterviewDate || updateApplication.isPending}
              onClick={() => updateApplication.mutate({ id: application.id, expectedRevision: application.revision, status: draft.status, interviewDate: draft.interviewDate || undefined })}
            >
              {updateApplication.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save", vi: "Lưu" })}
            </Button>
            {waitingForInterview && toDateInputValue(application.interviewDate) <= vietnamToday() ? (
              <Button variant="secondary" onClick={() => setDialog("no_show")}>{copy({ en: "Record a missed interview", vi: "Ghi vắng phỏng vấn" })}</Button>
            ) : null}
            {waitingForInterview ? (
              <Button variant="secondary" onClick={() => setDialog("postponed")}>{copy({ en: "Postpone interview", vi: "Hoãn phỏng vấn" })}</Button>
            ) : null}
            {!application.departedOn ? (
              <Button variant="secondary" onClick={() => setDialog("close")}>{copy({ en: "Close application…", vi: "Đóng ứng tuyển…" })}</Button>
            ) : null}
            {canDelete ? (
              <Button variant="danger" onClick={() => setDialog("delete")}>{copy({ en: "Delete record", vi: "Xóa bản ghi" })}</Button>
            ) : null}
          </div>
        </>
      ) : (
        <p className="text-xs text-slate-500">{copy({ en: "Only recruitment staff can change this.", vi: "Chỉ nhân viên tuyển dụng được thay đổi phần này." })}</p>
      )}

      {dialog === "close" ? <CloseApplicationDialog application={application} onClose={() => setDialog(null)} /> : null}
      {dialog === "no_show" || dialog === "postponed" ? <SituationDialog application={application} situation={dialog} onClose={() => setDialog(null)} /> : null}
      <ConfirmationDialog
        open={dialog === "delete"}
        title={copy({ en: "Delete this record?", vi: "Xóa bản ghi ứng tuyển này?" })}
        description={copy({
          en: "Only for a nomination made by mistake. It disappears from the history. Otherwise close it.",
          vi: "Chỉ dùng khi tiến cử nhầm, vì bản ghi sẽ không còn trong lịch sử. Trong các trường hợp khác, hãy đóng ứng tuyển.",
        })}
        details={[{ label: copy({ en: "Order", vi: "Đơn hàng" }), value: application.order?.name ?? application.order_id }]}
        confirmLabel={copy({ en: "Delete record", vi: "Xóa bản ghi" })}
        pendingLabel={copy({ en: "Deleting…", vi: "Đang xóa…" })}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        error={deleteApplication.isError ? getRequestErrorMessage(deleteApplication.error, { en: "It could not be deleted.", vi: "Không xóa được bản ghi." }) : undefined}
        isPending={deleteApplication.isPending}
        onCancel={() => setDialog(null)}
        onConfirm={() => deleteApplication.mutate({ id: application.id, leadId: application.lead_id }, { onSuccess: () => setDialog(null) })}
      />
    </div>
  );
}

function SituationDialog(props: { application: ApplicationRecord; situation: InterviewSituation; onClose: () => void }) {
  const { copy } = useI18n();
  const record = useRecordInterviewSituationMutation();
  const [note, setNote] = useState("");
  return (
    <ConfirmationDialog
      open
      title={props.situation === "no_show" ? copy({ en: "Record a missed interview", vi: "Ghi nhận vắng phỏng vấn" }) : copy({ en: "Postpone the interview", vi: "Hoãn phỏng vấn" })}
      description={copy({
        en: "The application stays open. Enter a new interview date when you have one.",
        vi: "Ứng tuyển vẫn đang được xử lý. Khi có lịch mới, bạn hãy nhập lại ngày phỏng vấn.",
      })}
      confirmLabel={copy({ en: "Save", vi: "Lưu" })}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={!note.trim()}
      error={record.isError ? getRequestErrorMessage(record.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
      isPending={record.isPending}
      onCancel={props.onClose}
      onConfirm={() =>
        record.mutate(
          { id: props.application.id, requestId: crypto.randomUUID(), expectedRevision: props.application.revision, situation: props.situation, note: note.trim() },
          { onSuccess: props.onClose },
        )
      }
    >
      <div className="mt-4 text-left">
        <Input label={copy({ en: "What is this based on?", vi: "Căn cứ hoặc lý do" })} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </ConfirmationDialog>
  );
}

function ClosedApplications(props: { applications: ApplicationRecord[]; onApplyAgain?: (orderId: string) => void }) {
  const { copy, formatApplicationStatus } = useI18n();
  const { canManageRecruitment } = usePermissions();
  const orders = useOrdersQuery().data ?? [];
  return (
    <section>
      <h3 className="text-sm font-semibold text-slate-900">{copy({ en: "Earlier applications", vi: "Các lần ứng tuyển trước" })}</h3>
      <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
        {props.applications.map((application, index) => {
          const order = orders.find((item) => item.id === application.order_id);
          const facts = [
            application.interviewDate && copy({ en: "interview", vi: "phỏng vấn" }) + ` ${formatDay(toDateInputValue(application.interviewDate))}`,
            application.contractDate && copy({ en: "contract", vi: "hợp đồng" }) + ` ${formatDay(application.contractDate)}`,
            application.visaDate && copy({ en: "visa", vi: "visa" }) + ` ${formatDay(application.visaDate)}`,
            application.flightDate && copy({ en: "planned flight", vi: "lịch bay" }) + ` ${formatDay(application.flightDate)}`,
          ].filter(Boolean);
          return (
            <li key={application.id} className="flex flex-wrap items-start justify-between gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                  {[application.order?.name ?? application.order_id, application.position?.name].filter(Boolean).join(" · ")}
                  <Badge tone="neutral">{application.closedAs ? copy(CLOSING_LABELS[application.closedAs]) : formatApplicationStatus(application.status)}</Badge>
                </div>
                {application.rejectReason ? <p className="text-slate-600">{application.rejectReason}</p> : null}
                <p className="text-xs text-slate-500">
                  {[
                    application.closedAt && copy({ en: "Closed on ", vi: "Đóng ngày " }) + formatDay(vietnamToday(new Date(application.closedAt))),
                    application.closedBy,
                    ...facts,
                  ].filter(Boolean).join(" · ")}
                </p>
                <SlotControls item={slotOfApplication(application)} orderId={application.order_id} personName={application.lead?.displayName ?? application.lead?.fullName} />
                <SlotHistory slots={application.slots ?? []} />
              </div>
              {/* Only the latest one, and only while its order still recruits. */}
              {index === 0 && props.onApplyAgain && canManageRecruitment && order && isRecruiting(order) ? (
                <Button variant="secondary" onClick={() => props.onApplyAgain!(order.id)}>{copy({ en: "Apply again", vi: "Ứng tuyển lại" })}</Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
