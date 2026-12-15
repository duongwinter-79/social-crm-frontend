import { FormEvent, KeyboardEvent, ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageListResponse, MessageRecord, ThreadSummary } from "@social-crm/api/common";
import { connectApi } from "@social-crm/api/connect";
import { useImeSafeInput } from "@social-crm/ui";
import { channelOf } from "./channels";
import {
  avatarTone,
  bubbleTime,
  dayKey,
  dayLabel,
  fullTime,
  initials,
  nonTextLabel,
  requestError,
  threadSubtitle,
  threadTitle
} from "./format";
import { sendMutationKey } from "./live";

const PAGE_SIZE = 50;
/** New messages arrive live. Polling is the fallback, and a slow safety net while live. */
const POLL_MS = 5_000;
const POLL_LIVE_MS = 60_000;
/** Polling re-reads the whole window, so keep it bounded. Older history lives in the CRM. */
const MAX_WINDOW = 300;
/** Show the character counter for the last stretch before the limit. */
const COUNTER_LAST = 500;
const NEAR_BOTTOM_PX = 96;
const CRM_APP_URL =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_CRM_APP_URL) || "http://localhost:5173";

export function Conversation(props: { thread: ThreadSummary; isAdmin: boolean; live: boolean; onBack: () => void }) {
  const { thread } = props;
  const channel = channelOf(thread);
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [unseen, setUnseen] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const lastRenderedId = useRef<string | null>(null);
  /** The oldest message on screen before "Load earlier", and its distance from the top of the view. */
  const earlierAnchor = useRef<{ id: string; offset: number } | null>(null);

  const messages = useQuery({
    queryKey: ["connect-messages", thread.id, limit],
    refetchInterval: props.live ? POLL_LIVE_MS : POLL_MS,
    placeholderData: keepPreviousData,
    queryFn: () => connectApi.listThreadMessages(thread.id, { offset: 0, limit })
  });

  const ordered = useMemo(() => [...(messages.data?.data ?? [])].reverse(), [messages.data]);
  const total = messages.data?.total ?? 0;
  const hasEarlier = total > ordered.length;

  const send = useMutation({
    mutationKey: sendMutationKey(thread.id),
    mutationFn: (text: string) => connectApi.sendMessage(channel.id, { threadId: thread.id, text }),
    onSuccess: ({ message }) => {
      // Show the stored message straight away; the refetch below then confirms it.
      queryClient.setQueriesData<MessageListResponse>({ queryKey: ["connect-messages", thread.id] }, (page) =>
        page && !page.data.some((row) => row.id === message.id)
          ? { ...page, data: [message, ...page.data], total: page.total + 1 }
          : page
      );
      void queryClient.invalidateQueries({ queryKey: ["connect-messages", thread.id] });
      void queryClient.invalidateQueries({ queryKey: ["connect-threads"] });
    },
    // Live replies in this conversation are held back while one is being sent, so
    // pick up a colleague's reply that arrived meanwhile.
    onError: () => void queryClient.invalidateQueries({ queryKey: ["connect-messages", thread.id] })
  });

  function scrollToBottom(behavior: ScrollBehavior = "auto") {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    nearBottom.current = true;
    setUnseen(0);
  }

  // Keep the reader where they are: open at the newest message, follow new
  // messages only when already at the bottom, and hold position when older
  // messages are prepended.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || ordered.length === 0) return;
    const newest = ordered[ordered.length - 1]!;

    const anchor = earlierAnchor.current;
    if (anchor && ordered[0]?.id !== anchor.id) {
      const row = el.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(anchor.id)}"]`);
      if (row) el.scrollTop += row.getBoundingClientRect().top - el.getBoundingClientRect().top - anchor.offset;
      earlierAnchor.current = null;
    } else if (lastRenderedId.current === null) {
      el.scrollTop = el.scrollHeight;
    } else if (newest.id !== lastRenderedId.current) {
      if (nearBottom.current || newest.direction === "outbound") {
        el.scrollTop = el.scrollHeight;
        setUnseen(0);
      } else {
        const seenAt = ordered.findIndex((message) => message.id === lastRenderedId.current);
        setUnseen((count) => count + (seenAt >= 0 ? ordered.length - 1 - seenAt : 1));
      }
    }
    lastRenderedId.current = newest.id;
  }, [ordered]);

  useLayoutEffect(() => {
    if (send.isPending) scrollToBottom();
  }, [send.isPending]);

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (nearBottom.current && unseen) setUnseen(0);
  }

  function loadEarlier() {
    const el = scroller.current;
    const oldest = ordered[0];
    const row = oldest && el?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(oldest.id)}"]`);
    if (el && oldest && row) {
      earlierAnchor.current = { id: oldest.id, offset: row.getBoundingClientRect().top - el.getBoundingClientRect().top };
    }
    setLimit((value) => Math.min(value + PAGE_SIZE, MAX_WINDOW));
  }

  const title = threadTitle(thread);
  const leadId = thread.lead?.id;

  return (
    <section className="connect-convo" aria-label={`Conversation with ${title}`}>
      <header className="connect-convo-head">
        <button type="button" className="connect-back" onClick={props.onBack} aria-label="Back to conversations">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12.8 4.2a.75.75 0 0 1 0 1.06L8.06 10l4.74 4.74a.75.75 0 1 1-1.06 1.06l-5.27-5.27a.75.75 0 0 1 0-1.06l5.27-5.27a.75.75 0 0 1 1.06 0Z" />
          </svg>
        </button>
        <span className={`connect-avatar ${avatarTone(thread.id)}`} aria-hidden="true">
          {initials(title)}
        </span>
        <div className="connect-convo-title">
          <h2>{title}</h2>
          <p>{threadSubtitle(thread)}</p>
        </div>
        {leadId ? (
          <a className="connect-crm-link" href={`${CRM_APP_URL}/leads/${leadId}`} target="_blank" rel="noopener noreferrer">
            <span className="connect-crm-link-long">Open lead in CRM</span>
            <span className="connect-crm-link-short">CRM</span>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M11 3.75a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0V5.56l-6.22 6.22a.75.75 0 1 1-1.06-1.06l6.22-6.22h-2.69a.75.75 0 0 1-.75-.75ZM4.5 6.25c0-.41.34-.75.75-.75h3a.75.75 0 0 0 0-1.5h-3A2.25 2.25 0 0 0 3 6.25v8.5A2.25 2.25 0 0 0 5.25 17h8.5A2.25 2.25 0 0 0 16 14.75v-3a.75.75 0 0 0-1.5 0v3c0 .41-.34.75-.75.75h-8.5a.75.75 0 0 1-.75-.75v-8.5Z" />
            </svg>
          </a>
        ) : null}
      </header>

      <div className="connect-messages-wrap">
        <div className="connect-messages" ref={scroller} onScroll={onScroll} role="log" aria-live="polite" aria-relevant="additions">
          <div className="connect-messages-inner">
            {hasEarlier ? (
              limit < MAX_WINDOW ? (
                <button type="button" className="connect-earlier" onClick={loadEarlier} disabled={messages.isPlaceholderData}>
                  {messages.isPlaceholderData ? "Loading…" : "Load earlier messages"}
                </button>
              ) : (
                <p className="connect-earlier-note">Showing the latest {ordered.length} of {total} messages. Open the lead in the CRM for the full history.</p>
              )
            ) : null}

            {messages.isLoading ? <MessagesSkeleton /> : null}
            {messages.isError && ordered.length === 0 ? (
              <p className="connect-alert" role="alert">
                {requestError(messages.error)}
              </p>
            ) : null}
            {!messages.isLoading && !messages.isError && ordered.length === 0 ? (
              <p className="connect-earlier-note">No messages in this conversation yet.</p>
            ) : null}

            <MessageRows messages={ordered} />

            {send.isPending && typeof send.variables === "string" ? (
              <div className="connect-row is-out is-pending">
                <div className="connect-bubble">
                  <p>{send.variables}</p>
                  <span className="connect-bubble-meta">Sending…</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {unseen > 0 ? (
          <button type="button" className="connect-jump" onClick={() => scrollToBottom("smooth")}>
            {unseen === 1 ? "1 new message" : `${unseen} new messages`} ↓
          </button>
        ) : null}
      </div>

      {props.isAdmin ? (
        <Composer
          key={thread.id}
          channelLabel={channel.label}
          maxLength={channel.textMaxLength}
          replyWindow={channel.replyWindow}
          sending={send.isPending}
          error={send.isError ? requestError(send.error) : null}
          onDismissError={() => send.reset()}
          onSend={(text, onFailed) => send.mutate(text, { onError: onFailed })}
        />
      ) : (
        <p className="connect-readonly">Read only. Only admins can reply on {channel.label}.</p>
      )}
    </section>
  );
}

function MessageRows(props: { messages: MessageRecord[] }) {
  const rows: ReactNode[] = [];
  let previous: MessageRecord | null = null;
  for (const message of props.messages) {
    const day = dayKey(message.createdAt);
    const newDay = !previous || dayKey(previous.createdAt) !== day;
    if (newDay) {
      rows.push(
        <div key={`day-${day}-${message.id}`} className="connect-day" role="separator">
          <span>{dayLabel(message.createdAt)}</span>
        </div>
      );
    }
    if (message.type === "event") {
      rows.push(
        <p key={message.id} className="connect-event" data-message-id={message.id}>
          {message.content?.trim() || nonTextLabel("event")} · {bubbleTime(message.createdAt)}
        </p>
      );
    } else {
      const outbound = message.direction === "outbound";
      const continued =
        !newDay &&
        previous !== null &&
        previous.type !== "event" &&
        previous.direction === message.direction &&
        Math.abs(new Date(message.createdAt ?? 0).getTime() - new Date(previous.createdAt ?? 0).getTime()) < 5 * 60_000;
      rows.push(
        <div key={message.id} data-message-id={message.id} className={`connect-row${outbound ? " is-out" : ""}${continued ? " is-cont" : ""}`}>
          <div className="connect-bubble" title={fullTime(message.createdAt)}>
            {message.type === "text" ? (
              <p>{message.content}</p>
            ) : (
              <p className="connect-attachment">
                {nonTextLabel(message.type)}
                {message.content?.trim() ? ` · ${message.content.trim()}` : ""}
                <span> (view in the CRM)</span>
              </p>
            )}
            <span className="connect-bubble-meta">{bubbleTime(message.createdAt)}</span>
          </div>
        </div>
      );
    }
    previous = message;
  }
  return <>{rows}</>;
}

function MessagesSkeleton() {
  return (
    <div aria-hidden="true">
      {[62, 40, 75, 30, 55].map((width, i) => (
        <div key={i} className={`connect-row${i % 2 ? " is-out" : ""}`}>
          <span className="connect-skel connect-skel-bubble" style={{ width: `${width}%` }} />
        </div>
      ))}
    </div>
  );
}

function Composer(props: {
  channelLabel: string;
  maxLength: number;
  replyWindow: string;
  sending: boolean;
  error: string | null;
  onDismissError: () => void;
  onSend: (text: string, onFailed: () => void) => void;
}) {
  const [draft, setDraft] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const ime = useImeSafeInput<HTMLTextAreaElement>(draft, (event) => setDraft(event.target.value));
  const composing = useRef(false);
  /** A refused message waiting for the IME to finish before it goes back in the box. */
  const refused = useRef<string | null>(null);
  const touch = useMemo(() => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches, []);
  const text = draft.trim();
  const canSend = text.length > 0 && !props.sending;

  // Grow with the text up to the CSS max-height, then scroll inside.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [ime.value]);

  useEffect(() => {
    if (!touch) area.current?.focus();
  }, [touch]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!canSend) return;
    // The text moves to the "Sending…" bubble. It only comes back if the send fails.
    setDraft("");
    area.current?.focus();
    props.onSend(text, () => {
      if (composing.current) refused.current = text;
      else putBack(text);
    });
  }

  /** Return a refused message to the box, above anything typed since. */
  function putBack(message: string) {
    setDraft((current) => (current.trim() ? `${message}\n${current}` : message));
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends on desktop. Never while an IME (Vietnamese Telex/VNI) is composing,
    // and never on touch keyboards, where Enter is the only way to add a line.
    if (event.key !== "Enter" || event.shiftKey || touch) return;
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    submit();
  }

  return (
    <form className="connect-composer" onSubmit={submit}>
      {props.error ? (
        <div className="connect-alert connect-composer-alert" role="alert">
          <span>{props.error}</span>
          <button type="button" onClick={props.onDismissError} aria-label="Dismiss error">
            ×
          </button>
        </div>
      ) : null}
      <div className="connect-composer-box">
        <textarea
          ref={area}
          rows={1}
          maxLength={props.maxLength}
          value={ime.value}
          onChange={ime.onChange}
          onCompositionStart={() => {
            composing.current = true;
            ime.onCompositionStart();
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            ime.onCompositionEnd(event);
            if (refused.current !== null) putBack(refused.current);
            refused.current = null;
          }}
          onKeyDown={onKeyDown}
          placeholder={`Reply on ${props.channelLabel}…`}
          aria-label={`Reply on ${props.channelLabel}`}
        />
        <button type="submit" className="connect-send" disabled={!canSend} aria-label="Send">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3.1 2.3a.75.75 0 0 0-1.02.9l1.95 6.05H11a.75.75 0 0 1 0 1.5H4.03l-1.95 6.05a.75.75 0 0 0 1.02.9l15-7a.75.75 0 0 0 0-1.36l-15-7Z" />
          </svg>
        </button>
      </div>
      <div className="connect-composer-hint">
        <span>{touch ? props.replyWindow : `Enter to send · Shift+Enter for a new line · ${props.replyWindow}`}</span>
        {draft.length >= props.maxLength - COUNTER_LAST ? (
          <span className={draft.length >= props.maxLength ? "is-limit" : undefined}>
            {draft.length}/{props.maxLength}
          </span>
        ) : null}
      </div>
    </form>
  );
}
