import { useState } from "react";
import { Badge, Button, Input, Select } from "@social-crm/ui";
import {
  useDecideCorrectionMutation,
  useDepartureCorrectionsQuery,
  usePermissions,
  useRequestCorrectionMutation,
  type ApplicationRecord,
  type DepartureCorrection
} from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { useWhen } from "../leads/lead-archive";
import { formatDay, vietnamToday } from "./milestones";

const KINDS = {
  date: { en: "Wrong departure date", vi: "Sai ngày xuất cảnh thực tế" },
  undo: { en: "Confirmed by mistake, the person has not left", vi: "Xác nhận nhầm, người lao động chưa xuất cảnh" }
};
const STATUSES = {
  pending: { en: "Waiting for a decision", vi: "Chờ duyệt", tone: "warning" },
  approved: { en: "Approved", vi: "Đã duyệt", tone: "success" },
  rejected: { en: "Refused", vi: "Không duyệt", tone: "neutral" }
} as const;

/** Correcting a confirmed departure: one person asks, another decides. */
export function DepartureCorrections({ application }: { application: ApplicationRecord }) {
  const { copy } = useI18n();
  const { user, canConfirmDeparture, canApproveCorrection } = usePermissions();
  const query = useDepartureCorrectionsQuery(application.id);
  const [asking, setAsking] = useState(false);
  const [deciding, setDeciding] = useState<{ correction: DepartureCorrection; approve: boolean } | null>(null);
  const corrections = query.data ?? [];
  const pending = corrections.some((c) => c.status === "pending");

  if (!corrections.length && !canConfirmDeparture) return null;
  return (
    <div className="mt-4 border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">{copy({ en: "Corrections of the departure", vi: "Đính chính xuất cảnh" })}</h4>
          <p className="text-[13px] text-slate-500">
            {copy({ en: "Use this for a wrong date or a mistaken confirmation. A different person has to approve.", vi: "Dùng khi ghi sai ngày hoặc xác nhận nhầm. Yêu cầu phải được một người khác duyệt." })}
          </p>
        </div>
        {canConfirmDeparture && query.isSuccess && !pending ? (
          <Button variant="secondary" size="sm" onClick={() => setAsking(true)}>{copy({ en: "Ask for a correction", vi: "Yêu cầu đính chính" })}</Button>
        ) : null}
      </div>
      {corrections.length ? (
        <ul className="mt-3 space-y-3">
          {corrections.map((correction) => (
            <li key={correction.id} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
              <CorrectionText correction={correction} />
              {correction.status !== "pending" || !canApproveCorrection ? null : correction.requestedBy === user?.username ? (
                <p className="mt-2 text-[13px] text-slate-500">{copy({ en: "You asked for this, so someone else has to decide.", vi: "Bạn là người gửi yêu cầu nên cần một người khác duyệt." })}</p>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {correction.applicationRevision === application.revision ? (
                    <Button size="sm" onClick={() => setDeciding({ correction, approve: true })}>{copy({ en: "Approve", vi: "Duyệt đính chính" })}</Button>
                  ) : (
                    <span className="text-[13px] text-amber-800">
                      {copy({ en: "The departure changed after this was sent. Refuse it, so it can be sent again.", vi: "Thông tin xuất cảnh đã thay đổi sau khi gửi yêu cầu. Hãy từ chối để người yêu cầu gửi lại." })}
                    </span>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => setDeciding({ correction, approve: false })}>{copy({ en: "Refuse", vi: "Không duyệt" })}</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {asking ? <RequestDialog application={application} onClose={() => setAsking(false)} /> : null}
      {deciding ? <DecisionDialog application={application} {...deciding} onClose={() => setDeciding(null)} /> : null}
    </div>
  );
}

function CorrectionText({ correction }: { correction: DepartureCorrection }) {
  const { copy } = useI18n();
  const when = useWhen();
  const status = STATUSES[correction.status];
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={status.tone}>{copy(status)}</Badge>
        <span className="font-semibold text-slate-900">{copy(KINDS[correction.kind])}</span>
      </div>
      {correction.kind === "date" && correction.correctDate ? (
        <p className="mt-1">{correction.previousDate ? formatDay(correction.previousDate) : copy({ en: "Not recorded", vi: "Chưa ghi nhận" })} → {formatDay(correction.correctDate)}</p>
      ) : null}
      <p className="mt-1 break-words">{copy({ en: "Reason", vi: "Lý do" })}: {correction.reason}</p>
      <p className="break-words">{copy({ en: "Evidence", vi: "Căn cứ" })}: {correction.evidence}</p>
      <p className="text-[13px] text-slate-500">{correction.requestedBy} · {when(correction.createdAt)}</p>
      {correction.decidedBy ? (
        <p className="mt-1 break-words text-[13px] text-slate-600">{correction.decisionNote} · {correction.decidedBy} · {when(correction.decidedAt)}</p>
      ) : null}
    </>
  );
}

function RequestDialog({ application, onClose }: { application: ApplicationRecord; onClose: () => void }) {
  const { copy } = useI18n();
  const ask = useRequestCorrectionMutation();
  const today = vietnamToday();
  const [form, setForm] = useState({ kind: "date" as DepartureCorrection["kind"], correctDate: "", reason: "", evidence: "" });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const earliest = application.visaDate ?? application.contractDate ?? "";
  const validDate = Boolean(form.correctDate) && form.correctDate <= today && form.correctDate >= earliest && form.correctDate !== application.departedOn;

  return (
    <ConfirmationDialog
      open
      title={copy({ en: "Ask for a correction", vi: "Yêu cầu đính chính xuất cảnh" })}
      description={copy({ en: "Nothing changes until someone else approves.", vi: "Mốc xuất cảnh chỉ thay đổi sau khi một người khác duyệt yêu cầu." })}
      details={[{ label: copy({ en: "Recorded departure", vi: "Ngày xuất cảnh đã lưu" }), value: application.departedOn ? formatDay(application.departedOn) : copy({ en: "Not recorded", vi: "Chưa ghi nhận" }) }]}
      confirmLabel={copy({ en: "Send request", vi: "Gửi yêu cầu" })}
      pendingLabel={copy({ en: "Sending…", vi: "Đang gửi…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={!form.reason.trim() || !form.evidence.trim() || (form.kind === "date" && !validDate)}
      error={ask.isError ? getRequestErrorMessage(ask.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
      isPending={ask.isPending}
      onCancel={onClose}
      onConfirm={() =>
        ask.mutate(
          {
            id: application.id,
            requestId: crypto.randomUUID(),
            expectedRevision: application.revision,
            kind: form.kind,
            correctDate: form.kind === "date" ? form.correctDate : null,
            reason: form.reason.trim(),
            evidence: form.evidence.trim()
          },
          { onSuccess: onClose }
        )
      }
    >
      <div className="mt-4 space-y-3 text-left">
        <Select label={copy({ en: "What is wrong", vi: "Loại đính chính" })} value={form.kind} onChange={(e) => set({ kind: e.target.value as DepartureCorrection["kind"] })}>
          <option value="date">{copy(KINDS.date)}</option>
          <option value="undo">{copy(KINDS.undo)}</option>
        </Select>
        {form.kind === "date" ? (
          <Input
            label={copy({ en: "Correct departure date", vi: "Ngày xuất cảnh thực tế đúng" })}
            type="date"
            min={earliest || undefined}
            max={today}
            value={form.correctDate}
            hint={form.correctDate && !validDate ? copy({ en: "Choose another date, from the visa date to today.", vi: "Hãy chọn một ngày khác, từ ngày cấp visa đến hôm nay." }) : undefined}
            onChange={(e) => set({ correctDate: e.target.value })}
          />
        ) : (
          <p className="text-sm text-slate-600">
            {copy({
              en: "Once approved, the person goes back to the step before departure. The old flight stays in the history, and a new one has to be planned.",
              vi: "Sau khi được duyệt, hồ sơ sẽ quay về bước trước khi xuất cảnh. Lịch bay cũ được giữ trong lịch sử và cần nhập lịch bay mới."
            })}
          </p>
        )}
        <Input label={copy({ en: "Reason", vi: "Lý do" })} maxLength={500} value={form.reason} onChange={(e) => set({ reason: e.target.value })} />
        <Input label={copy({ en: "Evidence", vi: "Căn cứ xác minh" })} placeholder={copy({ en: "Ticket, exit stamp, call…", vi: "Vé máy bay, dấu xuất cảnh, cuộc gọi xác nhận…" })} maxLength={300} value={form.evidence} onChange={(e) => set({ evidence: e.target.value })} />
      </div>
    </ConfirmationDialog>
  );
}

function DecisionDialog({ application, correction, approve, onClose }: { application: ApplicationRecord; correction: DepartureCorrection; approve: boolean; onClose: () => void }) {
  const { copy } = useI18n();
  const decide = useDecideCorrectionMutation();
  const [note, setNote] = useState("");
  const description = !approve
    ? copy({ en: "The recorded departure stays as it is.", vi: "Mốc xuất cảnh hiện tại được giữ nguyên." })
    : correction.kind === "date"
      ? copy({ en: "The departure date is replaced. The old one stays in the history.", vi: "Ngày xuất cảnh sẽ được thay bằng ngày đúng. Ngày cũ được giữ trong lịch sử." })
      : copy({ en: "The person goes back to the step before departure, and the flight is removed.", vi: "Hồ sơ sẽ quay về bước trước khi xuất cảnh và lịch bay sẽ được gỡ bỏ." });

  return (
    <ConfirmationDialog
      open
      title={approve ? copy({ en: "Approve the correction", vi: "Duyệt đính chính" }) : copy({ en: "Refuse the correction", vi: "Không duyệt đính chính" })}
      description={description}
      confirmLabel={approve ? copy({ en: "Approve", vi: "Duyệt đính chính" }) : copy({ en: "Refuse", vi: "Không duyệt" })}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant={approve ? "primary" : "danger"}
      confirmDisabled={!note.trim()}
      error={decide.isError ? getRequestErrorMessage(decide.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
      isPending={decide.isPending}
      onCancel={onClose}
      onConfirm={() =>
        decide.mutate(
          { id: application.id, correctionId: correction.id, requestId: crypto.randomUUID(), expectedRevision: application.revision, approve, note: note.trim() },
          { onSuccess: onClose }
        )
      }
    >
      <div className="mt-4 text-left">
        <Input label={copy({ en: "Reason for the decision", vi: "Lý do quyết định" })} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </ConfirmationDialog>
  );
}
