import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@social-crm/api/common";
import { connectApi, type QuickReply } from "@social-crm/api/connect";
import { requestError } from "./format";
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
  const panel = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [tooLong, setTooLong] = useState<string | null>(null);

  // By person, so the next one to sign in here never sees these.
  const username = useSessionStore((state) => state.user?.username);
  const replies = useQuery({ queryKey: ["connect-quick-replies", username], queryFn: () => connectApi.listQuickReplies(), enabled: open });
  const reload = () => queryClient.invalidateQueries({ queryKey: ["connect-quick-replies"] });

  const save = useMutation({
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
      aria-label="Quick replies"
      onToggle={(event) => setOpen(event.newState === "open")}
    >
      {editing ? (
        <form className="connect-quick-form" onSubmit={submit}>
          <h3>{editing.reply ? "Edit quick reply" : "New quick reply"}</h3>
          <label>
            Name
            <input
              autoFocus
              value={editing.title}
              maxLength={TITLE_MAX}
              onChange={(event) => setEditing({ ...editing, title: event.target.value })}
              placeholder="For example: Hẹn gọi lại"
            />
          </label>
          <label>
            Text
            <textarea
              rows={6}
              value={editing.body}
              maxLength={BODY_MAX}
              onChange={(event) => setEditing({ ...editing, body: event.target.value })}
            />
          </label>
          <p className="connect-quick-note">
            <span>Don't save a customer's phone number or ID here.</span>
            <span>
              {editing.body.length}/{BODY_MAX}
            </span>
          </p>
          {save.isError ? (
            <p className="connect-alert" role="alert">
              {requestError(save.error)}
            </p>
          ) : null}
          <div className="connect-quick-actions">
            <button type="submit" className="is-main" disabled={!editing.title.trim() || !editing.body.trim() || save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <header className="connect-quick-head">
            <h3>{archived ? "Archived quick replies" : "Quick replies"}</h3>
            <button type="button" className="connect-quick-close" onClick={() => panel.current?.hidePopover()} aria-label="Close">
              ×
            </button>
          </header>
          <input
            type="search"
            className="connect-quick-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your quick replies"
            aria-label="Search your quick replies"
          />

          {replies.isError || move.isError ? (
            <p className="connect-alert" role="alert">
              {requestError(move.error ?? replies.error)}
            </p>
          ) : null}
          {tooLong ? (
            <p className="connect-alert" role="alert">
              “{tooLong}” doesn't fit with what you have typed. Shorten your reply first. Nothing was changed.
            </p>
          ) : null}

          {replies.isLoading ? <p className="connect-quick-empty">Loading…</p> : null}
          {replies.isSuccess && rows.length === 0 ? (
            <p className="connect-quick-empty">
              {search.trim()
                ? `Nothing matches “${search.trim()}”.`
                : archived
                  ? "Nothing archived."
                  : "Save the replies you type often, and use them in any conversation. Only you can see them."}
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
                  <button type="button" className="connect-quick-text" onClick={() => use(reply)} title="Put this in my reply">
                    <strong>{reply.title}</strong>
                    <span>{reply.body}</span>
                  </button>
                )}
                <div className="connect-quick-row-actions">
                  {archived ? null : (
                    <button
                      type="button"
                      aria-label={`Edit ${reply.title}`}
                      onClick={() => edit({ reply, title: reply.title, body: reply.body })}
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`${archived ? "Restore" : "Archive"} ${reply.title}`}
                    disabled={move.isPending}
                    onClick={() => move.mutate(reply)}
                  >
                    {archived ? "Restore" : "Archive"}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <footer className="connect-quick-actions">
            {archived ? (
              <button type="button" onClick={() => show(false)}>
                Back to quick replies
              </button>
            ) : (
              <>
                <button type="button" className="is-main" onClick={() => edit({ reply: null, title: "", body: "" })}>
                  New
                </button>
                {props.draft.trim() ? (
                  <button type="button" onClick={() => edit({ reply: null, title: "", body: props.draft.trim().slice(0, BODY_MAX) })}>
                    Save what I typed
                  </button>
                ) : null}
                {archivedCount ? (
                  <button type="button" onClick={() => show(true)}>
                    Archived ({archivedCount})
                  </button>
                ) : null}
              </>
            )}
          </footer>
          <small>Choosing one fills your reply box. Nothing is sent until you press Send.</small>
        </>
      )}
    </div>
  );
}
