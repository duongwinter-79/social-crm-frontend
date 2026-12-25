import { FormEvent, KeyboardEvent, ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { MessageRecord, ThreadSummary } from "@social-crm/api/common";
import { connectApi, type OutboxItem } from "@social-crm/api/connect";
import { Attachment } from "./attachment";
import { Avatar } from "./avatar";
import { useImeSafeInput } from "@social-crm/ui";
import { channelOf, type ChannelInfo } from "./channels";
import {
  bubbleTime,
  dayKey,
  dayLabel,
  fullTime,
  messageTime,
  nonTextLabel,
  requestError,
  threadSubtitle,
  threadTitle
} from "./format";
import { ComparisonPanel } from "./comparison-panel";
import { FileHelp } from "./file-help";
import { addToDraft } from "./quick-replies";
import { QuickRepliesPanel } from "./quick-replies-panel";
import { useOutbox } from "./outbox";
import { useMarkRead } from "./read-state";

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

  const outbox = useOutbox({ threadId: thread.id, channel: channel.id, live: props.live, messages: ordered });

  useMarkRead({ threadId: thread.id, channel: channel.id, messages: ordered, atNewest: () => nearBottom.current, unseen });

  function scrollToBottom() {
    const el = scroller.current;
    if (!el) return;
    // At once: a smooth scroll can stop short when the list changes or the tab is hidden.
    el.scrollTop = el.scrollHeight;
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

  // A reply just sent, or one that grew a notice, stays in view.
  useLayoutEffect(() => {
    if (outbox.items.length > 0 && (outbox.sending || nearBottom.current)) scrollToBottom();
  }, [outbox.items, outbox.sending]);

  // The warning bar or a phone keyboard can shrink the view, and a photo grows
  // when it loads. Keep the newest message in sight.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (nearBottom.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    return () => observer.disconnect();
  }, []);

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
          Back
        </button>
        <Avatar key={thread.id} thread={thread} />
        <div className="connect-convo-title">
          <h2>{title}</h2>
          <p>{threadSubtitle(thread)}</p>
        </div>
        {leadId ? <ComparisonPanel key={thread.id} threadId={thread.id} leadUrl={`${CRM_APP_URL}/leads/${leadId}`} crmUrl={CRM_APP_URL} /> : null}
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
      {thread.lead?.archivedDuplicateOfId ? (
        <p className="connect-duplicate-note">
          This lead is archived as a duplicate.{" "}
          <a href={`${CRM_APP_URL}/leads/${thread.lead.archivedDuplicateOfId}`} target="_blank" rel="noopener noreferrer">Open the main lead in CRM</a>
        </p>
      ) : null}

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

            <MessageRows messages={ordered} channelLabel={channel.label} />

            {outbox.items.map((item) => (
              <OutgoingRow
                key={item.clientId}
                item={item}
                channel={channel}
                canAct={props.isAdmin}
                canRetry={!outbox.sending}
                onRetry={() => void outbox.retry(item)}
                onRemove={() => outbox.remove(item)}
              />
            ))}
          </div>
        </div>

        {unseen > 0 ? (
          <button type="button" className="connect-jump" onClick={scrollToBottom}>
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
          sending={outbox.sending}
          onSend={outbox.send}
        />
      ) : (
        <div className="connect-readonly">
          Read only. Only admins can reply on {channel.label}. <FileHelp channelLabel={channel.label} />
        </div>
      )}
    </section>
  );
}

/** A reply that is not a message yet: on its way, refused, or without a clear answer. */
function OutgoingRow(props: {
  item: OutboxItem;
  channel: ChannelInfo;
  canAct: boolean;
  canRetry: boolean;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const { item } = props;
  const failed = item.status === "failed";
  const unconfirmed = item.status === "unconfirmed";
  const { label, windowClosed } = props.channel;
  const error = item.error ?? "";
  return (
    <div className={`connect-row is-out ${failed || unconfirmed ? "is-unsent" : "is-pending"}`}>
      <div className="connect-outgoing">
        <div className="connect-bubble" title={fullTime(item.attemptedAt)}>
          <p>{item.text}</p>
          <span className="connect-bubble-meta">{failed || unconfirmed ? bubbleTime(item.attemptedAt) : "Sending…"}</span>
        </div>
        {failed || unconfirmed ? (
          <div className={`connect-unsent-note${unconfirmed ? " is-unconfirmed" : ""}`}>
            <p role="alert">
              <strong>{failed ? "Not sent" : "Not sure this was delivered"}</strong>
              {failed
                ? windowClosed.pattern.test(error) ? windowClosed.reason : error
                : `Check the chat on ${label} before you send it again, so the customer doesn't get it twice.`}
            </p>
            {props.canAct ? (
              <span className="connect-unsent-actions">
                <button type="button" onClick={props.onRetry} disabled={!props.canRetry}>
                  {failed ? "Try again" : "Send again"}
                </button>
                <button type="button" onClick={props.onRemove}>
                  Remove
                </button>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function MessageRows(props: { messages: MessageRecord[]; channelLabel: string }) {
  const rows: ReactNode[] = [];
  let previous: MessageRecord | null = null;
  let previousDay = "";
  const last = props.messages[props.messages.length - 1];
  for (const message of props.messages) {
    const sentAt = message.sentAt ?? message.createdAt;
    const day = dayKey(sentAt);
    const newDay = day !== previousDay;
    if (newDay) {
      rows.push(
        <div key={`day-${day}-${message.id}`} className="connect-day" role="separator">
          <span>{dayLabel(sentAt)}</span>
        </div>
      );
    }
    if (message.type === "event") {
      rows.push(
        <p key={message.id} className="connect-event" data-message-id={message.id}>
          {message.content?.trim() || nonTextLabel("event")} · {bubbleTime(sentAt)}
        </p>
      );
    } else {
      const outbound = message.direction === "outbound";
      const continued =
        !newDay &&
        previous !== null &&
        previous.type !== "event" &&
        previous.direction === message.direction &&
        Math.abs(messageTime(message) - messageTime(previous)) < 5 * 60_000;
      rows.push(
        <div key={message.id} data-message-id={message.id} className={`connect-row${outbound ? " is-out" : ""}${continued ? " is-cont" : ""}`}>
          <div className="connect-bubble" title={fullTime(sentAt)}>
            {message.type === "text" ? (
              <p>{message.content}</p>
            ) : (
              <Attachment message={message} channelLabel={props.channelLabel} />
            )}
            <span className="connect-bubble-meta">
              {bubbleTime(sentAt)}
              {outbound && message === last ? " · Sent" : ""}
            </span>
          </div>
        </div>
      );
    }
    previous = message;
    previousDay = day;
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
  onSend: (text: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const quickId = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const ime = useImeSafeInput<HTMLTextAreaElement>(draft, (event) => setDraft(event.target.value));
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
    // The text moves to the conversation, which also shows it if the send fails.
    setDraft("");
    area.current?.focus();
    props.onSend(text);
  }

  /** Add to what is already typed, and leave sending to the person. */
  function insert(note: string) {
    setDraft((current) => (current.trim() ? `${current.trimEnd()}\n${note}` : note).slice(0, props.maxLength));
    area.current?.focus();
  }

  /** A ready-made reply goes in whole or not at all. */
  function insertReply(body: string) {
    const next = addToDraft(draft, body, props.maxLength);
    if (next === null) return false;
    setDraft(next);
    area.current?.focus();
    return true;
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
    <>
    <form className="connect-composer" onSubmit={submit}>
      <div className="connect-composer-box">
        <textarea
          ref={area}
          rows={1}
          maxLength={props.maxLength}
          value={ime.value}
          onChange={ime.onChange}
          onCompositionStart={ime.onCompositionStart}
          onCompositionEnd={ime.onCompositionEnd}
          onKeyDown={onKeyDown}
          placeholder={`Reply on ${props.channelLabel}…`}
          aria-label={`Reply on ${props.channelLabel}`}
        />
        <button type="submit" className="connect-send" disabled={!canSend}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3.1 2.3a.75.75 0 0 0-1.02.9l1.95 6.05H11a.75.75 0 0 1 0 1.5H4.03l-1.95 6.05a.75.75 0 0 0 1.02.9l15-7a.75.75 0 0 0 0-1.36l-15-7Z" />
          </svg>
          Send
        </button>
      </div>
      <div className="connect-composer-hint">
        <span>{touch ? props.replyWindow : `Enter to send · Shift+Enter for a new line · ${props.replyWindow}`}</span>
        <button type="button" className="connect-file-help" popoverTarget={quickId}>
          Quick replies
        </button>
        <FileHelp channelLabel={props.channelLabel} onInsert={insert} />
        {draft.length >= props.maxLength - COUNTER_LAST ? (
          <span className={draft.length >= props.maxLength ? "is-limit" : undefined}>
            {draft.length}/{props.maxLength}
          </span>
        ) : null}
      </div>
    </form>
    <QuickRepliesPanel id={quickId} draft={draft} onInsert={insertReply} />
    </>
  );
}
