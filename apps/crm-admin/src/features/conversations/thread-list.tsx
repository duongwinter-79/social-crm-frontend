import { useEffect, useRef } from "react";
import { useImeSafeInput } from "@social-crm/ui";
import type { ThreadSummary } from "@social-crm/api";
import type { ConnectChannel } from "@social-crm/api/connect";
import { useI18n } from "@/i18n";
import { UiText } from "@/ui-text/ui-text";
import { Avatar } from "./avatar";
import { CHANNELS, channelOf } from "./channels";
import type { ChannelFilter } from "./queries";
import { listTime, messagePreview, NOT_LINKED, requestError, threadTitle } from "./format";

export function ThreadList(props: {
  channel: ChannelFilter;
  onChannel: (value: ChannelFilter) => void;
  /** Unread conversations on one channel. */
  unreadOf: (channel: ConnectChannel) => number;
  reconnecting: boolean;
  rows: ThreadSummary[];
  total: number;
  loading: boolean;
  error: unknown;
  search: string;
  onSearch: (value: string) => void;
  unreadOnly: boolean;
  onUnreadOnly: (value: boolean) => void;
  notLinkedOnly: boolean;
  onNotLinkedOnly: (value: boolean) => void;
  /** Conversations on the channels shown that nobody is linked to. */
  notLinkedTotal: number;
  /** Unread conversations on the channels shown, whatever is typed in the search box. */
  unreadTotal: number;
  selectedId: string | null;
  onSelect: (thread: ThreadSummary) => void;
  canLoadMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const { rows, search, channel, unreadOnly, notLinkedOnly } = props;
  const { copy } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const ime = useImeSafeInput<HTMLInputElement>(search, (event) => props.onSearch(event.target.value));

  // Another selection starts from its first row.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [channel, unreadOnly, notLinkedOnly]);

  return (
    <section className="connect-list" aria-label={copy({ en: "Conversation list", vi: "Danh sách hội thoại" })}>
      <header className="connect-list-head">
        <div className="connect-search">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M8.5 3a5.5 5.5 0 1 0 3.4 9.83l3.64 3.63a.75.75 0 1 0 1.06-1.06l-3.63-3.64A5.5 5.5 0 0 0 8.5 3Zm-4 5.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z" />
          </svg>
          <input
            type="search"
            value={ime.value}
            onChange={ime.onChange}
            onCompositionStart={ime.onCompositionStart}
            onCompositionEnd={ime.onCompositionEnd}
            placeholder={copy({ en: "Name, phone, code or message", vi: "Tên, SĐT, mã hoặc tin nhắn" })}
            aria-label={copy({
              en: "Search conversations by name, phone, candidate code or message",
              vi: "Tìm hội thoại theo tên, số điện thoại, mã ứng viên hoặc tin nhắn"
            })}
          />
          {search ? (
            <button type="button" className="connect-search-clear" onClick={() => props.onSearch("")} aria-label={copy({ en: "Clear search", vi: "Xóa nội dung tìm" })}>
              ×
            </button>
          ) : null}
        </div>
        <div className="connect-filter">
          <select
            value={channel}
            onChange={(event) => props.onChannel(event.target.value as ChannelFilter)}
            aria-label={copy({ en: "Channel", vi: "Kênh" })}
          >
            <option value="all">{copy({ en: "All channels", vi: "Tất cả kênh" })}</option>
            {Object.values(CHANNELS).map(({ id, name }) => (
              <option key={id} value={id}>
                {props.unreadOf(id) ? copy({ en: `${name} (${props.unreadOf(id)} unread)`, vi: `${name} (${props.unreadOf(id)} chưa đọc)` }) : name}
              </option>
            ))}
          </select>
          <button type="button" aria-pressed={unreadOnly} onClick={() => props.onUnreadOnly(!unreadOnly)}>
            {copy({ en: "Unread", vi: "Chưa đọc" })}
            {props.unreadTotal ? ` (${props.unreadTotal})` : ""}
          </button>
          <button type="button" aria-pressed={notLinkedOnly} onClick={() => props.onNotLinkedOnly(!notLinkedOnly)}>
            {copy({ en: "Not linked", vi: "Chưa liên kết" })}
            {props.notLinkedTotal ? ` (${props.notLinkedTotal})` : ""}
          </button>
        </div>
        <p className="connect-list-count" role="status">
          {copy({ en: props.total === 1 ? "1 conversation" : `${props.total} conversations`, vi: `${props.total} hội thoại` })}
          {props.reconnecting ? copy({ en: " · Reconnecting…", vi: " · Đang kết nối lại…" }) : ""}
        </p>
      </header>

      <div className="connect-list-scroll" ref={scroller}>
        {props.loading && rows.length === 0 ? <ListSkeleton /> : null}
        {props.error ? (
          <p className="connect-alert connect-list-alert" role="alert">
            {requestError(props.error, copy)}
          </p>
        ) : null}

        <ul className="connect-thread-rows">
          {rows.map((thread) => {
            const title = threadTitle(thread, copy);
            const channels = thread.leadThreads?.length ?? 1;
            const selected = thread.id === props.selectedId;
            const unread = thread.unreadCount ?? 0;
            return (
              <li key={thread.id}>
                <button
                  type="button"
                  className={`connect-thread-row${selected ? " is-selected" : ""}${unread ? " is-unread" : ""}`}
                  aria-current={selected ? "true" : undefined}
                  onClick={() => props.onSelect(thread)}
                >
                  <Avatar thread={thread} />
                  <span className="connect-thread-copy">
                    <span className="connect-thread-top">
                      <strong>{title}</strong>
                      <time dateTime={thread.lastMessageAt ?? undefined}>{listTime(thread.lastMessageAt, copy)}</time>
                    </span>
                    <span className="connect-preview-line">
                      <span className="connect-preview">{messagePreview(thread.lastMessage, copy)}</span>
                      {thread.unsentCount ? <span className="connect-unsent-tag">{copy({ en: "Reply not sent", vi: "Chưa gửi được" })}</span> : null}
                      {unread ? (
                        <span className="connect-unread">
                          {unread > 99 ? "99+" : unread}
                          <span className="connect-sr-only">{copy({ en: " unread", vi: " tin chưa đọc" })}</span>
                        </span>
                      ) : null}
                    </span>
                    <span className="connect-thread-channel">
                      {channelOf(thread).name}
                      {channels > 1 ? copy({ en: ` · ${channels} conversations`, vi: ` · ${channels} hội thoại` }) : ""}
                      {thread.lead_id ? null : <span className="connect-not-linked">{copy(NOT_LINKED)}</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {!props.loading && !props.error && rows.length === 0 ? (
          <div className="connect-list-empty">
            {search.trim() ? (
              <>
                <strong>{copy({ en: "No matches", vi: "Không tìm thấy" })}</strong>
                <span>
                  {unreadOnly
                    ? copy({ en: `No unread conversation matches “${search.trim()}”.`, vi: `Không có hội thoại chưa đọc nào khớp với “${search.trim()}”.` })
                    : copy({
                        en: `Nothing matches “${search.trim()}”. Try a name, the last digits of a phone number, or a word from a message.`,
                        vi: `Không có hội thoại nào khớp với “${search.trim()}”. Bạn thử tìm theo tên, vài số cuối điện thoại hoặc một từ trong tin nhắn.`
                      })}
                </span>
              </>
            ) : notLinkedOnly ? (
              <>
                <strong>{copy({ en: "Nothing waits here", vi: "Không còn hội thoại nào cần gắn" })}</strong>
                <span>{copy({ en: "Every conversation here belongs to a record.", vi: "Mọi hội thoại ở đây đều đã được gắn với hồ sơ." })}</span>
              </>
            ) : unreadOnly ? (
              <>
                <strong>{copy({ en: "You're all caught up", vi: "Bạn đã đọc hết" })}</strong>
                <span>{copy({ en: "There are no unread conversations here.", vi: "Không còn hội thoại nào chưa đọc." })}</span>
              </>
            ) : (
              <>
                <strong>
                  <UiText id="conversations.threads.empty.title" />
                </strong>
                <span>
                  <UiText id="conversations.threads.empty.desc" />
                </span>
              </>
            )}
          </div>
        ) : null}

        {props.canLoadMore ? (
          <div className="connect-list-more">
            <button type="button" onClick={props.onLoadMore} disabled={props.loadingMore}>
              {props.loadingMore
                ? copy({ en: "Loading…", vi: "Đang tải…" })
                : copy({ en: `Show more (${rows.length} of ${props.total})`, vi: `Xem thêm (${rows.length}/${props.total})` })}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function ListSkeleton() {
  return (
    <ul className="connect-thread-rows" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <li key={i} className="connect-thread-row is-skeleton">
          <span className="connect-avatar" />
          <span className="connect-thread-copy">
            <span className="connect-skel connect-skel-title" />
            <span className="connect-skel connect-skel-line" />
          </span>
        </li>
      ))}
    </ul>
  );
}
