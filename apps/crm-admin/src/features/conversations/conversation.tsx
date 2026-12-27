import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { usePermissions, type ThreadSummary } from "@social-crm/api";
import { connectApi } from "@social-crm/api/connect";
import { createReturnState, type NavigationReturnState } from "@/app/navigation-state";
import { useI18n } from "@/i18n";
import { Avatar } from "./avatar";
import { channelOf } from "./channels";
import { ComparisonPanel } from "./comparison-panel";
import { Composer } from "./composer";
import { FileHelp } from "./file-help";
import { NOT_LINKED, requestError, threadLabel, threadSubtitle, threadTitle } from "./format";
import { LinkDialog } from "./link-dialog";
import { MessageRows, MessagesSkeleton, OutgoingRow } from "./message-rows";
import { useOutbox } from "./outbox";
import { liveQuery, POLL_CONVERSATION_MS, POLL_LIVE_MS } from "./queries";
import { useMarkRead } from "./read-state";
import { TechnicalDetails } from "./technical-details";

const PAGE_SIZE = 50;
/** Polling re-reads the whole window, so keep it bounded. */
const MAX_WINDOW = 300;
const NEAR_BOTTOM_PX = 96;

export function Conversation(props: {
  thread: ThreadSummary;
  isAdmin: boolean;
  live: boolean;
  onBack: () => void;
  /** Show this person's conversation on another channel. */
  onSwitch: (threadId: string) => void;
}) {
  const { thread } = props;
  const { copy } = useI18n();
  const location = useLocation();
  const channel = channelOf(thread);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [unseen, setUnseen] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const lastRenderedId = useRef<string | null>(null);
  /** The oldest message on screen before "Load earlier", and its distance from the top of the view. */
  const earlierAnchor = useRef<{ id: string; offset: number } | null>(null);

  const messages = useQuery({
    ...liveQuery,
    queryKey: ["connect-messages", thread.id, limit],
    refetchInterval: props.live ? POLL_LIVE_MS : POLL_CONVERSATION_MS,
    placeholderData: keepPreviousData,
    queryFn: () => connectApi.listThreadMessages(thread.id, { offset: 0, limit })
  });

  const ordered = useMemo(() => [...(messages.data?.data ?? [])].reverse(), [messages.data]);
  const total = messages.data?.total ?? 0;
  const hasEarlier = total > ordered.length;

  const outbox = useOutbox({ threadId: thread.id, channel: channel.id, live: props.live, messages: ordered, copy });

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

  const title = threadTitle(thread, copy);
  const leadId = thread.lead?.id;
  const others = thread.leadThreads ?? [];
  const [linking, setLinking] = useState(false);
  const { canEditLeads } = usePermissions();
  const toLead = createReturnState(location, copy({ en: "Conversations", vi: "Hội thoại" }));
  // Opened from this very lead: go back to where they were on it.
  const cameFrom = location.state as NavigationReturnState | null;
  const fromLead = leadId && cameFrom?.from?.startsWith(`/leads/${leadId}`) ? cameFrom : null;

  return (
    <section className="connect-convo" aria-label={copy({ en: `Conversation with ${title}`, vi: `Hội thoại với ${title}` })}>
      <header className="connect-convo-head">
        <button type="button" className="connect-back" onClick={props.onBack} aria-label={copy({ en: "Back to conversations", vi: "Về danh sách hội thoại" })}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12.8 4.2a.75.75 0 0 1 0 1.06L8.06 10l4.74 4.74a.75.75 0 1 1-1.06 1.06l-5.27-5.27a.75.75 0 0 1 0-1.06l5.27-5.27a.75.75 0 0 1 1.06 0Z" />
          </svg>
          <span>{copy({ en: "Back", vi: "Quay lại" })}</span>
        </button>
        <Avatar thread={thread} />
        <div className="connect-convo-title">
          <h2>{title}</h2>
          <p>{threadSubtitle(thread, copy)}</p>
        </div>
        {leadId ? <ComparisonPanel threadId={thread.id} leadId={leadId} returnState={toLead} /> : null}
        {leadId ? (
          <Link
            className="connect-crm-link"
            to={fromLead?.from ?? `/leads/${leadId}`}
            state={fromLead ? fromLead.fromState : toLead}
          >
            <span className="connect-crm-link-long">
              {fromLead ? copy({ en: "Back to lead", vi: "Về hồ sơ" }) : copy({ en: "Open lead", vi: "Mở hồ sơ" })}
            </span>
            <span className="connect-crm-link-short">{copy({ en: "Lead", vi: "Hồ sơ" })}</span>
          </Link>
        ) : null}
        {props.isAdmin ? <TechnicalDetails thread={thread} messages={ordered} /> : null}
      </header>
      {others.length > 1 ? (
        <div className="connect-switch" role="group" aria-label={copy({ en: "This person's conversations", vi: "Các hội thoại của người này" })}>
          {others.map((other) => (
            <button key={other.id} type="button" aria-pressed={other.id === thread.id} onClick={() => other.id !== thread.id && props.onSwitch(other.id)}>
              {threadLabel(other, others)}
            </button>
          ))}
        </div>
      ) : null}
      {thread.lead?.archivedDuplicateOfId ? (
        <p className="connect-duplicate-note">
          {copy({ en: "This lead is archived as a duplicate.", vi: "Hồ sơ này đã được lưu trữ vì trùng." })}{" "}
          <Link to={`/leads/${thread.lead.archivedDuplicateOfId}`} state={toLead}>
            {copy({ en: "Open the main lead", vi: "Mở hồ sơ chính" })}
          </Link>
        </p>
      ) : null}

      <div className="connect-messages-wrap">
        <div className="connect-messages" ref={scroller} onScroll={onScroll} role="log" aria-live="polite" aria-relevant="additions">
          <div className="connect-messages-inner">
            {hasEarlier ? (
              limit < MAX_WINDOW ? (
                <button type="button" className="connect-earlier" onClick={loadEarlier} disabled={messages.isPlaceholderData}>
                  {messages.isPlaceholderData ? copy({ en: "Loading…", vi: "Đang tải…" }) : copy({ en: "Load earlier messages", vi: "Xem tin nhắn cũ hơn" })}
                </button>
              ) : (
                <p className="connect-earlier-note">
                  {copy({
                    en: `Showing the latest ${ordered.length} of ${total} messages.`,
                    vi: `Đang hiển thị ${ordered.length} tin nhắn gần nhất trong tổng số ${total} tin nhắn.`
                  })}
                </p>
              )
            ) : null}

            {messages.isLoading ? <MessagesSkeleton /> : null}
            {messages.isError && ordered.length === 0 ? (
              <p className="connect-alert" role="alert">
                {requestError(messages.error, copy)}
              </p>
            ) : null}
            {!messages.isLoading && !messages.isError && ordered.length === 0 ? (
              <p className="connect-earlier-note">{copy({ en: "No messages in this conversation yet.", vi: "Cuộc trò chuyện này chưa có tin nhắn." })}</p>
            ) : null}

            <MessageRows messages={ordered} channelLabel={channel.label} copy={copy} />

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
            {copy({ en: unseen === 1 ? "1 new message" : `${unseen} new messages`, vi: `${unseen} tin nhắn mới` })} ↓
          </button>
        ) : null}
      </div>

      {thread.lead_id ? null : (
        <div className="connect-link-bar">
          <span>
            <strong>{copy(NOT_LINKED)}.</strong>{" "}
            {canEditLeads
              ? copy({ en: "Link this conversation to the right person before you go on.", vi: "Bạn hãy gắn hội thoại này với đúng người trước khi xử lý tiếp." })
              : copy({ en: "A recruiter or an admin will link it to the right person.", vi: "Nhân viên tuyển dụng hoặc quản trị viên sẽ gắn hội thoại này với đúng người." })}
          </span>
          {canEditLeads ? (
            <button type="button" className="connect-crm-link" onClick={() => setLinking(true)}>
              {copy({ en: "Link to a record", vi: "Gắn hồ sơ" })}
            </button>
          ) : null}
        </div>
      )}
      {linking ? <LinkDialog thread={thread} onClose={() => setLinking(false)} /> : null}

      {props.isAdmin ? (
        <Composer
          threadId={thread.id}
          channelLabel={channel.label}
          maxLength={channel.textMaxLength}
          replyWindow={copy(channel.replyWindow)}
          sending={outbox.sending}
          onSend={outbox.send}
        />
      ) : (
        <div className="connect-readonly">
          {copy({
            en: `Read only. Only admins can reply on ${channel.label}.`,
            vi: `Bạn chỉ có thể xem. Chỉ quản trị viên được trả lời trên ${channel.label}.`
          })}{" "}
          <FileHelp channelLabel={channel.label} />
        </div>
      )}
    </section>
  );
}
