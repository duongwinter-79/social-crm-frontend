import { useState } from "react";
import { Badge, Button, FieldGroup, Input, Panel, Select } from "@social-crm/ui";
import {
  useAddReceiptMutation,
  useCostsQuery,
  useDecideReceiptMutation,
  useDeleteCostsMutation,
  usePermissions,
  useSaveAgreementMutation,
  type ApplicationRecord,
  type CostCurrency,
  type CostRecord,
  type Receipt,
} from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { useRequestIds } from "@/app/request-ids";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { isOpenApplication } from "../applications/application-logic";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { canDeleteCosts, CURRENCIES, oldStatus, ORDER_TYPES, pendingTotal, readMoney, RECEIPT_STATUS, showMoney, splitCosts } from "./costs";

const day = (value: string) => formatDay(vietnamToday(new Date(value)));

/** What was agreed and received, for those who may see it. It never moves the person. */
export function CostsPanel({ leadId, application }: { leadId: string; application: ApplicationRecord | null }) {
  const { copy, lang } = useI18n();
  const { canManageFinance } = usePermissions();
  const query = useCostsQuery(leadId);
  const { current, earlier } = splitCosts(query.data ?? [], application?.id);
  const open = Boolean(application && isOpenApplication(application));
  const editable = canManageFinance && open;
  const currency = current?.currency ?? "VND";
  const waiting = pendingTotal(current);
  const totals = [
    [copy({ en: "Agreed", vi: "Chi phí thỏa thuận" }), current?.amountDue == null ? copy({ en: "Not set", vi: "Chưa đặt" }) : showMoney(current.amountDue, currency, lang)],
    [copy({ en: "Received and confirmed", vi: "Đã xác nhận thu" }), showMoney(current?.amountPaid ?? 0, currency, lang)],
    [copy({ en: "Waiting for approval", vi: "Chờ xác nhận" }), showMoney(waiting, currency, lang)],
  ];

  return (
    <Panel
      title={copy({ en: "Costs", vi: "Chi phí" })}
      subtitle={application?.order?.name}
      action={!canManageFinance ? <Badge tone="neutral">{copy({ en: "Read only", vi: "Chỉ xem" })}</Badge> : undefined}
    >
      {query.isPending ? <p className="text-sm text-slate-500">{copy({ en: "Loading…", vi: "Đang tải…" })}</p> : null}
      {query.isError ? <p className="text-sm text-rose-700">{copy({ en: "The costs could not be loaded.", vi: "Không tải được chi phí." })}</p> : null}
      {query.isSuccess ? (
        <div className="space-y-5">
          {application ? (
            <>
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
                {totals.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[13px] text-slate-500">{label}</dt>
                    <dd className="mt-0.5 break-words text-lg font-bold tabular-nums text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
              {application.order?.expectedCost ? (
                <p className="text-sm text-slate-600">{copy({ en: "Expected cost on the order: ", vi: "Chi phí dự kiến theo đơn: " })}{application.order.expectedCost}</p>
              ) : null}
              {!open ? (
                <p className="text-sm text-slate-600">
                  {copy({ en: "This application has ended. Its costs can no longer change, but a receipt that waits can still be confirmed or rejected.", vi: "Lần ứng tuyển này đã kết thúc. Bạn không thể thay đổi chi phí nữa, nhưng vẫn có thể xác nhận hoặc từ chối các khoản thu đang chờ." })}
                </p>
              ) : null}
              {editable ? (
                <>
                  {/* Saved here or elsewhere: start again from the new values. */}
                  <Agreement key={`${current?.id}-${current?.agreementRevision}`} leadId={leadId} applicationId={application.id} record={current} />
                  <AddReceipt leadId={leadId} applicationId={application.id} currency={currency} />
                </>
              ) : null}
              <section>
                <h3 className="text-sm font-semibold text-slate-900">{copy({ en: "Receipts", vi: "Các khoản thu" })}</h3>
                {current?.receipts?.length
                  ? <Receipts leadId={leadId} record={current} decidable={canManageFinance} />
                  : <p className="mt-1 text-sm text-slate-500">{copy({ en: "None recorded yet.", vi: "Chưa ghi nhận khoản thu nào." })}</p>}
                <p className="mt-2 text-[13px] text-slate-500">
                  {copy({ en: "Costs are only recorded. They do not decide any step, and the CRM records no refunds.", vi: "Chi phí chỉ dùng để theo dõi và không quyết định bước xử lý hồ sơ. CRM không ghi nhận việc hoàn tiền." })}
                </p>
              </section>
              {current ? <RecordFooter leadId={leadId} record={current} /> : null}
            </>
          ) : !earlier.length ? (
            <p className="text-sm text-slate-500">{copy({ en: "Costs can be recorded once the person is on an order.", vi: "Bạn có thể ghi chi phí sau khi ứng viên được tiến cử vào một đơn hàng." })}</p>
          ) : null}

          {earlier.length ? (
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-slate-900">{copy({ en: `Costs of earlier applications (${earlier.length})`, vi: `Chi phí của các lần ứng tuyển khác (${earlier.length})` })}</summary>
              <ul className="mt-3 space-y-4">
                {earlier.map((record) => (
                  <li key={record.id} className="rounded-xl border border-slate-200 px-3.5 py-3">
                    <div className="text-sm font-semibold text-slate-900">{record.order?.name ?? copy({ en: "No application linked", vi: "Không gắn với lần ứng tuyển nào" })}</div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {[
                        copy({ en: "agreed ", vi: "thỏa thuận " }) + (record.amountDue == null ? copy({ en: "not set", vi: "chưa đặt" }) : showMoney(record.amountDue, record.currency, lang)),
                        copy({ en: "confirmed ", vi: "đã xác nhận " }) + showMoney(record.amountPaid ?? 0, record.currency, lang),
                        pendingTotal(record) ? copy({ en: "still waiting ", vi: "còn chờ " }) + showMoney(pendingTotal(record), record.currency, lang) : null,
                      ].filter(Boolean).join(" · ")}
                    </p>
                    <Receipts leadId={leadId} record={record} decidable={canManageFinance} />
                    <RecordFooter leadId={leadId} record={record} />
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}
    </Panel>
  );
}

function Agreement({ leadId, applicationId, record }: { leadId: string; applicationId: string; record: CostRecord | null }) {
  const { copy, lang } = useI18n();
  const save = useSaveAgreementMutation(leadId);
  const saved = { amount: record?.amountDue == null ? "" : showMoney(record.amountDue, record.currency, lang).replace(/ \S+$/, ""), currency: record?.currency ?? "VND", orderType: record?.orderType ?? "" };
  const [typed, setForm] = useState(saved);
  const received = record?.receipts?.some((receipt) => receipt.status !== "rejected") ?? false;
  // A receipt recorded meanwhile fixes the currency, whatever was chosen here.
  const form = received ? { ...typed, currency: saved.currency } : typed;
  const amount = form.amount.trim() ? readMoney(form.amount, form.currency) : null;
  const wrong = Boolean(form.amount.trim()) && amount === null;
  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  return (
    <section className="space-y-3 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">{copy({ en: "Agreement", vi: "Thỏa thuận" })}</h3>
      <FieldGroup columns={3}>
        <Input
          label={copy({ en: "Agreed cost", vi: "Chi phí thỏa thuận" })}
          inputMode="decimal"
          value={form.amount}
          hint={wrong ? copy({ en: "This is not an amount.", vi: "Số tiền này chưa hợp lệ." }) : amount !== null ? showMoney(amount, form.currency, lang) : undefined}
          onChange={(event) => setForm({ ...form, amount: event.target.value })}
        />
        <div>
          <Select label={copy({ en: "Currency", vi: "Loại tiền" })} value={form.currency} disabled={received} onChange={(event) => setForm({ ...form, currency: event.target.value as CostCurrency })}>
            {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
          </Select>
          {received ? <p className="mt-1 text-xs text-slate-500">{copy({ en: "Fixed once there is a receipt.", vi: "Không đổi được khi đã có khoản thu." })}</p> : null}
        </div>
        <Select label={copy({ en: "Order type", vi: "Loại đơn hàng" })} value={form.orderType} onChange={(event) => setForm({ ...form, orderType: event.target.value })}>
          <option value="">{copy({ en: "Not set", vi: "Chưa đặt" })}</option>
          {ORDER_TYPES.map(([value, label]) => <option key={value} value={value}>{copy(label)}</option>)}
          {form.orderType && !ORDER_TYPES.some(([value]) => value === form.orderType) ? <option value={form.orderType}>{form.orderType}</option> : null}
        </Select>
      </FieldGroup>
      {save.isError ? <p role="alert" className="text-sm text-rose-700">{getRequestErrorMessage(save.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." })}</p> : null}
      <Button
        variant="secondary"
        disabled={!changed || wrong || save.isPending}
        onClick={() => save.mutate({ applicationId, requestId: crypto.randomUUID(), expectedRevision: record?.agreementRevision ?? 0, amountDue: amount, currency: form.currency, orderType: form.orderType || null })}
      >
        {save.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save agreement", vi: "Lưu thỏa thuận" })}
      </Button>
    </section>
  );
}

function AddReceipt({ leadId, applicationId, currency }: { leadId: string; applicationId: string; currency: CostCurrency }) {
  const { copy, lang } = useI18n();
  const add = useAddReceiptMutation(leadId);
  const requests = useRequestIds();
  const [form, setForm] = useState({ amount: "", reference: "" });
  const amount = readMoney(form.amount, currency);
  const wrong = Boolean(form.amount.trim()) && !amount;
  return (
    <section className="space-y-3 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">{copy({ en: "Record money received", vi: "Ghi nhận khoản thu" })}</h3>
      <FieldGroup columns={2}>
        <Input
          label={`${copy({ en: "Amount", vi: "Số tiền" })} (${currency})`}
          inputMode="decimal"
          value={form.amount}
          hint={wrong ? copy({ en: "This is not an amount.", vi: "Số tiền này chưa hợp lệ." }) : amount ? showMoney(amount, currency, lang) : undefined}
          onChange={(event) => setForm({ ...form, amount: event.target.value })}
        />
        <Input
          label={copy({ en: "Receipt number (optional)", vi: "Mã chứng từ (không bắt buộc)" })}
          maxLength={110}
          value={form.reference}
          onChange={(event) => setForm({ ...form, reference: event.target.value })}
        />
      </FieldGroup>
      {add.isError ? <p role="alert" className="text-sm text-rose-700">{getRequestErrorMessage(add.error, { en: "It could not be saved.", vi: "Không lưu được khoản thu." })}</p> : null}
      <Button
        disabled={!amount || add.isPending}
        onClick={() => {
          if (!amount) return;
          const receipt = { applicationId, amount, reference: form.reference.trim() || null };
          add.mutate({ ...receipt, requestId: requests.idFor(receipt) }, {
            onSuccess: () => {
              requests.done();
              setForm({ amount: "", reference: "" });
            },
          });
        }}
      >
        {add.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save, waiting for approval", vi: "Lưu chờ xác nhận" })}
      </Button>
    </section>
  );
}

function Receipts({ leadId, record, decidable }: { leadId: string; record: CostRecord; decidable: boolean }) {
  const { copy, lang } = useI18n();
  const decide = useDecideReceiptMutation(leadId);
  const requests = useRequestIds();
  const [asking, setAsking] = useState<{ receipt: Receipt; confirm: boolean } | null>(null);
  const [reason, setReason] = useState("");
  const ask = (receipt: Receipt, confirm: boolean) => {
    decide.reset();
    setReason("");
    setAsking({ receipt, confirm });
  };
  const money = (receipt: Receipt) => showMoney(receipt.amount, record.currency, lang);
  return (
    <>
      <ul className="mt-2 divide-y divide-slate-100">
        {record.receipts?.map((receipt) => (
          <li key={receipt.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5 text-sm">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <strong className={`tabular-nums ${receipt.status === "rejected" ? "text-slate-500 line-through" : "text-slate-900"}`}>{money(receipt)}</strong>
                <Badge tone={RECEIPT_STATUS[receipt.status].tone}>{copy(RECEIPT_STATUS[receipt.status].label)}</Badge>
              </div>
              <div className="mt-0.5 break-words text-[13px] text-slate-500">
                {receipt.carriedOver
                  ? copy({ en: "Total carried over from before receipts were recorded one by one", vi: "Tổng số đã thu được chuyển từ cách ghi trước đây" })
                  : [
                      receipt.reference ? copy({ en: `No. ${receipt.reference}`, vi: `Số ${receipt.reference}` }) : copy({ en: "no receipt number", vi: "không có mã chứng từ" }),
                      copy({ en: `recorded on ${day(receipt.enteredAt)} by ${receipt.enteredBy}`, vi: `${receipt.enteredBy} ghi ngày ${day(receipt.enteredAt)}` }),
                      receipt.reviewedAt && (receipt.status === "confirmed"
                        ? copy({ en: `confirmed on ${day(receipt.reviewedAt)} by ${receipt.reviewedBy}`, vi: `${receipt.reviewedBy} xác nhận ngày ${day(receipt.reviewedAt)}` })
                        : copy({ en: `rejected on ${day(receipt.reviewedAt)} by ${receipt.reviewedBy}`, vi: `${receipt.reviewedBy} từ chối ngày ${day(receipt.reviewedAt)}` })),
                    ].filter(Boolean).join(" · ")}
              </div>
              {receipt.rejectReason ? <div className="break-words text-[13px] text-slate-600">{copy({ en: "Reason: ", vi: "Lý do: " })}{receipt.rejectReason}</div> : null}
            </div>
            {decidable && receipt.status === "pending" ? (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => ask(receipt, true)}>{copy({ en: "Confirm", vi: "Xác nhận" })}</Button>
                <Button size="sm" variant="secondary" onClick={() => ask(receipt, false)}>{copy({ en: "Reject", vi: "Từ chối" })}</Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <ConfirmationDialog
        open={asking !== null}
        title={asking?.confirm ? copy({ en: "Confirm this receipt?", vi: "Xác nhận khoản thu này?" }) : copy({ en: "Reject this receipt?", vi: "Từ chối khoản thu này?" })}
        description={asking?.confirm
          ? copy({ en: "The amount is added to what has been received. A confirmed receipt cannot be changed or removed.", vi: "Số tiền sẽ được cộng vào số đã thu. Sau khi xác nhận, bạn không thể sửa hoặc xóa khoản thu này." })
          : copy({ en: "It stays in the list and does not count.", vi: "Khoản này vẫn nằm trong danh sách nhưng không được tính vào số đã thu." })}
        details={asking ? [
          { label: copy({ en: "Amount", vi: "Số tiền" }), value: money(asking.receipt) },
          { label: copy({ en: "Receipt number", vi: "Mã chứng từ" }), value: asking.receipt.reference ?? copy({ en: "None", vi: "Không có" }) },
        ] : []}
        error={decide.isError ? getRequestErrorMessage(decide.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
        confirmLabel={asking?.confirm ? copy({ en: "Confirm receipt", vi: "Xác nhận khoản thu" }) : copy({ en: "Reject receipt", vi: "Từ chối khoản thu" })}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
        confirmVariant={asking?.confirm ? "primary" : "danger"}
        confirmDisabled={!asking?.confirm && !reason.trim()}
        isPending={decide.isPending}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (!asking) return;
          const decision = { id: asking.receipt.id, ...(asking.confirm ? {} : { reason: reason.trim() }) };
          decide.mutate({ ...decision, requestId: requests.idFor(decision) }, { onSuccess: () => setAsking(null) });
        }}
      >
        {asking && !asking.confirm ? (
          <div className="mt-4 text-left">
            <Input label={copy({ en: "Reason", vi: "Lý do" })} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
        ) : null}
      </ConfirmationDialog>
    </>
  );
}

/** What was set by hand before receipts existed, and removing a record made by mistake. */
function RecordFooter({ leadId, record }: { leadId: string; record: CostRecord }) {
  const { copy } = useI18n();
  const { isAdmin } = usePermissions();
  const remove = useDeleteCostsMutation(leadId);
  const [asking, setAsking] = useState(false);
  const status = oldStatus(record);
  const deletable = isAdmin && canDeleteCosts(record);
  if (!status && !deletable) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
      <p className="text-sm text-slate-600">{status ? `${copy({ en: "Recorded earlier as: ", vi: "Trước đây được ghi là: " })}${copy(status)}` : null}</p>
      {deletable ? <Button size="sm" variant="secondary" onClick={() => setAsking(true)}>{copy({ en: "Delete record", vi: "Xóa bản ghi chi phí" })}</Button> : null}
      <ConfirmationDialog
        open={asking}
        title={copy({ en: "Delete this cost record?", vi: "Xóa bản ghi chi phí này?" })}
        description={copy({ en: "Only for a record made by mistake. The agreed amount and the carried-over total are removed. The application stays.", vi: "Chỉ dùng khi ghi nhầm. Chi phí thỏa thuận và tổng số chuyển từ trước sẽ bị xóa. Lần ứng tuyển vẫn được giữ nguyên." })}
        details={[{ label: copy({ en: "Order", vi: "Đơn hàng" }), value: record.order?.name ?? "—" }]}
        error={remove.isError ? getRequestErrorMessage(remove.error, { en: "It could not be deleted.", vi: "Không xóa được bản ghi." }) : undefined}
        confirmLabel={copy({ en: "Delete record", vi: "Xóa bản ghi" })}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        pendingLabel={copy({ en: "Deleting…", vi: "Đang xóa…" })}
        isPending={remove.isPending}
        onCancel={() => setAsking(false)}
        onConfirm={() => remove.mutate(record.id, { onSuccess: () => setAsking(false) })}
      />
    </div>
  );
}
