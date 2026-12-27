import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Badge, Button, Select } from "@social-crm/ui";
import { useArchiveLeadMutation, useLeadDetailQuery, useUnarchiveLeadMutation, usePermissions, type Lead, type LeadArchiveReason } from "@social-crm/api";
import { LeadPicker } from "@/components/lead-picker";
import { getLeadDisplayName } from "@/lib/lead-display";
import { useI18n } from "@/i18n";

const NOTE_MAX = 500;
export const REASONS = ["mistake", "inactive", "duplicate"] as const satisfies readonly LeadArchiveReason[];
export const REASON_LABELS: Record<LeadArchiveReason, { en: string; vi: string }> = {
  mistake: { en: "Created by mistake", vi: "Tạo nhầm" },
  inactive: { en: "No longer followed", vi: "Ngừng theo dõi" },
  duplicate: { en: "Duplicate lead", vi: "Trùng hồ sơ" }
};

export const useWhen = () => {
  const { lang } = useI18n();
  return (value?: string | null) =>
    value ? new Date(value).toLocaleString(lang === "vi" ? "vi-VN" : "en-GB", { dateStyle: "short", timeStyle: "short" }) : "";
};

/** Archives a lead, or brings an archived one back. Both need an explanation. */
export function LeadArchiveDialog(props: { lead: Lead; onClose: () => void }) {
  const { copy } = useI18n();
  const { lead, onClose } = props;
  const titleId = useId();
  const restoring = Boolean(lead.archivedAt);
  /** Restoring a duplicate undoes its merge. */
  const restoreLabel = lead.archivedDuplicateOfId ? copy({ en: "Undo merge", vi: "Hoàn tác gộp" }) : copy({ en: "Restore lead", vi: "Khôi phục hồ sơ" });
  const archive = useArchiveLeadMutation();
  const unarchive = useUnarchiveLeadMutation();
  const [reason, setReason] = useState<LeadArchiveReason | "">("");
  const [mainLeadId, setMainLeadId] = useState("");
  const [note, setNote] = useState("");
  const pending = archive.isPending || unarchive.isPending;
  const ready = note.trim() !== "" && (restoring || (reason !== "" && (reason !== "duplicate" || mainLeadId !== "")));

  const submit = () => {
    if (!ready || pending) return;
    if (restoring) unarchive.mutate({ id: lead.id, note }, { onSuccess: onClose });
    else if (reason) archive.mutate({ id: lead.id, reason, note, duplicateOfId: reason === "duplicate" ? mainLeadId : undefined }, { onSuccess: onClose });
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
        className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <h2 id={titleId} className="text-lg font-bold text-slate-900">
            {restoring ? restoreLabel : copy({ en: "Archive lead", vi: "Lưu trữ hồ sơ" })}
          </h2>
          <p className="mt-0.5 text-sm font-semibold text-slate-700">{getLeadDisplayName(lead)}</p>
        </div>
        <p className="text-sm leading-6 text-slate-600">
          {restoring
            ? copy({
                en: "The lead goes back to the working lists with the status it had.",
                vi: "Hồ sơ trở lại danh sách làm việc và giữ nguyên trạng thái trước đó."
              })
            : copy({
                en: "The lead leaves the working lists. Its status, documents, conversations and history stay. If the person writes again, the lead comes back by itself, unless it is a duplicate.",
                vi: "Hồ sơ rời danh sách làm việc. Trạng thái, giấy tờ, hội thoại và lịch sử vẫn giữ nguyên. Nếu ứng viên nhắn tin lại, hồ sơ sẽ tự trở lại danh sách, trừ hồ sơ trùng."
              })}
        </p>
        {restoring ? null : (
          <Select label={copy({ en: "Reason", vi: "Lý do" })} value={reason} autoFocus onChange={(e) => setReason(e.target.value as LeadArchiveReason | "")}>
            <option value="">{copy({ en: "Choose a reason", vi: "Chọn lý do" })}</option>
            {REASONS.map((value) => (
              <option key={value} value={value}>{copy(REASON_LABELS[value])}</option>
            ))}
          </Select>
        )}
        {reason === "duplicate" ? (
          <LeadPicker
            value={mainLeadId}
            onChange={(id) => setMainLeadId(id)}
            label={copy({ en: "Main lead, the one to keep working on", vi: "Hồ sơ chính, là hồ sơ sẽ tiếp tục xử lý" })}
            placeholder={copy({ en: "Find by name or phone number", vi: "Tìm theo tên hoặc số điện thoại" })}
          />
        ) : null}
        <label className="block text-sm text-slate-600">
          <span className="mb-1.5 block text-[13px] font-semibold">
            {restoring ? copy({ en: "Why restore it", vi: "Lý do khôi phục" }) : copy({ en: "Explanation", vi: "Ghi rõ căn cứ" })}
          </span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={NOTE_MAX}
            rows={3}
            autoFocus={restoring}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 outline-none hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 max-md:text-base"
          />
        </label>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>{copy({ en: "Cancel", vi: "Hủy" })}</Button>
          <Button type="submit" disabled={!ready || pending}>
            {restoring ? restoreLabel : copy({ en: "Archive", vi: "Xác nhận lưu trữ" })}
          </Button>
        </div>
      </form>
    </div>,
    document.body
  );
}

/** On the lead itself: why it is archived, by whom, and the way back. */
export function LeadArchivedNotice(props: { lead: Lead; onRestore: () => void }) {
  const { copy } = useI18n();
  const { isAdmin } = usePermissions();
  const when = useWhen();
  const { lead } = props;
  const mainQuery = useLeadDetailQuery(lead.archivedDuplicateOfId ?? "");
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
      <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 text-sm leading-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="warning">{copy({ en: "Archived lead", vi: "Hồ sơ đã lưu trữ" })}</Badge>
            <span className="font-semibold">{lead.archivedReason ? copy(REASON_LABELS[lead.archivedReason]) : null}</span>
          </div>
          <div className="mt-1 break-words">{lead.archivedNote}</div>
          {lead.archivedDuplicateOfId ? (
            <div>
              {copy({ en: "Main lead:", vi: "Hồ sơ chính:" })}{" "}
              <Link to={`/leads/${lead.archivedDuplicateOfId}`} className="font-semibold text-indigo-700 underline">
                {mainQuery.data ? getLeadDisplayName(mainQuery.data) : copy({ en: "Open", vi: "Mở hồ sơ" })}
              </Link>
            </div>
          ) : null}
          <div className="text-[13px] text-amber-800">{[lead.archivedByUsername, when(lead.archivedAt)].filter(Boolean).join(" · ")}</div>
        </div>
        {isAdmin ? (
          <Button variant="secondary" size="sm" onClick={props.onRestore}>{lead.archivedDuplicateOfId ? copy({ en: "Undo merge", vi: "Hoàn tác gộp" }) : copy({ en: "Restore lead", vi: "Khôi phục hồ sơ" })}</Button>
        ) : (
          <span className="text-[13px]">{copy({ en: "Only an admin can restore it", vi: "Chỉ quản trị viên có thể khôi phục" })}</span>
        )}
      </div>
    </div>
  );
}
