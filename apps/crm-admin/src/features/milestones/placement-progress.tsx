import { reviewTopic } from "../reviews/reviews";
import { useState } from "react";
import { Badge, Button, EmptyState, FieldGroup, Input, Panel, Select } from "@social-crm/ui";
import {
  useApplicationsQuery,
  useConfirmDepartureMutation,
  useDepartureCheckQuery,
  usePermissions,
  useSaveContractVisaMutation,
  useSaveFlightMutation,
  useTrainingFinanceByLeadQuery,
  type ApplicationRecord,
  type DepartureBlocker,
  type VisaStatus
} from "@social-crm/api";
import { currentSlot } from "../applications/slots";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { TrainingFinanceDetailPage } from "../training-finance/training-finance-detail-page";
import { DepartureCorrections } from "./departure-corrections";
import { contractVisaProblem, formatDay, formatFlight, isSelected, pickPlacement, removesSavedDate, vietnamToday } from "./milestones";

const VISA_STATUSES: { value: VisaStatus; en: string; vi: string }[] = [
  { value: "none", en: "Not applied", vi: "Chưa nộp" },
  { value: "in_progress", en: "In progress", vi: "Đang xử lý" },
  { value: "received", en: "Received", vi: "Đã nhận" },
  { value: "rejected", en: "Rejected", vi: "Bị từ chối" }
];

/** Contract and visa, flight and departure, and costs for those who may see them. */
export function PlacementProgress({ leadId }: { leadId: string }) {
  const { copy } = useI18n();
  const { canViewFinance } = usePermissions();
  const applicationsQuery = useApplicationsQuery({ offset: 0, limit: 50, leadId }, { enabled: Boolean(leadId) });
  const costsQuery = useTrainingFinanceByLeadQuery(leadId, { enabled: canViewFinance });
  const placement = pickPlacement(applicationsQuery.data?.data ?? []);
  // Costs stay with the application they were recorded for. Old records may have none.
  const records = costsQuery.data ?? [];
  const costs = placement ? records.find((r) => r.application_id === placement.id) ?? records.find((r) => !r.application_id) : records[0];

  return (
    <div className="space-y-4">
      {placement ? (
        <>
          {/* A new revision means saved elsewhere or just now: start again from it. */}
          <ContractVisaPanel key={`contract-${placement.id}-${placement.revision}`} application={placement} />
          <FlightPanel key={`flight-${placement.id}-${placement.revision}`} application={placement} />
        </>
      ) : applicationsQuery.isSuccess ? (
        <Panel title={copy({ en: "Contract, visa and flight", vi: "Hợp đồng, visa và lịch bay" })}>
          <EmptyState
            title={copy({ en: "No application yet", vi: "Chưa có ứng tuyển" })}
            description={copy({
              en: "Match the candidate to an order first. The contract, visa and flight belong to that application.",
              vi: "Hãy ghép ứng viên với một đơn hàng trước. Hợp đồng, visa và lịch bay sẽ được lưu theo ứng tuyển đó."
            })}
          />
        </Panel>
      ) : null}
      {canViewFinance && costsQuery.isSuccess ? (
        <TrainingFinanceDetailPage key={costs?.id ?? `new-${placement?.id}`} embeddedRecordId={costs?.id ?? "new"} embeddedLeadId={leadId} />
      ) : null}
    </div>
  );
}

function ContractVisaPanel({ application }: { application: ApplicationRecord }) {
  const { copy } = useI18n();
  const { canRecordContractVisa } = usePermissions();
  const save = useSaveContractVisaMutation();
  const saved = {
    contractDate: application.contractDate ?? "",
    visaStatus: application.visaStatus ?? "",
    visaDate: application.visaDate ?? "",
    reason: ""
  };
  const [form, setForm] = useState(saved);

  const hasSlot = Boolean(currentSlot(application));
  const selected = isSelected(application);
  const locked = !canRecordContractVisa || !selected || !hasSlot || Boolean(application.departedOn);
  const dirty = form.contractDate !== saved.contractDate || form.visaStatus !== saved.visaStatus || form.visaDate !== saved.visaDate;
  const problem = dirty ? contractVisaProblem(application, form, vietnamToday()) : null;

  return (
    <Panel
      title={copy({ en: "Contract and visa", vi: "Hợp đồng và visa" })}
      subtitle={application.order?.name}
      action={!canRecordContractVisa ? <Badge tone="neutral">{copy({ en: "Read only", vi: "Chỉ xem" })}</Badge> : undefined}
    >
      <FieldGroup columns={3}>
        <Input
          label={copy({ en: "Contract signed on", vi: "Ngày ký hợp đồng" })}
          type="date"
          max={vietnamToday()}
          value={form.contractDate}
          disabled={locked}
          onChange={(e) => setForm({ ...form, contractDate: e.target.value })}
        />
        <Select
          label={copy({ en: "Visa status", vi: "Trạng thái visa" })}
          value={form.visaStatus}
          disabled={locked}
          onChange={(e) => setForm({ ...form, visaStatus: e.target.value, visaDate: e.target.value === "received" ? form.visaDate : "" })}
        >
          <option value="">{copy({ en: "— Not set —", vi: "— Chưa đặt —" })}</option>
          {VISA_STATUSES.map((status) => (
            <option key={status.value} value={status.value}>{copy(status)}</option>
          ))}
        </Select>
        <Input
          label={copy({ en: "Visa issued on", vi: "Ngày cấp visa" })}
          type="date"
          max={vietnamToday()}
          value={form.visaDate}
          disabled={locked || form.visaStatus !== "received"}
          onChange={(e) => setForm({ ...form, visaDate: e.target.value })}
        />
      </FieldGroup>
      {!locked && removesSavedDate(application, form) ? (
        <div className="mt-3">
          <Input
            label={copy({ en: "Reason for removing the date", vi: "Lý do xóa ngày đã lưu" })}
            maxLength={500}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
        </div>
      ) : null}
      {!selected && !application.departedOn ? (
        <p className="mt-3 text-sm text-slate-500">
          {copy({
            en: "You can enter these once the candidate has been selected for the order.",
            vi: "Bạn có thể nhập mục này sau khi ứng viên trúng tuyển đơn hàng."
          })}
        </p>
      ) : null}
      {selected && !hasSlot ? (
        <p className="mt-3 text-sm text-slate-500">
          {copy({ en: "You can enter these once the candidate has a slot on the order.", vi: "Bạn có thể nhập mục này sau khi ứng viên được phân suất trong đơn hàng." })}
        </p>
      ) : null}
      {!locked ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            disabled={!dirty || Boolean(problem) || save.isPending}
            onClick={() =>
              save.mutate({
                id: application.id,
                requestId: crypto.randomUUID(),
                expectedRevision: application.revision,
                contractDate: form.contractDate || null,
                visaStatus: (form.visaStatus || null) as VisaStatus | null,
                visaDate: form.visaDate || null,
                reason: form.reason.trim() || undefined
              })
            }
          >
            {save.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save contract and visa", vi: "Lưu hợp đồng và visa" })}
          </Button>
          {problem ? <span role="alert" className="text-sm text-rose-600">{copy(problem)}</span> : null}
        </div>
      ) : null}
    </Panel>
  );
}

function FlightPanel({ application }: { application: ApplicationRecord }) {
  const { copy, formatDocumentType } = useI18n();
  const { canConfirmDeparture } = usePermissions();
  const save = useSaveFlightMutation();
  const [flightDate, setFlightDate] = useState(application.flightDate ?? "");
  const [flightTime, setFlightTime] = useState(application.flightTime ?? "");
  const [flightNumber, setFlightNumber] = useState(application.flightNumber ?? "");
  const [confirming, setConfirming] = useState(false);
  // Carried over from before departures were confirmed: the lead has left, the date may be missing.
  const departed = Boolean(application.departedOn) || application.lead?.status === "departed";
  const check = useDepartureCheckQuery(departed || !isSelected(application) ? null : application);
  const today = vietnamToday();

  if (departed) {
    return (
      <Panel title={copy({ en: "Flight", vi: "Lịch bay" })} action={<Badge tone="success">{copy({ en: "Departed", vi: "Đã xuất cảnh" })}</Badge>}>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <Fact label={copy({ en: "Actual departure", vi: "Ngày xuất cảnh thực tế" })} value={application.departedOn ? formatDay(application.departedOn) : copy({ en: "Not recorded", vi: "Chưa ghi nhận" })} />
          {application.flightDate ? <Fact label={copy({ en: "Planned flight", vi: "Ngày bay dự kiến" })} value={formatFlight(application)} /> : null}
          {application.departureConfirmedBy ? <Fact label={copy({ en: "Confirmed by", vi: "Người xác nhận" })} value={application.departureConfirmedBy} /> : null}
          {application.departureNote ? <Fact label={copy({ en: "Note", vi: "Ghi chú" })} value={application.departureNote} /> : null}
        </dl>
        <DepartureCorrections application={application} />
      </Panel>
    );
  }

  const blockerText = (blocker: DepartureBlocker) => {
    switch (blocker.code) {
      case "lead_status":
        return copy({ en: "The lead is not at the visa step.", vi: "Hồ sơ chưa ở bước xử lý visa." });
      case "application_status":
        return copy({ en: "The application is not “Ready to depart”.", vi: "Ứng tuyển chưa ở trạng thái Sẵn sàng xuất cảnh." });
      case "contract":
        return copy({ en: "There is no contract date.", vi: "Chưa có ngày ký hợp đồng." });
      case "visa":
        return copy({ en: "The visa has not been received.", vi: "Chưa nhận visa." });
      case "form":
        return copy({ en: "Not confirmed on the standard form: ", vi: "Form chuẩn chưa xác nhận: " }) + blocker.details.join(", ");
      case "issues":
        return copy({ en: "Issues to solve: ", vi: "Vướng mắc cần xử lý: " }) + blocker.details.map((topic) => copy(reviewTopic(topic))).join(", ");
      case "documents":
        return copy({ en: "Documents to verify: ", vi: "Giấy tờ cần xác minh: " }) + blocker.details.map(formatDocumentType).join(", ");
    }
  };
  const ready = check.data?.ready ?? false;
  const dayChanged = flightDate !== (application.flightDate ?? "");
  const dirty = dayChanged || flightTime !== (application.flightTime ?? "") || flightNumber.trim().toUpperCase() !== (application.flightNumber ?? "");
  const past = dayChanged && Boolean(flightDate) && flightDate < today;
  const overdue = Boolean(application.flightDate && application.flightDate < today);

  return (
    <Panel
      title={copy({ en: "Flight", vi: "Lịch bay" })}
      subtitle={copy({
        en: "The planned date does not change the lead's step. Confirm the departure once the person has actually left.",
        vi: "Ngày bay dự kiến không làm thay đổi bước của hồ sơ. Hãy xác nhận xuất cảnh khi người lao động đã thực sự lên đường."
      })}
      action={!canConfirmDeparture ? <Badge tone="neutral">{copy({ en: "Read only", vi: "Chỉ xem" })}</Badge> : undefined}
    >
      <FieldGroup columns={3}>
        <Input
          label={copy({ en: "Planned flight", vi: "Ngày bay dự kiến" })}
          type="date"
          min={today}
          value={flightDate}
          disabled={!canConfirmDeparture || (!ready && !application.flightDate)}
          onChange={(e) => {
            setFlightDate(e.target.value);
            // Without a date there is no flight.
            if (!e.target.value) {
              setFlightTime("");
              setFlightNumber("");
            }
          }}
        />
        <Input
          label={copy({ en: "Flight time (optional)", vi: "Giờ bay (nếu có)" })}
          type="time"
          value={flightTime}
          disabled={!canConfirmDeparture || !flightDate}
          onChange={(e) => setFlightTime(e.target.value)}
        />
        <Input
          label={copy({ en: "Flight number (optional)", vi: "Số hiệu chuyến bay (nếu có)" })}
          placeholder={copy({ en: "For example VN578", vi: "Ví dụ: VN578" })}
          maxLength={20}
          value={flightNumber}
          disabled={!canConfirmDeparture || !flightDate}
          onChange={(e) => setFlightNumber(e.target.value)}
        />
      </FieldGroup>
      {overdue ? (
        <p className="mt-3 text-sm font-medium text-amber-800">
          {copy({ en: "The planned date has passed. Confirm the departure or choose another date.", vi: "Đã qua ngày bay dự kiến. Hãy xác nhận xuất cảnh hoặc chọn ngày khác." })}
        </p>
      ) : null}
      {check.data && !ready ? (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <div className="font-semibold">{copy({ en: "Not ready to depart yet", vi: "Chưa đủ điều kiện xuất cảnh" })}</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {check.data.blockers.map((blocker) => <li key={blocker.code}>{blockerText(blocker)}</li>)}
          </ul>
        </div>
      ) : null}
      {canConfirmDeparture ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            disabled={!dirty || past || (Boolean(flightDate) && !ready) || save.isPending}
            onClick={() => save.mutate({ id: application.id, requestId: crypto.randomUUID(), expectedRevision: application.revision, flightDate: flightDate || null, flightTime: flightTime || null, flightNumber: flightNumber.trim() || null })}
          >
            {save.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save flight", vi: "Lưu lịch bay" })}
          </Button>
          <Button disabled={!ready || dirty} onClick={() => setConfirming(true)}>
            {copy({ en: "Confirm departure", vi: "Xác nhận đã xuất cảnh" })}
          </Button>
          {past ? <span role="alert" className="text-sm text-rose-600">{copy({ en: "Choose a date from today on.", vi: "Hãy chọn ngày từ hôm nay trở đi." })}</span> : null}
        </div>
      ) : null}
      {confirming ? <ConfirmDepartureDialog application={application} onClose={() => setConfirming(false)} /> : null}
    </Panel>
  );
}

function ConfirmDepartureDialog({ application, onClose }: { application: ApplicationRecord; onClose: () => void }) {
  const { copy } = useI18n();
  const confirm = useConfirmDepartureMutation();
  const today = vietnamToday();
  const [departedOn, setDepartedOn] = useState(application.flightDate && application.flightDate <= today ? application.flightDate : today);
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const validDate = Boolean(departedOn) && departedOn <= today && departedOn >= (application.visaDate ?? "");

  return (
    <ConfirmationDialog
      open
      title={copy({ en: "Confirm departure", vi: "Xác nhận đã xuất cảnh" })}
      description={copy({
        en: "The lead moves to Departed. A mistake can only be corrected with the approval of someone else.",
        vi: "Hồ sơ sẽ chuyển sang Đã xuất cảnh. Nếu xác nhận nhầm, bạn cần gửi yêu cầu đính chính để người khác duyệt."
      })}
      details={[
        { label: copy({ en: "Order", vi: "Đơn hàng" }), value: application.order?.name ?? "—" },
        { label: copy({ en: "Planned flight", vi: "Ngày bay dự kiến" }), value: application.flightDate ? formatFlight(application) : copy({ en: "Not scheduled", vi: "Chưa lên lịch" }) }
      ]}
      confirmLabel={copy({ en: "Confirm departure", vi: "Xác nhận đã xuất cảnh" })}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={!checked || !validDate}
      isPending={confirm.isPending}
      onCancel={onClose}
      onConfirm={() =>
        confirm.mutate(
          { id: application.id, requestId: crypto.randomUUID(), expectedRevision: application.revision, departedOn, note: note.trim() || undefined },
          { onSettled: onClose }
        )
      }
    >
      <div className="mt-4 space-y-3 text-left">
        <Input
          label={copy({ en: "Actual departure date", vi: "Ngày xuất cảnh thực tế" })}
          type="date"
          min={application.visaDate ?? undefined}
          max={today}
          value={departedOn}
          hint={validDate ? undefined : copy({ en: "Choose a date between the visa date and today.", vi: "Hãy chọn ngày từ ngày cấp visa đến hôm nay." })}
          onChange={(e) => setDepartedOn(e.target.value)}
        />
        <Input label={copy({ en: "Note (optional)", vi: "Ghi chú (không bắt buộc)" })} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          {copy({ en: "I have verified that this person has actually left the country.", vi: "Tôi đã xác minh người lao động thực tế đã xuất cảnh." })}
        </label>
      </div>
    </ConfirmationDialog>
  );
}

function Fact(props: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[13px] text-slate-500">{props.label}</dt>
      <dd className="font-medium text-slate-900">{props.value}</dd>
    </div>
  );
}
