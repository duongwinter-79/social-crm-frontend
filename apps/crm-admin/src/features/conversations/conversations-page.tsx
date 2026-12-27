import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useSearchParams } from "react-router-dom";
import { SectionHeader } from "@social-crm/ui";
import { useSessionStore, type ThreadSummary } from "@social-crm/api";
import { connectApi, type ChannelProblem, type ConnectChannel } from "@social-crm/api/connect";
import { applySearchParamUpdates, readStringOption, type SearchParamValue } from "@/app/search-params";
import { useI18n } from "@/i18n";
import { UiText } from "@/ui-text/ui-text";
import { CHANNELS } from "./channels";
import { Conversation } from "./conversation";
import { bubbleTime, dayKey, fullTime, requestError, type Copy } from "./format";
import { useLiveInbox } from "./live-inbox";
import { NotificationButton } from "./notification-button";
import { healthQuery, liveQuery, POLL_LIST_MS, POLL_LIVE_MS, type ChannelFilter } from "./queries";
import { ThreadList } from "./thread-list";
import "./conversations.css";

const THREAD_PAGE = 50;
const SEARCH_DEBOUNCE_MS = 300;
const CHANNEL_FILTERS = ["all", ...Object.values(CHANNELS).map(({ id }) => id)] as const;
const PARAM_DEFAULTS = { channel: "all" };

export function ConversationsPage() {
  const { copy } = useI18n();
  const isAdmin = useSessionStore((state) => Boolean(state.user?.roles?.includes("admin")));
  const { live, reconnecting, summary, notifications } = useLiveInbox();

  // The address holds the open conversation and the filters, so a link, the back
  // button and the way back from a lead all return to the same place.
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const channel = readStringOption(params, "channel", CHANNEL_FILTERS, "all") as ChannelFilter;
  const query = params.get("q") ?? "";
  const unreadOnly = params.get("unread") === "1";
  const notLinkedOnly = params.get("linked") === "0";
  const threadId = params.get("threadId") ?? "";
  const update = (changes: Record<string, SearchParamValue>, replace = false) =>
    setParams((current) => applySearchParamUpdates(current, changes, PARAM_DEFAULTS), { replace, state: location.state });
  const latestUpdate = useRef(update);
  latestUpdate.current = update;

  const [search, setSearch] = useState(query);
  const applied = useRef(query);
  useEffect(() => {
    if (query === applied.current) return;
    applied.current = query;
    setSearch(query);
  }, [query]);
  useEffect(() => {
    const next = search.trim();
    if (next === applied.current) return;
    const timer = setTimeout(() => {
      applied.current = next;
      latestUpdate.current({ q: next }, true);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const [threadLimit, setThreadLimit] = useState(THREAD_PAGE);
  useEffect(() => setThreadLimit(THREAD_PAGE), [query, channel, unreadOnly, notLinkedOnly]);

  const threads = useQuery({
    ...liveQuery,
    queryKey: ["connect-threads", channel, query, threadLimit, unreadOnly, notLinkedOnly],
    refetchInterval: live ? POLL_LIVE_MS : POLL_LIST_MS,
    // Keep rows on screen while searching or loading more, but never show one
    // channel's conversations as another's, or read ones as unread.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === channel && previousQuery.queryKey[4] === unreadOnly && previousQuery.queryKey[5] === notLinkedOnly ? previous : undefined,
    queryFn: () =>
      connectApi.listThreads({
        channel: channel === "all" ? undefined : channel,
        offset: 0,
        limit: threadLimit,
        search: query || undefined,
        unread: unreadOnly || undefined,
        linked: notLinkedOnly ? false : undefined
      })
  });
  const rows = threads.data?.data ?? [];
  const total = threads.data?.total ?? 0;

  // A linked conversation can be further down than the loaded rows, or outside the filters.
  const row = rows.find((thread) => thread.id === threadId);
  const linked = useQuery({
    ...liveQuery,
    queryKey: ["connect-thread", threadId],
    queryFn: () => connectApi.getThread(threadId),
    enabled: Boolean(threadId) && !row && !threads.isLoading,
    refetchInterval: POLL_LIVE_MS
  });
  // Stays open while it moves out of the list and is fetched on its own.
  const lastOpen = useRef<ThreadSummary | null>(null);
  const fresh = row ?? linked.data;
  if (fresh) lastOpen.current = fresh;
  const open = fresh ?? (lastOpen.current?.id === threadId ? lastOpen.current : null);

  const problems = useQuery(healthQuery);
  const unreadOf = (id: ConnectChannel) => summary.find((item) => item.channel === id)?.unread ?? 0;
  const shown = summary.filter((item) => channel === "all" || item.channel === channel);
  const unreadTotal = shown.reduce((sum, item) => sum + item.unread, 0);

  const close = () => update({ threadId: null });

  return (
    <div className={`connect-app${threadId ? " is-reading" : ""}`}>
      <div className="connect-page-head">
        <SectionHeader
          title={<UiText id="conversations.inbox.title" />}
          action={<NotificationButton state={notifications.state} onToggle={() => void notifications.toggle()} />}
        />
      </div>

      {problems.data?.length ? (
        <div className="connect-problems" role="alert">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 2.5a1.5 1.5 0 0 1 1.3.75l6.5 11.25A1.5 1.5 0 0 1 16.5 16.75h-13A1.5 1.5 0 0 1 2.2 14.5L8.7 3.25A1.5 1.5 0 0 1 10 2.5Zm0 4.25a.75.75 0 0 0-.75.75v3.25a.75.75 0 0 0 1.5 0V7.5a.75.75 0 0 0-.75-.75Zm0 7.5a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Z" />
          </svg>
          <div>
            {/* One line per channel. The server lists the most serious problem first. */}
            {problems.data
              .filter((problem, index, all) => all.findIndex((other) => other.channel === problem.channel) === index)
              .map((problem) => (
                <p key={problem.channel}>
                  {problemText(problem, copy)}{" "}
                  {isAdmin
                    ? copy({ en: "Please tell your technical team.", vi: "Bạn hãy báo cho đội kỹ thuật." })
                    : copy({ en: "Please tell your admin.", vi: "Bạn hãy báo cho quản trị viên." })}
                </p>
              ))}
          </div>
        </div>
      ) : null}

      <div className="connect-main">
        <ThreadList
          channel={channel}
          onChannel={(value) => update({ channel: value })}
          unreadOf={unreadOf}
          reconnecting={reconnecting}
          rows={rows}
          total={total}
          loading={threads.isLoading}
          error={threads.isError ? threads.error : null}
          search={search}
          onSearch={setSearch}
          unreadOnly={unreadOnly}
          onUnreadOnly={(value) => update({ unread: value ? 1 : null })}
          unreadTotal={unreadTotal}
          notLinkedOnly={notLinkedOnly}
          onNotLinkedOnly={(value) => update({ linked: value ? 0 : null })}
          notLinkedTotal={shown.reduce((sum, item) => sum + (item.unlinked ?? 0), 0)}
          selectedId={threadId || null}
          onSelect={(thread) => thread.id !== threadId && update({ threadId: thread.id })}
          canLoadMore={rows.length < total}
          loadingMore={threads.isFetching && threads.isPlaceholderData}
          onLoadMore={() => setThreadLimit((value) => value + THREAD_PAGE)}
        />
        {open ? (
          <Conversation
            key={open.id}
            thread={open}
            isAdmin={isAdmin}
            live={live}
            onBack={close}
            onSwitch={(id) => update({ threadId: id })}
          />
        ) : (
          <section className="connect-convo is-empty" aria-busy={Boolean(threadId) && !linked.isError}>
            {threadId && !linked.isError ? null : (
              <div className="connect-placeholder">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4.5 5.25A2.25 2.25 0 0 1 6.75 3h10.5a2.25 2.25 0 0 1 2.25 2.25v8.5A2.25 2.25 0 0 1 17.25 16H9.6l-3.86 3.2A.75.75 0 0 1 4.5 18.62V5.25Z" />
                </svg>
                {threadId ? (
                  <>
                    <strong>{copy({ en: "This conversation could not be opened", vi: "Chưa mở được hội thoại này" })}</strong>
                    <span>{requestError(linked.error, copy)}</span>
                    <button type="button" className="connect-crm-link" onClick={close}>
                      {copy({ en: "Back to conversations", vi: "Về danh sách hội thoại" })}
                    </button>
                  </>
                ) : (
                  <>
                    <strong>
                      <UiText id="conversations.detail.empty.title" />
                    </strong>
                    <span>
                      <UiText id="conversations.detail.empty.desc" />
                    </span>
                  </>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function problemText({ channel, kind, since }: ChannelProblem, copy: Copy) {
  const { label } = CHANNELS[channel];
  const from = dayKey(since) === dayKey(new Date().toISOString()) ? bubbleTime(since) : fullTime(since);
  if (kind === "access_lost") {
    return copy({
      en: `This system is disconnected from ${label}, so replies can't be sent from here. Reply on ${label} itself for now.`,
      vi: `Hệ thống đang mất kết nối với ${label} nên không gửi được trả lời từ đây. Tạm thời bạn hãy trả lời trực tiếp trên ${label}.`
    });
  }
  if (kind === "not_processed") {
    return copy({
      en: `Some ${label} messages from ${from} are missing here. Check ${label} itself so you don't miss a customer.`,
      vi: `Một số tin nhắn ${label} từ ${from} chưa hiện ở đây. Bạn hãy kiểm tra trực tiếp trên ${label} để không bỏ sót khách.`
    });
  }
  return copy({
    en: `New ${label} messages have not arrived here since ${from}. Read and reply on ${label} itself for now.`,
    vi: `Hệ thống chưa nhận được tin nhắn mới từ ${label} kể từ ${from}. Tạm thời bạn hãy xem và trả lời trực tiếp trên ${label}.`
  });
}
