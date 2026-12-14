import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSessionStore, type ThreadSummary } from "@social-crm/api/common";
import { connectApi } from "@social-crm/api/connect";
import { Conversation } from "./conversation";
import { initials, threadTitle } from "./format";
import { LoginScreen } from "./login-screen";
import { ThreadList } from "./thread-list";
import "../styles/connect.css";

const THREAD_PAGE = 50;
const SEARCH_DEBOUNCE_MS = 300;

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
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim(), SEARCH_DEBOUNCE_MS);
  const [threadLimit, setThreadLimit] = useState(THREAD_PAGE);
  // Kept separately from the list so a search that no longer matches the open
  // conversation does not close it.
  const [selected, setSelected] = useState<ThreadSummary | null>(null);

  useEffect(() => setThreadLimit(THREAD_PAGE), [query]);

  const threads = useQuery({
    queryKey: ["connect-threads", query, threadLimit],
    refetchInterval: 8000,
    placeholderData: keepPreviousData,
    queryFn: () => connectApi.listZaloThreads({ offset: 0, limit: threadLimit, search: query || undefined })
  });

  const rows = threads.data?.data ?? [];
  const total = threads.data?.total ?? 0;
  // The channel badge counts every Zalo conversation, not just the search results.
  const [channelTotal, setChannelTotal] = useState(0);
  useEffect(() => {
    if (!query && threads.data && !threads.isPlaceholderData) setChannelTotal(threads.data.total);
  }, [query, threads.data, threads.isPlaceholderData]);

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
          <button type="button" className="connect-channel is-active" aria-current="page">
            Zalo
            {channelTotal ? <span className="connect-channel-count">{channelTotal}</span> : null}
          </button>
          <button type="button" className="connect-channel is-soon" disabled title="Coming soon">
            Facebook
          </button>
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

      <div className="connect-main">
        <ThreadList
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
          <Conversation key={selected.id} thread={selected} isAdmin={props.isAdmin} onBack={() => setSelected(null)} />
        ) : (
          <section className="connect-convo is-empty" aria-label="No conversation selected">
            <div className="connect-placeholder">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4.5 5.25A2.25 2.25 0 0 1 6.75 3h10.5a2.25 2.25 0 0 1 2.25 2.25v8.5A2.25 2.25 0 0 1 17.25 16H9.6l-3.86 3.2A.75.75 0 0 1 4.5 18.62V5.25Z" />
              </svg>
              <strong>Select a conversation</strong>
              <span>Replies go out from the same Zalo Official Account the CRM uses.</span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
