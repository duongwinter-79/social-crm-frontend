import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Input, Select } from "@social-crm/ui";
import type { ThreadSummary } from "@social-crm/api";
import { connectApi, type NewLeadForThread } from "@social-crm/api/connect";
import { LeadPicker } from "@/components/lead-picker";
import { useI18n } from "@/i18n";
import { LEAD_SOURCES } from "../leads/lead-work-dialogs";
import { channelOf } from "./channels";
import { phoneOwner, requestError, threadTitle } from "./format";
import { quiet } from "./queries";

/** Says who a conversation belongs to: somebody in the CRM, or a new person. */
export function LinkDialog({ thread, onClose }: { thread: ThreadSummary; onClose: () => void }) {
  const { copy } = useI18n();
  const titleId = useId();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [chosen, setChosen] = useState({ id: "", label: "" });
  const [form, setForm] = useState({ fullName: thread.displayName ?? "", phone: "", leadSource: channelOf(thread).id as string, duplicatePhoneReason: "" });
  // Stays the same until it succeeds, so sending it twice creates one person.
  const requestId = useRef(crypto.randomUUID());

  const save = useMutation({
    ...quiet,
    mutationFn: (input: { leadId: string } | NewLeadForThread) =>
      "leadId" in input ? connectApi.linkThread(thread.id, input.leadId) : connectApi.createLeadForThread(thread.id, input),
    onSuccess: () => {
      for (const key of ["connect-threads", "connect-thread", "connect-summary", "leads", "lead", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
      onClose();
    }
  });
  const owner = mode === "new" && save.isError ? phoneOwner(save.error) : null;
  const change = (patch: Partial<typeof form>) => {
    if (!("duplicatePhoneReason" in patch)) save.reset();
    setForm((current) => ({ ...current, ...patch }));
  };
  const show = (next: typeof mode) => {
    save.reset();
    setMode(next);
  };
  const ready = mode === "existing" ? chosen.id !== "" : form.fullName.trim() !== "" && form.leadSource !== "" && (!owner || form.duplicatePhoneReason.trim() !== "");

  const submit = () => {
    if (!ready || save.isPending) return;
    if (mode === "existing") return save.mutate({ leadId: chosen.id });
    save.mutate({
      requestId: requestId.current,
      fullName: form.fullName.trim(),
      phone: form.phone.trim() || undefined,
      leadSource: form.leadSource,
      duplicatePhoneReason: owner ? form.duplicatePhoneReason.trim() : undefined
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <h2 id={titleId} className="text-lg font-bold text-slate-900">{copy({ en: "Link the conversation to a record", vi: "Gắn hội thoại với hồ sơ" })}</h2>
          <p className="mt-0.5 text-sm font-semibold text-slate-700">{threadTitle(thread, copy)} · {channelOf(thread).name}</p>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label={copy({ en: "Which record", vi: "Chọn cách gắn" })}>
          {([["existing", { en: "Existing record", vi: "Hồ sơ đã có" }], ["new", { en: "New record", vi: "Tạo hồ sơ mới" }]] as const).map(([value, text]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => show(value)}
              className={`min-h-[38px] rounded-lg text-sm font-semibold max-md:min-h-[44px] ${mode === value ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {copy(text)}
            </button>
          ))}
        </div>

        {mode === "existing" ? (
          <>
            <LeadPicker
              value={chosen.id}
              onChange={(id, label) => {
                save.reset();
                setChosen({ id, label });
              }}
              label={copy({ en: "Record", vi: "Hồ sơ" })}
              placeholder={copy({ en: "Name, code or phone number", vi: "Tên, mã hoặc số điện thoại" })}
            />
            <p className="text-sm leading-6 text-slate-600">
              {copy({
                en: "Make sure it is the right person: a link cannot be changed afterwards. The form, applications and score stay as they are.",
                vi: "Bạn hãy kiểm tra đúng người trước khi gắn, vì sau đó không đổi sang hồ sơ khác được. Form, ứng tuyển và điểm của hồ sơ vẫn giữ nguyên."
              })}
            </p>
          </>
        ) : (
          <>
            <Input label={copy({ en: "Full name", vi: "Họ và tên" })} maxLength={110} value={form.fullName} onChange={(e) => change({ fullName: e.target.value })} />
            <Input
              label={copy({ en: "Phone (optional)", vi: "Số điện thoại (nếu đã có)" })}
              type="tel"
              maxLength={32}
              hint={copy({ en: "A number from abroad starts with + and the country code.", vi: "Số nước ngoài cần bắt đầu bằng dấu + và mã quốc gia." })}
              value={form.phone}
              onChange={(e) => change({ phone: e.target.value })}
            />
            <Select label={copy({ en: "Heard of us through", vi: "Nguồn ứng viên" })} value={form.leadSource} onChange={(e) => change({ leadSource: e.target.value })}>
              {LEAD_SOURCES.map((source) => <option key={source.value} value={source.value}>{copy(source)}</option>)}
            </Select>
          </>
        )}

        {owner ? (
          <div role="alert" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm leading-6 text-amber-900">
            <p>
              {copy({
                en: `This phone already belongs to ${owner.name ?? "another record"}${owner.archived ? ", which is archived" : ""}.`,
                vi: `Số điện thoại này đã có trong ${owner.archived ? "hồ sơ đã lưu trữ" : "hồ sơ"} của ${owner.name ?? "một người khác"}.`
              })}
            </p>
            {owner.archived ? null : (
              <Button type="button" variant="secondary" size="sm" disabled={save.isPending} onClick={() => save.mutate({ leadId: owner.id })}>
                {copy({ en: "It is the same person: link to that record", vi: "Đây là cùng một người, gắn vào hồ sơ đó" })}
              </Button>
            )}
            <Input
              label={copy({ en: "If it is somebody else, why they share the phone", vi: "Nếu là người khác, bạn hãy ghi lý do dùng chung số" })}
              maxLength={500}
              value={form.duplicatePhoneReason}
              onChange={(e) => change({ duplicatePhoneReason: e.target.value })}
            />
          </div>
        ) : save.isError ? (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{requestError(save.error, copy)}</p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>{copy({ en: "Cancel", vi: "Hủy" })}</Button>
          <Button type="submit" disabled={!ready || save.isPending}>
            {save.isPending
              ? copy({ en: "Saving…", vi: "Đang lưu…" })
              : mode === "existing"
                ? copy({ en: "Link", vi: "Xác nhận liên kết" })
                : copy({ en: "Create and link", vi: "Tạo hồ sơ và liên kết" })}
          </Button>
        </div>
      </form>
    </div>,
    document.body
  );
}
