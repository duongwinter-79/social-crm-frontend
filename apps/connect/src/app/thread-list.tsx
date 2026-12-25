import type { ThreadSummary } from "@social-crm/api/common";
import { Avatar } from "./avatar";
import { listTime, messagePreview, requestError, threadTitle } from "./format";

export function ThreadList(props: {
  channelLabel: string;
  reconnecting: boolean;
  rows: ThreadSummary[];
  total: number;
  loading: boolean;
  error: unknown;
  search: string;
  onSearch: (value: string) => void;
  unreadOnly: boolean;
  onUnreadOnly: (value: boolean) => void;
  /** Unread conversations on this channel, whatever is typed in the search box. */
  unreadTotal: number;
  selectedId: string | null;
  onSelect: (thread: ThreadSummary) => void;
  canLoadMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const { rows, search } = props;
  return (
    <section className="connect-list" aria-label="Conversations">
      <header className="connect-list-head">
        <div className="connect-list-title">
          <h2>Conversations</h2>
          {props.total ? <span className="connect-count">{props.total}</span> : null}
          <span className="connect-reconnecting" role="status">
            {props.reconnecting ? "Reconnecting…" : ""}
          </span>
        </div>
        <div className="connect-search">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M8.5 3a5.5 5.5 0 1 0 3.4 9.83l3.64 3.63a.75.75 0 1 0 1.06-1.06l-3.63-3.64A5.5 5.5 0 0 0 8.5 3Zm-4 5.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(event) => props.onSearch(event.target.value)}
            placeholder="Search name or phone"
            aria-label="Search conversations by name or phone"
          />
          {search ? (
            <button type="button" className="connect-search-clear" onClick={() => props.onSearch("")} aria-label="Clear search">
              ×
            </button>
          ) : null}
        </div>
        <div className="connect-filter" role="group" aria-label="Show">
          <button type="button" aria-pressed={!props.unreadOnly} onClick={() => props.onUnreadOnly(false)}>
            All
          </button>
          <button type="button" aria-pressed={props.unreadOnly} onClick={() => props.onUnreadOnly(true)}>
            Unread{props.unreadTotal ? ` (${props.unreadTotal})` : ""}
          </button>
        </div>
      </header>

      <div className="connect-list-scroll">
        {props.loading && rows.length === 0 ? <ListSkeleton /> : null}
        {props.error ? (
          <p className="connect-alert connect-list-alert" role="alert">
            {requestError(props.error)}
          </p>
        ) : null}

        <ul className="connect-thread-rows">
          {rows.map((thread) => {
            const title = threadTitle(thread);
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
                      <time dateTime={thread.lastMessageAt ?? undefined}>{listTime(thread.lastMessageAt)}</time>
                    </span>
                    <span className="connect-preview-line">
                      <span className="connect-preview">{messagePreview(thread.lastMessage)}</span>
                      {thread.unsentCount ? <span className="connect-unsent-tag">Reply not sent</span> : null}
                      {unread ? (
                        <span className="connect-unread">
                          {unread > 99 ? "99+" : unread}
                          <span className="connect-sr-only"> unread</span>
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {!props.loading && !props.error && rows.length === 0 ? (
          <div className="connect-list-empty">
            <strong>{search.trim() ? "No matches" : props.unreadOnly ? "You're all caught up" : `No ${props.channelLabel} conversations yet`}</strong>
            <span>
              {search.trim()
                ? `${props.unreadOnly ? "No unread conversation" : "Nothing"} matches “${search.trim()}”. Try a name or the last digits of a phone number.`
                : props.unreadOnly
                  ? `You have read every ${props.channelLabel} conversation.`
                : `New ${props.channelLabel} messages appear here as soon as the CRM receives them.`}
            </span>
          </div>
        ) : null}

        {props.canLoadMore ? (
          <div className="connect-list-more">
            <button type="button" onClick={props.onLoadMore} disabled={props.loadingMore}>
              {props.loadingMore ? "Loading…" : `Show more (${rows.length} of ${props.total})`}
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
