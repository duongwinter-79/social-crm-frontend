import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Input, Select } from "@social-crm/ui";
import { useLeadDuplicatesQuery, useMergeLeadMutation, usePermissions, type DuplicateLead, type Lead, type LeadDuplicates } from "@social-crm/api";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { formatDay } from "../milestones/milestones";
import { useWhen } from "./lead-archive";
import { LEAD_SOURCES } from "./lead-work-dialogs";

type Copy = { en: string; vi: string };

const HOLDS: Record<DuplicateLead["holds"][number], Copy> = {
  form: { en: "Form details", vi: "Thông tin trong Form" },
  conversation: { en: "Conversations", vi: "Hội thoại" },
  application: { en: "Applications", vi: "Ứng tuyển" },
  document: { en: "Documents", vi: "Giấy tờ" },
  money: { en: "Training and payments", vi: "Đào tạo và khoản thu" },
  care: { en: "Care after departure", vi: "Chăm sóc sau xuất cảnh" },
  work: { en: "Notes, choices or priority", vi: "Ghi chú, lựa chọn hoặc ưu tiên" },
  merged: { en: "Another merged record", vi: "Hồ sơ khác đã gộp vào" }
};

const BLOCKED: Record<NonNullable<LeadDuplicates["others"][number]["blocked"]>, Copy> = {
  archived: { en: "One of the records is archived.", vi: "Một trong hai hồ sơ đang được lưu trữ nên không thể gộp." },
  phone: { en: "The phones differ. Keep both records and check further.", vi: "Hai hồ sơ không cùng số điện thoại. Bạn hãy giữ riêng hai hồ sơ và xác minh thêm." },
  name: { en: "The phone is the same but the names differ. Keep both records and check further.", vi: "Hai hồ sơ cùng số điện thoại nhưng khác tên. Bạn hãy giữ riêng hai hồ sơ và xác minh thêm." },
  birth_date: { en: "The birth dates differ, so they cannot be merged.", vi: "Ngày sinh trong hai hồ sơ khác nhau nên không thể gộp." },
  departed: { en: "The other person has departed, so that record cannot be closed.", vi: "Hồ sơ còn lại là của người đã xuất cảnh nên không thể gộp vào đây." },
  has_data: { en: "The other record holds data of its own, so it cannot be merged. Keep both and compare them.", vi: "Hồ sơ còn lại đã có dữ liệu riêng nên không thể gộp vào đây. Bạn hãy giữ cả hai hồ sơ và đối chiếu thêm." }
};

/** For an admin: says that another record has the same phone, and which records were merged into this one. */
export function LeadDuplicatesNotice({ lead }: { lead: Lead }) {
  const { copy } = useI18n();
  const { isAdmin } = usePermissions();
  const when = useWhen();
  const [open, setOpen] = useState(false);
  const { data } = useLeadDuplicatesQuery(lead.id, isAdmin);
  if (!isAdmin || !data || (!data.others.length && !data.merged.length)) return null;

  return (
    <div className="space-y-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
      {data.others.length ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {data.others.length === 1
              ? copy({ en: "Another record has the same phone.", vi: "Có một hồ sơ khác dùng cùng số điện thoại." })
              : copy({ en: `${data.others.length} other records have the same phone.`, vi: `Có ${data.others.length} hồ sơ khác dùng cùng số điện thoại.` })}
          </span>
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{copy({ en: "Compare records", vi: "Đối chiếu hồ sơ" })}</Button>
        </div>
      ) : null}
      {data.merged.length ? (
        <div>
          {copy({ en: "Merged into this record:", vi: "Hồ sơ đã gộp vào đây:" })}{" "}
          {data.merged.map((merged, i) => (
            <span key={merged.id}>
              {i ? ", " : ""}
              <Link to={`/leads/${merged.id}`} className="font-semibold text-indigo-700 underline">{merged.fullName ?? copy({ en: "Unnamed", vi: "Chưa có tên" })}</Link>
              {` (${when(merged.archivedAt)})`}
            </span>
          ))}
        </div>
      ) : null}
      {open && data.others.length ? <MergeDialog duplicates={data} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function MergeDialog({ duplicates: { main, others }, onClose }: { duplicates: LeadDuplicates; onClose: () => void }) {
  const { copy, formatLeadStatus } = useI18n();
  const when = useWhen();
  const merge = useMergeLeadMutation();
  const [otherId, setOtherId] = useState(others.length === 1 ? others[0].id : "");
  const [note, setNote] = useState("");
  const other = others.find((o) => o.id === otherId);
  const name = (side: DuplicateLead) => side.fullName ?? copy({ en: "Unnamed", vi: "Chưa có tên" });

  const rows: Array<[Copy, (side: DuplicateLead) => string]> = [
    [{ en: "Name", vi: "Họ và tên" }, name],
    [{ en: "Phone", vi: "Số điện thoại" }, (s) => s.phone ?? ""],
    [{ en: "Birth date", vi: "Ngày sinh" }, (s) => (s.dateOfBirth ? formatDay(s.dateOfBirth) : "")],
    [{ en: "Source", vi: "Nguồn" }, (s) => { const known = LEAD_SOURCES.find((l) => l.value === s.leadSource); return known ? copy(known) : s.leadSource ?? ""; }],
    [{ en: "Step", vi: "Trạng thái" }, (s) => formatLeadStatus(s.status)],
    [{ en: "Created", vi: "Ngày tạo" }, (s) => when(s.createdAt)],
    [{ en: "Data it holds", vi: "Dữ liệu đang có" }, (s) => s.holds.map((h) => copy(HOLDS[h])).join(", ")],
    [{ en: "Why the phone is shared", vi: "Lý do dùng chung số" }, (s) => s.duplicatePhoneReason ?? ""]
  ];

  return (
    <ConfirmationDialog
      open
      title={copy({ en: "Compare records with one phone", vi: "Đối chiếu hồ sơ trùng số điện thoại" })}
      description={copy({
        en: "The same phone is a sign, not proof. Merge only when you are sure that both records are one person.",
        vi: "Trùng số điện thoại chỉ là dấu hiệu. Bạn chỉ gộp khi chắc chắn hai hồ sơ là của cùng một người."
      })}
      confirmLabel={copy({ en: "Merge into this record", vi: "Gộp vào hồ sơ này" })}
      pendingLabel={copy({ en: "Merging…", vi: "Đang gộp…" })}
      cancelLabel={copy({ en: "Close", vi: "Đóng" })}
      confirmVariant="primary"
      confirmDisabled={!other || Boolean(other.blocked) || !note.trim()}
      isPending={merge.isPending}
      onCancel={onClose}
      onConfirm={() => other && merge.mutate({ id: main.id, duplicateId: other.id, note: note.trim() }, { onSuccess: onClose })}
    >
      <div className="mt-4 space-y-4 text-left">
        {others.length > 1 ? (
          <Select label={copy({ en: "Record to compare", vi: "Hồ sơ cần đối chiếu" })} value={otherId} onChange={(e) => setOtherId(e.target.value)}>
            <option value="">{copy({ en: "Choose a record", vi: "Chọn hồ sơ" })}</option>
            {others.map((o) => <option key={o.id} value={o.id}>{`${name(o)} · ${when(o.createdAt)}`}</option>)}
          </Select>
        ) : null}
        {other ? (
          <>
            <table className="w-full table-fixed border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[13px] text-slate-600">
                  <td className="w-[28%] py-1.5 pr-2" />
                  <th scope="col" className="py-1.5 pr-2 font-semibold">{copy({ en: "This record", vi: "Hồ sơ này" })}</th>
                  <th scope="col" className="py-1.5 font-semibold">
                    <Link to={`/leads/${other.id}`} onClick={onClose} className="text-indigo-700 underline">{copy({ en: "Other record", vi: "Hồ sơ còn lại" })}</Link>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, value]) =>
                  value(main) || value(other) ? (
                    <tr key={label.en} className="border-b border-slate-100 align-top">
                      <th scope="row" className="py-1.5 pr-2 text-left text-[13px] font-medium text-slate-600">{copy(label)}</th>
                      <td className="break-words py-1.5 pr-2 text-slate-900">{value(main) || "—"}</td>
                      <td className="break-words py-1.5 text-slate-900">{value(other) || "—"}</td>
                    </tr>
                  ) : null
                )}
              </tbody>
            </table>
            {other.blocked ? (
              <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {copy(
                  other.canBeMain
                    ? {
                        en: "The other record holds data and this one is empty. Open the other one to merge this one into it.",
                        vi: "Hồ sơ còn lại đã có dữ liệu, còn hồ sơ này thì chưa. Bạn hãy mở hồ sơ còn lại rồi gộp hồ sơ này vào đó."
                      }
                    : BLOCKED[other.blocked]
                )}
              </p>
            ) : (
              <>
                <p className="text-sm leading-6 text-slate-600">
                  {copy({
                    en: "This record stays as it is. The other one goes to the archive with its history, and an admin can undo the merge there.",
                    vi: "Hồ sơ này được giữ nguyên. Hồ sơ còn lại chuyển sang mục lưu trữ cùng toàn bộ lịch sử, và quản trị viên có thể hoàn tác việc gộp tại đó."
                  })}
                </p>
                <Input
                  label={copy({ en: "How you know it is one person", vi: "Căn cứ xác nhận là cùng một người" })}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </>
            )}
          </>
        ) : null}
      </div>
    </ConfirmationDialog>
  );
}
