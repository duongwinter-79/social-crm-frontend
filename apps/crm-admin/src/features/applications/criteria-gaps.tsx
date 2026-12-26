import { useState, type ReactNode } from "react";
import { Badge, Button, Input, Select } from "@social-crm/ui";
import { useExceptionStepMutation, usePermissions, useRequestExceptionsMutation, type Assessment, type Criterion, type CriterionGap, type ExceptionStep, type FactoryResponse } from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { useI18n } from "@/i18n";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { canRequest, CRITERIA, EXCEPTION_STATES, gapFacts, isMandatory, readyToApprove, RESPONSES } from "./criteria";

const AREA = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const day = (value: string) => formatDay(vietnamToday(new Date(value)));

/** Every criterion the person misses for this order or position, and the exception for each. It nominates nobody. */
export function CriteriaGaps({ leadId, orderId, assessment }: { leadId: string; orderId: string; assessment: Assessment }) {
  const { copy } = useI18n();
  const { canManageRecruitment } = usePermissions();
  if (!assessment.gaps.length) return null;
  const mandatory = assessment.gaps.some(isMandatory);
  const askable = mandatory ? [] : assessment.gaps.filter(canRequest);
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 px-3.5 py-3">
      <h4 className="text-sm font-semibold text-slate-900">{copy({ en: "Criteria not met", vi: "Tiêu chí chưa đáp ứng" })}</h4>
      <ul className="divide-y divide-slate-100">
        {/* A saved step gives a new revision, so its form closes. */}
        {assessment.gaps.map((gap) => <Gap key={`${gap.criterion}-${gap.exception?.id}-${gap.exception?.revision}`} gap={gap} />)}
      </ul>
      {mandatory ? (
        <p className="text-sm text-rose-800">
          {copy({ en: "A mandatory condition is not met or data is missing, so no exception can be requested.", vi: "Hồ sơ còn thiếu thông tin hoặc không đạt điều kiện bắt buộc, nên chưa thể đề xuất ngoại lệ." })}
        </p>
      ) : askable.length && canManageRecruitment ? (
        <RequestForm key={askable.map((gap) => gap.criterion).join()} leadId={leadId} orderId={orderId} positionId={assessment.position?.id} gaps={askable} />
      ) : null}
    </section>
  );
}

function Gap({ gap }: { gap: CriterionGap }) {
  const { copy } = useI18n();
  const { user, canManageOrders, canApproveException } = usePermissions();
  const [form, setForm] = useState<"respond" | "approve" | "reject" | number | null>(null);
  const { exception } = gap;
  const facts = gapFacts(gap);
  const state = EXCEPTION_STATES[gap.state];
  const waiting = gap.state === "pending";
  const own = exception?.requestedBy === user?.username;
  const close = () => setForm(null);
  return (
    <li className="space-y-2 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="text-slate-900">{copy(CRITERIA[gap.criterion])}</strong>
        {gap.actual === null ? <Badge tone="danger">{copy({ en: "Missing data", vi: "Thiếu thông tin" })}</Badge>
          : !gap.negotiable ? <Badge tone="danger">{copy({ en: "Mandatory", vi: "Điều kiện bắt buộc" })}</Badge>
            : <Badge tone={state.tone}>{copy(state.label)}</Badge>}
      </div>
      <p className="text-slate-600">
        {copy({ en: "Required: ", vi: "Yêu cầu: " })}{copy(facts.required)} · {copy({ en: "On file: ", vi: "Hồ sơ: " })}{copy(facts.actual)}
      </p>
      {exception ? (
        <div className="space-y-1 break-words text-slate-600">
          <p>{copy({ en: `Requested by ${exception.requestedBy} on ${day(exception.requestedAt)}: `, vi: `${exception.requestedBy} đề xuất ngày ${day(exception.requestedAt)}: ` })}{exception.reason}</p>
          {gap.state === "review" ? (
            <p>{copy({ en: "It was requested for: ", vi: "Đề xuất trước đó là cho: " })}{copy(gapFacts({ criterion: gap.criterion, required: exception.required, actual: exception.actual }).actual)}</p>
          ) : null}
          {exception.response ? (
            <p>
              {copy({ en: "Factory: ", vi: "Nhà máy: " })}<strong className="text-slate-900">{copy(RESPONSES[exception.response])}</strong> · {exception.responseSource}
              {exception.respondedBy && exception.respondedAt ? <span className="text-slate-500"> ({exception.respondedBy}, {day(exception.respondedAt)})</span> : null}
            </p>
          ) : waiting ? <p>{copy({ en: "Waiting for the factory's answer.", vi: "Đang chờ phản hồi của nhà máy." })}</p> : null}
          {exception.conditions.length ? (
            <ul className="list-disc space-y-1.5 pl-5">
              {exception.conditions.map((condition, index) => (
                <li key={index}>
                  {condition.text}{" "}
                  {condition.evidence
                    ? <span className="text-emerald-800">· {copy({ en: "verified: ", vi: "đã xác minh: " })}{condition.evidence} ({condition.verifiedBy})</span>
                    : <span className="text-amber-800">· {copy({ en: "not verified", vi: "chưa xác minh" })}</span>}
                  {waiting && canApproveException && !condition.evidence ? (
                    form === index
                      ? <StepForm id={exception.id} revision={exception.revision} label={copy({ en: "Evidence that it is met", vi: "Căn cứ cho thấy điều kiện đã đáp ứng" })} save={copy({ en: "Save", vi: "Lưu xác minh" })} payload={(evidence) => ({ step: "verify", condition: index, evidence })} onClose={close} />
                      : <span className="ml-1 inline-block"><Button size="sm" variant="secondary" onClick={() => setForm(index)}>{copy({ en: "Verify", vi: "Xác minh" })}</Button></span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {exception.decidedBy && exception.decidedAt ? (
            <p>
              {exception.status === "approved"
                ? copy({ en: `Approved by ${exception.decidedBy} on ${day(exception.decidedAt)}: `, vi: `${exception.decidedBy} duyệt ngày ${day(exception.decidedAt)}: ` })
                : copy({ en: `Refused by ${exception.decidedBy} on ${day(exception.decidedAt)}: `, vi: `${exception.decidedBy} từ chối ngày ${day(exception.decidedAt)}: ` })}
              {exception.decisionNote}
            </p>
          ) : null}
        </div>
      ) : null}

      {waiting && exception ? (
        form === "respond" ? <ResponseForm id={exception.id} revision={exception.revision} onClose={close} />
        : form === "approve" ? (
          <StepForm
            id={exception.id} revision={exception.revision}
            label={copy({ en: "Reason for the decision", vi: "Căn cứ quyết định" })}
            save={copy({ en: "Approve this criterion", vi: "Duyệt ngoại lệ này" })}
            confirm={copy({ en: "I have checked the mandatory conditions.", vi: "Tôi đã kiểm tra các điều kiện bắt buộc." })}
            payload={(note) => ({ step: "approve", note, mandatoryChecked: true })} onClose={close}
          />
        ) : form === "reject" ? (
          <StepForm id={exception.id} revision={exception.revision} label={copy({ en: "Reason", vi: "Lý do từ chối" })} save={copy({ en: "Refuse", vi: "Từ chối ngoại lệ này" })} payload={(note) => ({ step: "reject", note })} onClose={close} />
        ) : form === null ? (
          <div className="flex flex-wrap items-center gap-2">
            {canManageOrders ? (
              <Button size="sm" variant="secondary" onClick={() => setForm("respond")}>
                {exception.response ? copy({ en: "Correct the answer", vi: "Sửa phản hồi của nhà máy" }) : copy({ en: "Record the factory's answer", vi: "Ghi phản hồi của nhà máy" })}
              </Button>
            ) : null}
            {canApproveException && !own && readyToApprove(gap) ? <Button size="sm" onClick={() => setForm("approve")}>{copy({ en: "Approve", vi: "Duyệt" })}</Button> : null}
            {canApproveException ? <Button size="sm" variant="secondary" onClick={() => setForm("reject")}>{copy({ en: "Refuse", vi: "Từ chối" })}</Button> : null}
            {canApproveException && own ? <span className="text-slate-500">{copy({ en: "You requested this, so someone else has to approve it.", vi: "Bạn là người đề xuất nên cần một người khác duyệt." })}</span> : null}
          </div>
        ) : null
      ) : null}
    </li>
  );
}

/** One note, saved as one step of one exception. */
function StepForm(props: { id: string; revision: number; label: string; save: string; confirm?: string; payload: (text: string) => ExceptionStep; onClose: () => void }) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  return (
    <FormFrame id={props.id} revision={props.revision} save={props.save} onClose={props.onClose} payload={text.trim() && (checked || !props.confirm) ? props.payload(text.trim()) : null}>
      <label className="block text-sm font-medium text-slate-700">
        {props.label}
        <textarea className={`${AREA} mt-1.5 font-normal`} rows={2} maxLength={500} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {props.confirm ? (
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
          {props.confirm}
        </label>
      ) : null}
    </FormFrame>
  );
}

function ResponseForm({ id, revision, onClose }: { id: string; revision: number; onClose: () => void }) {
  const { copy } = useI18n();
  const [form, setForm] = useState({ response: "" as FactoryResponse | "", source: "", conditions: "" });
  const conditions = form.conditions.split("\n").map((line) => line.trim()).filter(Boolean);
  const complete = form.response && form.source.trim() && (form.response !== "conditional" || (conditions.length > 0 && conditions.length <= 10 && conditions.every((line) => line.length <= 300)));
  return (
    <FormFrame
      id={id} revision={revision} save={copy({ en: "Save the answer", vi: "Lưu phản hồi" })} onClose={onClose}
      payload={complete ? { step: "response", response: form.response as FactoryResponse, source: form.source.trim(), ...(form.response === "conditional" ? { conditions } : {}) } : null}
    >
      <Select label={copy({ en: "The factory's answer", vi: "Phản hồi của nhà máy" })} value={form.response} onChange={(event) => setForm({ ...form, response: event.target.value as FactoryResponse })}>
        <option value="">{copy({ en: "Choose", vi: "Chọn phản hồi" })}</option>
        {Object.entries(RESPONSES).map(([value, label]) => <option key={value} value={value}>{copy(label)}</option>)}
      </Select>
      <Input label={copy({ en: "Who answered, and how", vi: "Ai trả lời và qua kênh nào" })} maxLength={500} value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })} />
      {form.response === "conditional" ? (
        <label className="block text-sm font-medium text-slate-700">
          {copy({ en: "Conditions, one per line. All have to be met.", vi: "Điều kiện, mỗi dòng một điều kiện. Ứng viên phải đáp ứng tất cả." })}
          <textarea className={`${AREA} mt-1.5 font-normal`} rows={3} value={form.conditions} onChange={(event) => setForm({ ...form, conditions: event.target.value })} />
        </label>
      ) : null}
    </FormFrame>
  );
}

function FormFrame(props: { id: string; revision: number; save: string; payload: ExceptionStep | null; onClose: () => void; children: ReactNode }) {
  const { copy } = useI18n();
  const step = useExceptionStepMutation();
  return (
    <div className="mt-2 space-y-3 rounded-lg bg-slate-50 px-3 py-3">
      {props.children}
      {step.isError ? <p role="alert" className="text-sm text-rose-700">{getRequestErrorMessage(step.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." })}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!props.payload || step.isPending} onClick={() => props.payload && step.mutate({ ...props.payload, id: props.id, requestId: crypto.randomUUID(), expectedRevision: props.revision }, { onSuccess: props.onClose })}>
          {step.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : props.save}
        </Button>
        <Button size="sm" variant="secondary" disabled={step.isPending} onClick={props.onClose}>{copy({ en: "Cancel", vi: "Hủy" })}</Button>
      </div>
    </div>
  );
}

/** One or several at once: a shared reason, one for each, or both. */
function RequestForm(props: { leadId: string; orderId: string; positionId?: string; gaps: CriterionGap[] }) {
  const { copy } = useI18n();
  const request = useRequestExceptionsMutation();
  const only = props.gaps.length === 1;
  const [picked, setPicked] = useState<Criterion[]>(only ? [props.gaps[0].criterion] : []);
  const [shared, setShared] = useState("");
  const [own, setOwn] = useState<Partial<Record<Criterion, string>>>({});
  const items = picked.map((criterion) => ({ criterion, reason: [shared, only ? "" : own[criterion] ?? ""].map((text) => text.trim()).filter(Boolean).join(" · ") }));
  const toggle = (criterion: Criterion) => setPicked(picked.includes(criterion) ? picked.filter((item) => item !== criterion) : [...picked, criterion]);
  return (
    <div className="space-y-3 border-t border-slate-200 pt-3">
      <p className="text-sm font-semibold text-slate-900">{copy({ en: "Request an exception", vi: "Đề xuất ngoại lệ" })}</p>
      {only ? null : (
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm text-slate-600">{copy({ en: "Each criterion is decided by itself.", vi: "Mỗi tiêu chí được xét riêng." })}</legend>
          {props.gaps.map(({ criterion }) => (
            <div key={criterion} className="space-y-1.5">
              <label className="flex items-center gap-2 text-sm text-slate-800">
                <input type="checkbox" className="h-4 w-4 shrink-0" checked={picked.includes(criterion)} onChange={() => toggle(criterion)} />
                {copy(CRITERIA[criterion])}
              </label>
              {picked.includes(criterion) ? (
                <Input label={copy({ en: `Reason for this criterion only (optional)`, vi: `Lý do riêng cho tiêu chí ${CRITERIA[criterion].vi.toLocaleLowerCase("vi")} (không bắt buộc)` })} maxLength={240} value={own[criterion] ?? ""} onChange={(event) => setOwn({ ...own, [criterion]: event.target.value })} />
              ) : null}
            </div>
          ))}
        </fieldset>
      )}
      <label className="block text-sm font-medium text-slate-700">
        {only ? copy({ en: "Reason", vi: "Lý do" }) : copy({ en: "Shared reason", vi: "Lý do chung" })}
        <textarea className={`${AREA} mt-1.5 font-normal`} rows={2} maxLength={240} value={shared} onChange={(event) => setShared(event.target.value)} />
      </label>
      {request.isError ? <p role="alert" className="text-sm text-rose-700">{getRequestErrorMessage(request.error, { en: "It could not be sent.", vi: "Không gửi được đề xuất." })}</p> : null}
      <Button
        size="sm"
        disabled={!items.length || items.some((item) => !item.reason) || request.isPending}
        onClick={() => request.mutate({ requestId: crypto.randomUUID(), leadId: props.leadId, orderId: props.orderId, ...(props.positionId ? { positionId: props.positionId } : {}), items })}
      >
        {request.isPending ? copy({ en: "Sending…", vi: "Đang gửi…" }) : copy({ en: "Send request", vi: "Gửi đề xuất" })}
      </Button>
    </div>
  );
}
