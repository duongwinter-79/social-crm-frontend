import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStore, type ThreadListResponse, type ThreadSummary } from "@social-crm/api/common";
import { connectApi, type ChannelProblem, type ConnectChannel } from "@social-crm/api/connect";
import { CHANNELS } from "./channels";
import { Conversation } from "./conversation";
import { bubbleTime, dayKey, fullTime, initials, threadTitle } from "./format";
import { useLiveUpdates } from "./live";
import { LoginScreen } from "./login-screen";
import { NotificationButton } from "./notification-button";
import { notifyMessage, useNotifications } from "./notifications";
import { ThreadList } from "./thread-list";
import "../styles/connect.css";

const THREAD_PAGE = 50;
const SEARCH_DEBOUNCE_MS = 300;
/** The live connection delivers changes. Polling is the fallback, and a slow safety net while live. */
const POLL_MS = 8_000;
const POLL_LIVE_MS = 60_000;
const HEALTH_POLL_MS = 60_000;

const LOGOUT_NOTICES: Record<string, string> = {
  idle: "You were signed out after a period of inactivity.",
  expired: "Your session expired. Sign in again to continue.",
  remote: "You were signed out in another tab."
};

const sessionBoot = connectApi.bootstrapSession();

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function ConnectPage() {
  const user = useSessionStore((state) => state.user);
  const accessToken = useSessionStore((state) => state.accessToken);
  const logoutReason = useSessionStore((state) => state.logoutReason);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let active = true;
    sessionBoot.finally(() => {
      if (active) setBooting(false);
    });
    return () => {
      active = false;
    };
  }, []);

  if (booting) {
    return (
      <main className="connect-boot" aria-busy="true">
        <img src="/sao-mai-logo.png" alt="" />
        <span>Loading…</span>
      </main>
    );
  }

  if (!accessToken || !user) {
    return <LoginScreen notice={logoutReason ? LOGOUT_NOTICES[logoutReason] ?? null : null} />;
  }

  return <ConnectShell username={user.username} isAdmin={Boolean(user.roles?.includes("admin"))} />;
}

function ConnectShell(props: { username: string; isAdmin: boolean }) {
  const [channel, setChannel] = useState<ConnectChannel>("zalo");
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim(), SEARCH_DEBOUNCE_MS);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [threadLimit, setThreadLimit] = useState(THREAD_PAGE);
  // Kept separately from the list so a search that no longer matches the open
  // conversation does not close it.
  const [selected, setSelected] = useState<ThreadSummary | null>(null);

  // A conversation to open as soon as its list has loaded, from a notification.
  const [opening, setOpening] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const notifications = useNotifications();
  const { live, reconnecting } = useLiveUpdates((event) => {
    const thread = queryClient
      .getQueriesData<ThreadListResponse>({ queryKey: ["connect-threads", event.channel] })
      .flatMap(([, page]) => page?.data ?? [])
      .find((row) => row.id === event.threadId);
    notifyMessage(event, thread, () => {
      setChannel(event.channel);
      setSearch("");
      setUnreadOnly(false);
      setOpening(event.threadId);
    });
  });

  useEffect(() => setThreadLimit(THREAD_PAGE), [query, channel, unreadOnly]);

  const threads = useQuery({
    queryKey: ["connect-threads", channel, query, threadLimit, unreadOnly],
    refetchInterval: live ? POLL_LIVE_MS : POLL_MS,
    // Keep rows on screen while searching or loading more, but never show one
    // channel's conversations under another channel's tab, or read ones as unread.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === channel && previousQuery.queryKey[4] === unreadOnly ? previous : undefined,
    queryFn: () =>
      connectApi.listThreads({
        channel,
        offset: 0,
        limit: threadLimit,
        search: query || undefined,
        unread: unreadOnly || undefined
      })
  });

  // Every channel from the moment someone signs in, not only the open one.
  const summary = useQuery({
    queryKey: ["connect-summary"],
    queryFn: () => connectApi.getSummary(),
    refetchInterval: live ? POLL_LIVE_MS : POLL_MS
  });
  const unreadOf = (id: ConnectChannel) => summary.data?.find((row) => row.channel === id)?.unread ?? 0;
  const unreadTotal = summary.data?.reduce((sum, row) => sum + row.unread, 0) ?? 0;

  // Load the other channels too. Live messages keep them current, and opening one is instant.
  useEffect(() => {
    for (const { id } of Object.values(CHANNELS)) {
      void queryClient.prefetchQuery({
        queryKey: ["connect-threads", id, "", THREAD_PAGE, false],
        queryFn: () => connectApi.listThreads({ channel: id, offset: 0, limit: THREAD_PAGE }),
        gcTime: Infinity
      });
    }
  }, [queryClient]);

  const problems = useQuery({
    queryKey: ["connect-health"],
    queryFn: () => connectApi.listProblems(),
    refetchInterval: HEALTH_POLL_MS
  });

  const rows = threads.data?.data ?? [];
  const total = threads.data?.total ?? 0;

  function openChannel(next: ConnectChannel) {
    if (next === channel) return;
    setChannel(next);
    setSelected(null);
    setSearch("");
    setOpening(null);
  }

  useEffect(() => {
    const thread = opening && rows.find((row) => row.id === opening);
    if (!thread) return;
    setSelected(thread);
    setOpening(null);
  }, [opening, rows]);

  // Refresh the open conversation's header (name, phone) from the latest list.
  useEffect(() => {
    if (!selected) return;
    const fresh = rows.find((thread) => thread.id === selected.id);
    if (fresh && fresh !== selected) setSelected(fresh);
  }, [rows, selected]);

  useEffect(() => {
    const name = selected ? `${threadTitle(selected)} · Sao Mai Connect` : "Sao Mai Connect";
    document.title = unreadTotal ? `(${unreadTotal}) ${name}` : name;
    return () => {
      document.title = "Sao Mai Connect";
    };
  }, [selected, unreadTotal]);

  return (
    <div className={`connect-app${selected ? " is-reading" : ""}`}>
      <header className="connect-topbar">
        <div className="connect-topbar-brand">
          <img src="/sao-mai-logo.png" alt="" />
          <span>Sao Mai Connect</span>
        </div>
        <nav className="connect-channels" aria-label="Channels">
          {Object.values(CHANNELS).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`connect-channel${id === channel ? " is-active" : ""}`}
              aria-current={id === channel ? "page" : undefined}
              onClick={() => openChannel(id)}
            >
              {label}
              {unreadOf(id) ? (
                <span className="connect-channel-count">
                  {unreadOf(id)}
                  <span className="connect-sr-only"> unread</span>
                </span>
              ) : null}
            </button>
          ))}
          <button type="button" className="connect-channel is-soon" disabled title="Coming soon">
            TikTok
          </button>
        </nav>
        <NotificationButton state={notifications.state} onToggle={() => void notifications.toggle()} />
        <div className="connect-user">
          <span className="connect-user-avatar" aria-hidden="true">
            {initials(props.username)}
          </span>
          <span className="connect-user-name">
            <strong>{props.username}</strong>
            <span>{props.isAdmin ? "Admin" : "Staff"}</span>
          </span>
          <button type="button" className="connect-signout" onClick={() => void connectApi.logout()}>
            Sign out
          </button>
        </div>
      </header>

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
                  {problemText(problem)} {props.isAdmin ? "Please tell your technical team." : "Please tell your admin."}
                </p>
              ))}
          </div>
        </div>
      ) : null}

      <div className="connect-main">
        <ThreadList
          key={channel}
          channelLabel={CHANNELS[channel].label}
          reconnecting={reconnecting}
          rows={rows}
          total={total}
          loading={threads.isLoading}
          error={threads.isError ? threads.error : null}
          search={search}
          onSearch={setSearch}
          unreadOnly={unreadOnly}
          onUnreadOnly={setUnreadOnly}
          unreadTotal={unreadOf(channel)}
          selectedId={selected?.id ?? null}
          onSelect={setSelected}
          canLoadMore={rows.length < total}
          loadingMore={threads.isFetching && threads.isPlaceholderData}
          onLoadMore={() => setThreadLimit((value) => value + THREAD_PAGE)}
        />
        {selected ? (
          <Conversation key={selected.id} thread={selected} isAdmin={props.isAdmin} live={live} onBack={() => setSelected(null)} />
        ) : (
          <section className="connect-convo is-empty" aria-label="No conversation selected">
            <div className="connect-placeholder">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4.5 5.25A2.25 2.25 0 0 1 6.75 3h10.5a2.25 2.25 0 0 1 2.25 2.25v8.5A2.25 2.25 0 0 1 17.25 16H9.6l-3.86 3.2A.75.75 0 0 1 4.5 18.62V5.25Z" />
              </svg>
              <strong>Select a conversation</strong>
              <span>{CHANNELS[channel].sender}</span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function problemText({ channel, kind, since }: ChannelProblem) {
  const { label } = CHANNELS[channel];
  const from = dayKey(since) === dayKey(new Date().toISOString()) ? bubbleTime(since) : fullTime(since);
  if (kind === "access_lost") {
    return `Connect is disconnected from ${label}, so replies can't be sent from here. Reply on ${label} itself for now.`;
  }
  if (kind === "not_processed") {
    return `Some ${label} messages from ${from} are missing here. Check ${label} itself so you don't miss a customer.`;
  }
  return `New ${label} messages have not reached Connect since ${from}. Read and reply on ${label} itself for now.`;
}
