import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@social-crm/api/common";
import { connectApi, type QuickReply } from "@social-crm/api/connect";
import { useI18n } from "@/i18n";
import { requestError } from "./format";
import { quiet } from "./queries";
import { BODY_MAX, findReplies, TITLE_MAX } from "./quick-replies";

type Editing = { reply: QuickReply | null; title: string; body: string };

/**
 * Personal ready-made replies, the same on every channel. Using one only fills
 * the reply box. Kept outside the reply form: it has a form of its own.
 */
export function QuickRepliesPanel(props: {
  id: string;
  draft: string;
  /** False when the reply box has no room for it. */
  onInsert: (body: string) => boolean;
}) {
  const { copy } = useI18n();
  const panel = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [tooLong, setTooLong] = useState<string | null>(null);

  // By person, so the next one to sign in here never sees these.
  const username = useSessionStore((state) => state.user?.username);
  const replies = useQuery({ ...quiet, queryKey: ["connect-quick-replies", username], queryFn: () => connectApi.listQuickReplies(), enabled: open });
  const reload = () => queryClient.invalidateQueries({ queryKey: ["connect-quick-replies"] });

  const save = useMutation({
    ...quiet,
    mutationFn: ({ reply, title, body }: Editing) =>
      reply ? connectApi.updateQuickReply(reply.id, { title, body, version: reply.version }) : connectApi.createQuickReply({ title, body }),
    onSuccess: () => {
      setEditing(null);
      setArchived(false);
      setSearch("");
    },
    onSettled: reload
  });
  const move = useMutation({
    ...quiet,
    mutationFn: (reply: QuickReply) => connectApi.setQuickReplyArchived(reply.id, { version: reply.version, archived: !reply.archived }),
    onSettled: reload
  });

  function edit(next: Editing) {
    save.reset();
    move.reset();
    setTooLong(null);
    setEditing(next);
  }

  function show(which: boolean) {
    move.reset();
    setTooLong(null);
    setArchived(which);
  }

  function use(reply: QuickReply) {
    if (!props.onInsert(reply.body)) {
      setTooLong(reply.title);
      return;
    }
    setTooLong(null);
    panel.current?.hidePopover();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (editing && editing.title.trim() && editing.body.trim() && !save.isPending) save.mutate(editing);
  }

  const all = replies.data ?? [];
  const rows = findReplies(all, search, archived);
  const archivedCount = all.filter((reply) => reply.archived).length;

  return (
    <div
      ref={panel}
      id={props.id}
      popover="auto"
      className="connect-quick"
      role="dialog"
      aria-label={copy({ en: "Quick replies", vi: "Tin nhắn nhanh" })}
      onToggle={(event) => setOpen(event.newState === "open")}
    >
      {editing ? (
        <form className="connect-quick-form" onSubmit={submit}>
          <h3>{editing.reply ? copy({ en: "Edit quick reply", vi: "Sửa tin nhắn nhanh" }) : copy({ en: "New quick reply", vi: "Tin nhắn nhanh mới" })}</h3>
          <label>
            {copy({ en: "Name", vi: "Tên" })}
            <input
              autoFocus
              value={editing.title}
              maxLength={TITLE_MAX}
              onChange={(event) => setEditing({ ...editing, title: event.target.value })}
              placeholder={copy({ en: "For example: Hẹn gọi lại", vi: "Ví dụ: Hẹn gọi lại" })}
            />
          </label>
          <label>
            {copy({ en: "Text", vi: "Nội dung" })}
            <textarea
              rows={6}
              value={editing.body}
              maxLength={BODY_MAX}
              onChange={(event) => setEditing({ ...editing, body: event.target.value })}
            />
          </label>
          <p className="connect-quick-note">
            <span>
              {copy({
                en: "Don't save a customer's phone number or ID here.",
                vi: "Không lưu số điện thoại hoặc giấy tờ của khách ở đây."
              })}
            </span>
            <span>
              {editing.body.length}/{BODY_MAX}
            </span>
          </p>
          {save.isError ? (
            <p className="connect-alert" role="alert">
              {requestError(save.error, copy)}
            </p>
          ) : null}
          <div className="connect-quick-actions">
            <button type="submit" className="is-main" disabled={!editing.title.trim() || !editing.body.trim() || save.isPending}>
              {save.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save", vi: "Lưu" })}
            </button>
            <button type="button" onClick={() => setEditing(null)}>
              {copy({ en: "Cancel", vi: "Hủy" })}
            </button>
          </div>
        </form>
      ) : (
        <>
          <header className="connect-quick-head">
            <h3>{archived ? copy({ en: "Archived quick replies", vi: "Tin nhắn nhanh đã lưu trữ" }) : copy({ en: "Quick replies", vi: "Tin nhắn nhanh" })}</h3>
            <button type="button" className="connect-quick-close" onClick={() => panel.current?.hidePopover()} aria-label={copy({ en: "Close", vi: "Đóng" })}>
              ×
            </button>
          </header>
          <input
            type="search"
            className="connect-quick-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={copy({ en: "Search your quick replies", vi: "Tìm trong tin nhắn nhanh của bạn" })}
            aria-label={copy({ en: "Search your quick replies", vi: "Tìm trong tin nhắn nhanh của bạn" })}
          />

          {replies.isError || move.isError ? (
            <p className="connect-alert" role="alert">
              {requestError(move.error ?? replies.error, copy)}
            </p>
          ) : null}
          {tooLong ? (
            <p className="connect-alert" role="alert">
              {copy({
                en: `“${tooLong}” doesn't fit with what you have typed. Shorten your reply first. Nothing was changed.`,
                vi: `Không đủ chỗ để thêm “${tooLong}” vào nội dung bạn đang soạn. Bạn rút ngắn câu trả lời trước nhé. Nội dung đang soạn vẫn giữ nguyên.`
              })}
            </p>
          ) : null}

          {replies.isLoading ? <p className="connect-quick-empty">{copy({ en: "Loading…", vi: "Đang tải…" })}</p> : null}
          {replies.isSuccess && rows.length === 0 ? (
            <p className="connect-quick-empty">
              {search.trim()
                ? copy({ en: `Nothing matches “${search.trim()}”.`, vi: `Không có tin nhắn nào khớp với “${search.trim()}”.` })
                : archived
                  ? copy({ en: "Nothing archived.", vi: "Chưa lưu trữ tin nhắn nào." })
                  : copy({
                      en: "Save the replies you type often, and use them in any conversation. Only you can see them.",
                      vi: "Lưu những câu bạn hay trả lời để dùng lại trong mọi cuộc trò chuyện. Chỉ mình bạn thấy các tin nhắn này."
                    })}
            </p>
          ) : null}

          <ul className="connect-quick-rows">
            {rows.map((reply) => (
              <li key={reply.id}>
                {archived ? (
                  <div className="connect-quick-text">
                    <strong>{reply.title}</strong>
                    <span>{reply.body}</span>
                  </div>
                ) : (
                  <button type="button" className="connect-quick-text" onClick={() => use(reply)} title={copy({ en: "Put this in my reply", vi: "Đưa vào ô trả lời" })}>
                    <strong>{reply.title}</strong>
                    <span>{reply.body}</span>
                  </button>
                )}
                <div className="connect-quick-row-actions">
                  {archived ? null : (
                    <button
                      type="button"
                      aria-label={copy({ en: `Edit ${reply.title}`, vi: `Sửa ${reply.title}` })}
                      onClick={() => edit({ reply, title: reply.title, body: reply.body })}
                    >
                      {copy({ en: "Edit", vi: "Sửa" })}
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={archived ? copy({ en: `Restore ${reply.title}`, vi: `Khôi phục ${reply.title}` }) : copy({ en: `Archive ${reply.title}`, vi: `Lưu trữ ${reply.title}` })}
                    disabled={move.isPending}
                    onClick={() => move.mutate(reply)}
                  >
                    {archived ? copy({ en: "Restore", vi: "Khôi phục" }) : copy({ en: "Archive", vi: "Lưu trữ" })}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <footer className="connect-quick-actions">
            {archived ? (
              <button type="button" onClick={() => show(false)}>
                {copy({ en: "Back to quick replies", vi: "Về tin nhắn nhanh" })}
              </button>
            ) : (
              <>
                <button type="button" className="is-main" onClick={() => edit({ reply: null, title: "", body: "" })}>
                  {copy({ en: "New", vi: "Thêm mới" })}
                </button>
                {props.draft.trim() ? (
                  <button type="button" onClick={() => edit({ reply: null, title: "", body: props.draft.trim().slice(0, BODY_MAX) })}>
                    {copy({ en: "Save what I typed", vi: "Lưu nội dung đang soạn" })}
                  </button>
                ) : null}
                {archivedCount ? (
                  <button type="button" onClick={() => show(true)}>
                    {copy({ en: "Archived", vi: "Đã lưu trữ" })} ({archivedCount})
                  </button>
                ) : null}
              </>
            )}
          </footer>
          <small>
            {copy({
              en: "Choosing one fills your reply box. Nothing is sent until you press Send.",
              vi: "Khi bạn chọn, nội dung được đưa vào ô trả lời và chỉ gửi đi khi bạn bấm Gửi."
            })}
          </small>
        </>
      )}
    </div>
  );
}
