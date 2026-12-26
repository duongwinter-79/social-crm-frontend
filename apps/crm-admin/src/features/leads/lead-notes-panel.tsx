import { useRef, useState } from "react";
import { Button, Panel } from "@social-crm/ui";
import { useAddLeadNoteMutation, useLeadNotesQuery, usePermissions } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { useWhen } from "./lead-archive";

const SHOWN = 3;

/** Consulting notes, apart from the form. Newest first; a correction is a new note. */
export function LeadNotesPanel({ leadId }: { leadId: string }) {
  const { copy } = useI18n();
  const { canEditLeads } = usePermissions();
  const when = useWhen();
  const query = useLeadNotesQuery(leadId);
  const add = useAddLeadNoteMutation(leadId);
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  // Kept until the note is saved, so trying again after a lost answer adds it once.
  const requestId = useRef<string | null>(null);
  const notes = query.data ?? [];

  const save = () => {
    requestId.current ??= crypto.randomUUID();
    add.mutate({ requestId: requestId.current, text: text.trim() }, { onSuccess: () => { requestId.current = null; setText(""); } });
  };

  return (
    <Panel title={copy({ en: "Consulting notes", vi: "Ghi chú tư vấn" })}>
      {canEditLeads ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <textarea
            aria-label={copy({ en: "New note", vi: "Ghi chú mới" })}
            placeholder={copy({ en: "What to do next, what the person said…", vi: "Ghi lại việc cần làm tiếp theo hoặc điều ứng viên đã trao đổi…" })}
            value={text}
            onChange={(e) => { requestId.current = null; setText(e.target.value); }}
            maxLength={2000}
            rows={2}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 outline-none hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 max-md:text-base"
          />
          <Button onClick={save} disabled={!text.trim() || add.isPending}>{copy({ en: "Save note", vi: "Lưu ghi chú" })}</Button>
        </div>
      ) : null}
      {query.isError ? <p className="mt-3 text-sm text-rose-700">{copy({ en: "The notes could not be loaded.", vi: "Không tải được ghi chú." })}</p> : null}
      {query.isSuccess && !notes.length ? <p className="mt-3 text-sm text-slate-500">{copy({ en: "No notes yet.", vi: "Chưa có ghi chú." })}</p> : null}
      {notes.length ? (
        <ul className="mt-3 space-y-2">
          {(all ? notes : notes.slice(0, SHOWN)).map((note) => (
            <li key={note.id} className="border-l-2 border-slate-200 pl-3 text-sm">
              <p className="whitespace-pre-wrap break-words text-slate-900">{note.text}</p>
              <p className="text-[13px] text-slate-500">{note.authorUsername} · {when(note.createdAt)}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {notes.length > SHOWN ? (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll((value) => !value)}>
          {all ? copy({ en: "Show fewer", vi: "Thu gọn" }) : copy({ en: `Show all ${notes.length} notes`, vi: `Xem cả ${notes.length} ghi chú` })}
        </Button>
      ) : null}
    </Panel>
  );
}
