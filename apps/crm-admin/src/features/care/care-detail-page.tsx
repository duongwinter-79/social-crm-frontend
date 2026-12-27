import { useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, EmptyState, Input, Panel, SectionHeader, Select } from "@social-crm/ui";
import { useAddCareNoteMutation, useCareQuery, useCareStaffQuery, useSaveCareMutation, type CareNote, type CareRecord, type CareStatus } from "@social-crm/api";
import { errorStatus } from "@/app/request-ids";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { useWhen } from "../leads/lead-archive";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { CARE_CHANNELS, CARE_DETAILS, CARE_STATUSES, careForm, careProblem, careStatus } from "./care";

const TEXTAREA =
  "w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 outline-none hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 max-md:text-base";

/** Contact with one person abroad. The recruitment record is only linked, never changed here. */
export function CareDetailPage() {
  const { leadId = "" } = useParams();
  const { copy } = useI18n();
  const query = useCareQuery(leadId);
  const [dialog, setDialog] = useState<"edit" | "note" | null>(null);
  const care = query.data;
  const back = <Link className="text-sm font-semibold text-indigo-700 hover:underline" to="/care">← {copy({ en: "All people abroad", vi: "Danh sách đã xuất cảnh" })}</Link>;

  if (!care) {
    return (
      <div className="space-y-4">
        {back}
        {query.isPending ? <p className="text-sm text-slate-500">{copy({ en: "Loading…", vi: "Đang tải…" })}</p> : null}
        {query.isError && errorStatus(query.error) !== 404 ? (
          <p role="alert" className="text-sm text-rose-700">{getRequestErrorMessage(query.error, { en: "This record could not be loaded. Try again shortly.", vi: "Không tải được hồ sơ này. Bạn hãy thử lại sau ít phút." })}</p>
        ) : query.isError ? (
          <EmptyState
            title={copy({ en: "This person is not in the list", vi: "Không tìm thấy hồ sơ này" })}
            description={copy({ en: "Their departure may have been undone, or the record archived.", vi: "Có thể việc xuất cảnh đã được đính chính hoặc hồ sơ đã được lưu trữ." })}
          />
        ) : null}
      </div>
    );
  }

  const none = copy({ en: "Not recorded", vi: "Chưa ghi nhận" });
  const channel = CARE_CHANNELS.find((item) => item.value === care.channel);
  return (
    <div className="space-y-4">
      {back}
      <SectionHeader
        title={care.name || copy({ en: "No name yet", vi: "Chưa có tên" })}
        description={[care.code, care.orderName].filter(Boolean).join(" · ")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link className="text-sm font-semibold text-indigo-700 hover:underline" to={`/leads/${leadId}`}>{copy({ en: "Recruitment record", vi: "Xem hồ sơ tuyển dụng" })}</Link>
            <Button variant="secondary" onClick={() => setDialog("note")}>{copy({ en: "Record a contact", vi: "Ghi liên hệ hoặc ghi chú" })}</Button>
            <Button onClick={() => setDialog("edit")}>{copy({ en: "Update care", vi: "Cập nhật chăm sóc" })}</Button>
          </div>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title={copy({ en: "How to reach them now", vi: "Liên hệ hiện tại" })}
          subtitle={copy({ en: "This does not replace the phone number on the form.", vi: "Thông tin ở đây không thay thế số điện thoại trong Form đã xác nhận." })}
        >
          <Facts>
            <Fact label={copy({ en: "Contact number", vi: "Số liên hệ" })} value={care.phone ?? (care.leadPhone ? `${care.leadPhone} (${copy({ en: "from the record", vi: "số trong hồ sơ" })})` : none)} />
            <Fact label={copy({ en: "Preferred channel", vi: "Kênh ưu tiên" })} value={channel ? copy(channel) : copy({ en: "Not chosen", vi: "Chưa chọn" })} />
            <Fact label={copy({ en: "Other contact details", vi: "Thông tin liên hệ bổ sung" })} value={care.contactDetail ?? none} />
            <Fact label={copy({ en: "Person responsible", vi: "Người phụ trách" })} value={care.owner ?? copy({ en: "Nobody yet", vi: "Chưa phân công" })} />
          </Facts>
        </Panel>
        <Panel
          title={copy({ en: "Care", vi: "Chăm sóc và việc cần xử lý" })}
          action={<Badge tone={careStatus(care.status).tone}>{copy(careStatus(care.status))}</Badge>}
        >
          <Facts>
            <Fact label={copy({ en: "Departed on", vi: "Ngày xuất cảnh thực tế" })} value={care.departedOn ? formatDay(care.departedOn) : none} />
            <Fact label={copy({ en: "Last contact", vi: "Liên hệ gần nhất" })} value={care.lastContactOn ? formatDay(care.lastContactOn) : none} />
            <Fact label={copy({ en: "Next contact", vi: "Hẹn tiếp" })} value={care.nextContactOn ? formatDay(care.nextContactOn) : copy({ en: "Not planned", vi: "Chưa hẹn" })} />
            <Fact label={copy({ en: "What to handle", vi: "Việc cần xử lý" })} value={care.issue ?? copy({ en: "Nothing recorded", vi: "Chưa có" })} />
          </Facts>
          {care.due ? <p className="mt-3 text-sm font-medium text-amber-800">{copy({ en: "The next contact is due.", vi: "Đã đến hẹn liên hệ với người lao động này." })}</p> : null}
        </Panel>
      </div>
      <Panel title={copy({ en: "Care log", vi: "Lịch sử chăm sóc" })}>
        {care.notes.length ? <ul className="space-y-3">{care.notes.map((note) => <NoteLine key={note.id} note={note} />)}</ul> : <p className="text-sm text-slate-500">{copy({ en: "Nothing recorded yet.", vi: "Chưa có ghi chú chăm sóc." })}</p>}
      </Panel>
      {dialog === "edit" ? <EditDialog care={care} onClose={() => setDialog(null)} /> : null}
      {dialog === "note" ? <NoteDialog care={care} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}

function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid gap-3 text-sm sm:grid-cols-2">{children}</dl>;
}

function Fact(props: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-slate-500">{props.label}</dt>
      <dd className="whitespace-pre-wrap break-words font-medium text-slate-900">{props.value}</dd>
    </div>
  );
}

function NoteLine({ note }: { note: CareNote }) {
  const { copy } = useI18n();
  const when = useWhen();
  const title = {
    contact: copy({ en: `Contacted on ${note.contactedOn ? formatDay(note.contactedOn) : ""}`, vi: `Đã liên hệ ngày ${note.contactedOn ? formatDay(note.contactedOn) : ""}` }),
    note: copy({ en: "Internal note", vi: "Ghi chú nội bộ" }),
    update: copy({ en: "Care updated", vi: "Cập nhật chăm sóc" })
  }[note.kind];
  const text = note.text ?? note.changes?.map((key) => (CARE_DETAILS[key] ? copy(CARE_DETAILS[key]) : key)).join(", ");
  return (
    <li className="border-l-2 border-slate-200 pl-3 text-sm">
      <p className="font-semibold text-slate-900">{title}</p>
      {text ? <p className="whitespace-pre-wrap break-words text-slate-800">{text}</p> : null}
      <p className="text-[13px] text-slate-500">{note.authorUsername} · {when(note.createdAt)}</p>
    </li>
  );
}

function EditDialog({ care, onClose }: { care: CareRecord; onClose: () => void }) {
  const { copy } = useI18n();
  const staff = useCareStaffQuery();
  const save = useSaveCareMutation(care.leadId);
  const [form, setForm] = useState(() => careForm(care));
  // The state this form was opened from: a change made elsewhere meanwhile is refused, not overwritten.
  const [opened] = useState(care);
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify(careForm(opened));
  const problem = careProblem(opened, form, vietnamToday());
  const owners = staff.data ?? [];

  return (
    <ConfirmationDialog
      open
      title={copy({ en: "Update care", vi: "Cập nhật chăm sóc" })}
      description={copy({ en: "Only the contact details and the care change, not the form or the departure.", vi: "Bạn chỉ sửa thông tin liên hệ và việc chăm sóc. Form và mốc xuất cảnh được giữ nguyên." })}
      confirmLabel={copy({ en: "Save", vi: "Lưu chăm sóc" })}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={!dirty || Boolean(problem)}
      error={
        errorStatus(save.error) === 409
          ? copy({ en: "Somebody else has just changed this record, so nothing was saved. Copy what you still need, close this window and open it again.", vi: "Người khác vừa thay đổi hồ sơ này nên nội dung của bạn chưa được lưu. Bạn hãy sao chép phần cần giữ, đóng cửa sổ này rồi mở lại." })
          : save.isError ? getRequestErrorMessage(save.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined
      }
      isPending={save.isPending}
      onCancel={onClose}
      onConfirm={() =>
        save.mutate(
          {
            expectedRevision: opened.revision,
            status: form.status,
            ownerUserId: form.ownerUserId || null,
            nextContactOn: form.nextContactOn || null,
            issue: form.issue.trim() || null,
            phone: form.phone.trim() || null,
            channel: form.channel || null,
            contactDetail: form.contactDetail.trim() || null
          },
          { onSuccess: onClose }
        )
      }
    >
      <div className="mt-4 grid gap-3 text-left sm:grid-cols-2">
        <Input label={copy({ en: "Contact number", vi: "Số liên hệ hiện tại" })} inputMode="tel" autoComplete="off" maxLength={35} placeholder={care.leadPhone ?? undefined} value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
        <Select label={copy({ en: "Preferred channel", vi: "Kênh ưu tiên" })} value={form.channel} onChange={(e) => set({ channel: e.target.value })}>
          <option value="">{copy({ en: "Not chosen", vi: "Chưa chọn" })}</option>
          {CARE_CHANNELS.map((item) => <option key={item.value} value={item.value}>{copy(item)}</option>)}
        </Select>
        <Input label={copy({ en: "Other contact details", vi: "Thông tin liên hệ bổ sung" })} maxLength={160} value={form.contactDetail} onChange={(e) => set({ contactDetail: e.target.value })} />
        <Select label={copy({ en: "Person responsible", vi: "Người phụ trách" })} value={form.ownerUserId} onChange={(e) => set({ ownerUserId: e.target.value })}>
          <option value="">{copy({ en: "Nobody yet", vi: "Chưa phân công" })}</option>
          {/* Someone who has since lost the right stays selectable until replaced. */}
          {opened.ownerUserId && !owners.some((user) => user.id === opened.ownerUserId) ? <option value={opened.ownerUserId}>{opened.owner}</option> : null}
          {owners.map((user) => <option key={user.id} value={user.id}>{user.username}</option>)}
        </Select>
        <Select label={copy({ en: "Care status", vi: "Trạng thái chăm sóc" })} value={form.status} onChange={(e) => set({ status: e.target.value as CareStatus })}>
          {CARE_STATUSES.map((status) => <option key={status.value} value={status.value}>{copy(status)}</option>)}
        </Select>
        <Input label={copy({ en: "Next contact", vi: "Hẹn tiếp" })} type="date" min={vietnamToday()} value={form.nextContactOn} onChange={(e) => set({ nextContactOn: e.target.value })} />
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          {copy({ en: "What to handle", vi: "Việc cần xử lý" })}
          <textarea className={`mt-1.5 ${TEXTAREA}`} rows={3} maxLength={600} value={form.issue} onChange={(e) => set({ issue: e.target.value })} />
        </label>
        {dirty && problem ? <p role="alert" className="text-sm text-rose-700 sm:col-span-2">{copy(problem)}</p> : null}
      </div>
    </ConfirmationDialog>
  );
}

function NoteDialog({ care, onClose }: { care: CareRecord; onClose: () => void }) {
  const { copy } = useI18n();
  const add = useAddCareNoteMutation(care.leadId);
  const today = vietnamToday();
  const [kind, setKind] = useState<"contact" | "note">("contact");
  const [contactedOn, setContactedOn] = useState(today);
  const [text, setText] = useState("");
  // The same while this dialog is open, so trying again after a lost answer adds the note once.
  const requestId = useRef<string | null>(null);
  const edit = (change: () => void) => { requestId.current = null; change(); };
  const validDay = Boolean(contactedOn) && contactedOn <= today && contactedOn >= (care.departedOn ?? "");

  return (
    <ConfirmationDialog
      open
      title={copy({ en: "Record a contact", vi: "Ghi liên hệ hoặc ghi chú" })}
      description={copy({ en: "Only staff can read this.", vi: "Nội dung này chỉ lưu nội bộ." })}
      confirmLabel={copy({ en: "Save", vi: "Lưu ghi nhận" })}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={!text.trim() || (kind === "contact" && !validDay)}
      error={add.isError ? getRequestErrorMessage(add.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
      isPending={add.isPending}
      onCancel={onClose}
      onConfirm={() => {
        requestId.current ??= crypto.randomUUID();
        add.mutate({ requestId: requestId.current, kind, contactedOn: kind === "contact" ? contactedOn : null, text: text.trim() }, { onSuccess: onClose });
      }}
    >
      <div className="mt-4 space-y-3 text-left">
        <Select label={copy({ en: "Kind", vi: "Loại ghi nhận" })} value={kind} onChange={(e) => edit(() => setKind(e.target.value as "contact" | "note"))}>
          <option value="contact">{copy({ en: "Contacted the person", vi: "Đã liên hệ" })}</option>
          <option value="note">{copy({ en: "Internal note", vi: "Ghi chú nội bộ" })}</option>
        </Select>
        {kind === "contact" ? (
          <Input
            label={copy({ en: "Contacted on", vi: "Ngày liên hệ" })}
            type="date"
            min={care.departedOn ?? undefined}
            max={today}
            value={contactedOn}
            hint={validDay ? undefined : copy({ en: "Choose a day between the departure and today.", vi: "Hãy chọn ngày từ ngày xuất cảnh đến hôm nay." })}
            onChange={(e) => edit(() => setContactedOn(e.target.value))}
          />
        ) : null}
        <label className="block text-sm font-medium text-slate-700">
          {copy({ en: "What was said or done", vi: "Nội dung" })}
          <textarea className={`mt-1.5 ${TEXTAREA}`} rows={4} maxLength={900} value={text} onChange={(e) => edit(() => setText(e.target.value))} />
        </label>
      </div>
    </ConfirmationDialog>
  );
}
