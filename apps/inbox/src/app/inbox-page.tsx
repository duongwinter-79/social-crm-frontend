import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { decodeJwtUser, useSessionStore, type MessageRecord, type ThreadSummary } from "@social-crm/api/common";
import { inboxApi } from "@social-crm/api/inbox";
import { Badge, Button, EmptyState, Input, useImeSafeInput } from "@social-crm/ui";
import "../styles/inbox.css";

const ZALO_TEXT_MAX_LENGTH = 2000;
const CRM_APP_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_CRM_APP_URL) || "http://localhost:5173";

function requestError(error: unknown): string {
  const response = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (typeof response === "string") return response;
  if (response && typeof response === "object" && "message" in response) {
    const nested = (response as { message?: unknown }).message;
    if (typeof nested === "string") return nested;
  }
  if (Array.isArray(response)) return response.map(String).join(", ");
  return "The request failed.";
}

function threadTitle(thread: ThreadSummary) {
  return thread.lead?.displayName || thread.lead?.fullName || thread.externalId || "Zalo contact";
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "Z";
}

function formatWhen(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const sameDay = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(
    "vi-VN",
    sameDay ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }
  ).format(date);
}

const sessionBoot = inboxApi.bootstrapSession();

export function InboxPage() {
  const queryClient = useQueryClient();
  const user = useSessionStore((state) => state.user);
  const accessToken = useSessionStore((state) => state.accessToken);
  const [booting, setBooting] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const draftIme = useImeSafeInput<HTMLTextAreaElement>(draft, (event) => setDraft(event.target.value));
  const messagePane = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    sessionBoot.finally(() => {
      if (active) setBooting(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const signedIn = Boolean(accessToken && user);
  const isAdmin = Boolean(user?.roles?.includes("admin"));

  const threads = useQuery({
    queryKey: ["inbox-threads", search],
    enabled: signedIn,
    refetchInterval: 8000,
    queryFn: () => inboxApi.listZaloThreads({ offset: 0, limit: 50, search: search.trim() || undefined })
  });

  const messages = useQuery({
    queryKey: ["inbox-messages", selectedId],
    enabled: signedIn && Boolean(selectedId),
    refetchInterval: 5000,
    queryFn: () => inboxApi.listThreadMessages(selectedId as string, { offset: 0, limit: 50 })
  });

  const selected = useMemo(
    () => threads.data?.data.find((thread) => thread.id === selectedId) ?? null,
    [threads.data, selectedId]
  );

  const orderedMessages = useMemo(() => {
    const rows = messages.data?.data ?? [];
    return [...rows].reverse();
  }, [messages.data]);

  useEffect(() => {
    const pane = messagePane.current;
    if (pane) pane.scrollTop = pane.scrollHeight;
  }, [orderedMessages, selectedId]);

  const login = useMutation({
    mutationFn: () => inboxApi.login(username.trim(), password),
    onSuccess: () => {
      setPassword("");
      setLoginError(null);
    },
    onError: (error) => setLoginError(requestError(error))
  });

  const send = useMutation({
    mutationFn: (text: string) => inboxApi.sendZaloMessage({ threadId: selectedId as string, text }),
    onSuccess: async () => {
      setDraft("");
      setSendError(null);
      await queryClient.invalidateQueries({ queryKey: ["inbox-messages", selectedId] });
      await queryClient.invalidateQueries({ queryKey: ["inbox-threads"] });
    },
    onError: (error) => setSendError(requestError(error))
  });

  function onLogin(event: FormEvent) {
    event.preventDefault();
    login.mutate();
  }

  function onSend(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selectedId) return;
    send.mutate(text);
  }

  if (booting) {
    return <main className="inbox-status">Loading session…</main>;
  }

  if (!signedIn) {
    return (
      <main className="inbox-login">
        <div className="inbox-login-shell">
          <section className="inbox-login-brand">
            <div className="inbox-brand-row">
              <div className="inbox-brand-mark">
                <img src="/sao-mai-logo.png" alt="" />
              </div>
              <div>
                <div className="inbox-kicker">Social CRM</div>
                <div className="inbox-rail-title" style={{ color: "rgb(var(--crm-slate-900))" }}>
                  Inbox
                </div>
              </div>
            </div>
            <h1>Every customer conversation in one place.</h1>
            <p className="lead">
              Read and reply without leaving the same staff account the CRM already uses. Zalo is connected. Facebook and TikTok join this screen next.
            </p>
            <div className="inbox-feature-grid">
              <article className="inbox-feature is-live">
                <strong>Zalo OA</strong>
                <span>Live threads from the CRM webhook, with replies on the same connection.</span>
              </article>
              <article className="inbox-feature is-next">
                <strong>Facebook</strong>
                <span>Messenger for the business Page, once the app review is in place.</span>
              </article>
              <article className="inbox-feature is-next">
                <strong>TikTok</strong>
                <span>Direct messages after TikTok approves Business Messaging.</span>
              </article>
            </div>
          </section>
          <section className="inbox-login-card">
            <div className="inbox-kicker">Staff sign in</div>
            <h2>Welcome back</h2>
            <p className="sub">Use your CRM username. This inbox does not create a separate account.</p>
            <form className="inbox-login-form" onSubmit={onLogin}>
              <Input label="Username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" />
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
              {loginError ? <p className="inbox-error">{loginError}</p> : null}
              <Button type="submit" disabled={login.isPending || !username.trim() || !password}>
                {login.isPending ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </section>
        </div>
      </main>
    );
  }

  const sessionUser = user ?? (accessToken ? decodeJwtUser(accessToken) : null);
  const rows = threads.data?.data ?? [];

  return (
    <div className="inbox-app">
      <aside className="inbox-rail">
        <div className="inbox-brand-row">
          <div className="inbox-brand-mark">
            <img src="/sao-mai-logo.png" alt="" />
          </div>
          <div>
            <div className="inbox-kicker">Social CRM</div>
            <div className="inbox-rail-title">Inbox</div>
            <p className="inbox-rail-text">Customer conversations</p>
          </div>
        </div>
        <div>
          <div className="inbox-rail-label">Channels</div>
          <div className="inbox-channel-list" style={{ marginTop: 10 }}>
            <button type="button" className="inbox-channel is-active">
              Zalo
              <span className="inbox-channel-meta">{threads.data?.total ?? rows.length}</span>
            </button>
            <button type="button" className="inbox-channel" disabled>
              Facebook
              <span className="inbox-channel-meta">Soon</span>
            </button>
            <button type="button" className="inbox-channel" disabled>
              TikTok
              <span className="inbox-channel-meta">Soon</span>
            </button>
          </div>
        </div>
        <div className="inbox-rail-user">
          <div>
            <strong>{sessionUser?.username}</strong>
            <span>{isAdmin ? "Admin" : "Staff"}</span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void inboxApi.logout();
            }}
          >
            Sign out
          </Button>
        </div>
      </aside>

      <div className="inbox-stage">
        <div className={`inbox-panes ${selected ? "is-reading" : ""}`}>
          <section className="inbox-panel inbox-list">
            <div className="inbox-list-head">
              <div className="inbox-kicker">Zalo OA</div>
              <h2 style={{ margin: "6px 0 12px", fontSize: 22, letterSpacing: "-0.03em" }}>Conversations</h2>
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or phone" />
            </div>
            <div className="inbox-list-scroll">
              {threads.isLoading ? <p className="inbox-status">Loading conversations…</p> : null}
              {threads.isError ? <p className="inbox-error" style={{ margin: 16 }}>{requestError(threads.error)}</p> : null}
              {rows.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  className={`inbox-thread-row ${thread.id === selectedId ? "is-selected" : ""}`}
                  onClick={() => {
                    setSelectedId(thread.id);
                    setSendError(null);
                  }}
                >
                  <span className="inbox-avatar">{initials(threadTitle(thread))}</span>
                  <span className="inbox-thread-copy">
                    <span className="inbox-thread-top">
                      <strong>{threadTitle(thread)}</strong>
                      <time>{formatWhen(thread.lastMessageAt)}</time>
                    </span>
                    <span className="inbox-preview">{thread.lastMessage?.content || "No message yet"}</span>
                  </span>
                </button>
              ))}
              {threads.data && rows.length === 0 ? (
                <div className="inbox-empty">
                  <EmptyState title="No Zalo conversations" description="Messages already stored by the CRM webhook will show up here." />
                </div>
              ) : null}
            </div>
          </section>

          <section className="inbox-panel inbox-thread">
            {!selected ? (
              <div className="inbox-empty">
                <EmptyState title="Select a conversation" description="Replies go out on the same Zalo Official Account the CRM already uses." />
              </div>
            ) : (
              <>
                <header className="inbox-thread-head">
                  <div className="inbox-thread-title">
                    <Button className="inbox-back" variant="ghost" size="sm" onClick={() => setSelectedId(null)}>
                      Back
                    </Button>
                    <span className="inbox-avatar">{initials(threadTitle(selected))}</span>
                    <div>
                      <h2>{threadTitle(selected)}</h2>
                      <p>{selected.lead?.phone || selected.lead?.fullName || "Zalo"}</p>
                    </div>
                  </div>
                  <div className="inbox-thread-actions">
                    <Badge tone="accent">Zalo</Badge>
                    {selected.lead?.id ? (
                      <a className="inbox-crm-link" href={`${CRM_APP_URL}/leads/${selected.lead.id}`}>
                        Open in CRM
                      </a>
                    ) : null}
                  </div>
                </header>
                <div className="inbox-messages" ref={messagePane}>
                  {messages.isLoading ? <p className="inbox-status">Loading messages…</p> : null}
                  {messages.isError ? <p className="inbox-error">{requestError(messages.error)}</p> : null}
                  {orderedMessages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}
                </div>
                <form className="inbox-composer" onSubmit={onSend}>
                  {isAdmin ? (
                    <>
                      <textarea
                        rows={3}
                        maxLength={ZALO_TEXT_MAX_LENGTH}
                        value={draftIme.value}
                        onChange={draftIme.onChange}
                        onCompositionStart={draftIme.onCompositionStart}
                        onCompositionEnd={draftIme.onCompositionEnd}
                        placeholder="Reply on Zalo"
                      />
                      <div className="inbox-composer-bar">
                        <span>
                          {draft.length}/{ZALO_TEXT_MAX_LENGTH}
                        </span>
                        <Button type="submit" disabled={send.isPending || !draft.trim()}>
                          {send.isPending ? "Sending…" : "Send"}
                        </Button>
                      </div>
                      {sendError ? <p className="inbox-error" style={{ marginTop: 10 }}>{sendError}</p> : null}
                    </>
                  ) : (
                    <p className="inbox-status" style={{ padding: 0 }}>
                      You can read this conversation. Sending a Zalo reply is limited to admins, same as the CRM.
                    </p>
                  )}
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: MessageRecord }) {
  const outbound = message.direction === "outbound";
  return (
    <div className={`inbox-bubble ${outbound ? "is-out" : ""}`}>
      <p>{message.content || (message.type !== "text" ? `[${message.type}]` : "")}</p>
      <time>{formatWhen(message.createdAt)}</time>
    </div>
  );
}
