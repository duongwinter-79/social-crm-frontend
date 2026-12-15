import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSessionStore, type ThreadSummary } from "@social-crm/api/common";
import { connectApi, type ChannelProblem, type ConnectChannel } from "@social-crm/api/connect";
import { CHANNELS } from "./channels";
import { Conversation } from "./conversation";
import { fullTime, initials, threadTitle } from "./format";
import { useLiveUpdates } from "./live";
import { LoginScreen } from "./login-screen";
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
  const [threadLimit, setThreadLimit] = useState(THREAD_PAGE);
  // Kept separately from the list so a search that no longer matches the open
  // conversation does not close it.
  const [selected, setSelected] = useState<ThreadSummary | null>(null);

  const { live, reconnecting } = useLiveUpdates();

  useEffect(() => setThreadLimit(THREAD_PAGE), [query, channel]);

  const threads = useQuery({
    queryKey: ["connect-threads", channel, query, threadLimit],
    refetchInterval: live ? POLL_LIVE_MS : POLL_MS,
    // Keep rows on screen while searching or loading more, but never show one
    // channel's conversations under another channel's tab.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === channel ? previous : undefined),
    queryFn: () => connectApi.listThreads({ channel, offset: 0, limit: threadLimit, search: query || undefined })
  });

  const problems = useQuery({
    queryKey: ["connect-health"],
    queryFn: () => connectApi.listProblems(),
    refetchInterval: HEALTH_POLL_MS
  });

  const rows = threads.data?.data ?? [];
  const total = threads.data?.total ?? 0;
  // A channel badge counts every conversation, not just the search results. A
  // channel that has not been opened yet has no badge.
  const [channelTotals, setChannelTotals] = useState<Partial<Record<ConnectChannel, number>>>({});
  useEffect(() => {
    if (query || !threads.data || threads.isPlaceholderData) return;
    const { total: count } = threads.data;
    setChannelTotals((totals) => (totals[channel] === count ? totals : { ...totals, [channel]: count }));
  }, [channel, query, threads.data, threads.isPlaceholderData]);

  function openChannel(next: ConnectChannel) {
    if (next === channel) return;
    setChannel(next);
    setSelected(null);
    setSearch("");
  }

  // Refresh the open conversation's header (name, phone) from the latest list.
  useEffect(() => {
    if (!selected) return;
    const fresh = rows.find((thread) => thread.id === selected.id);
    if (fresh && fresh !== selected) setSelected(fresh);
  }, [rows, selected]);

  useEffect(() => {
    document.title = selected ? `${threadTitle(selected)} · Sao Mai Connect` : "Sao Mai Connect";
    return () => {
      document.title = "Sao Mai Connect";
    };
  }, [selected]);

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
              {channelTotals[id] ? <span className="connect-channel-count">{channelTotals[id]}</span> : null}
            </button>
          ))}
          <button type="button" className="connect-channel is-soon" disabled title="Coming soon">
            TikTok
          </button>
        </nav>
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
          {problems.data.map((problem) => (
            <p key={`${problem.channel}-${problem.kind}`}>{problemText(problem)}</p>
          ))}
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

function problemText({ channel, kind, since, count }: ChannelProblem) {
  const { label } = CHANNELS[channel];
  const from = fullTime(since);
  if (kind === "access_lost") {
    return `Connect lost access to ${label} (${from}). Replies cannot be sent until an admin reconnects it.`;
  }
  if (kind === "not_processed") {
    return `${count} ${label} update${count === 1 ? "" : "s"} could not be saved (${from}). Some messages may be missing here. Tell an admin.`;
  }
  return `${label} messages are not arriving (since ${from}). Check the conversations on ${label} itself and tell an admin.`;
}
