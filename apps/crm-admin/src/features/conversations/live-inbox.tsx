import { createContext, useContext, useEffect, type PropsWithChildren } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { useNotificationsQuery } from "@social-crm/api";
import type { ThreadListResponse } from "@social-crm/api/common";
import { connectApi, type ChannelSummary } from "@social-crm/api/connect";
import { useI18n } from "@/i18n";
import { clearDrafts } from "./drafts";
import { useLiveUpdates } from "./live";
import { notifyMessage, useNotifications, wantsNotification } from "./notifications";
import { liveQuery, quiet } from "./queries";

/** The live connection delivers changes. Polling is the fallback, and a slow safety net while live. */
export const POLL_MS = 8_000;
export const POLL_LIVE_MS = 60_000;

const PAGE_TITLE = document.title;

interface LiveInbox {
  live: boolean;
  /** The connection has been gone long enough to mention it. */
  reconnecting: boolean;
  summary: ChannelSummary[];
  /** Conversations with something this person has not read. */
  unread: number;
  notifications: ReturnType<typeof useNotifications>;
}

const LiveInboxContext = createContext<LiveInbox | null>(null);

export function useLiveInbox() {
  const value = useContext(LiveInboxContext);
  if (!value) throw new Error("useLiveInbox must be used within LiveInboxProvider");
  return value;
}

/**
 * New messages on every CRM screen: the count in the menu, the tab title and the
 * browser notification. Someone who has never opened the conversations is left
 * alone: they read nothing there, so their count could only grow.
 */
export function LiveInboxProvider(props: PropsWithChildren) {
  const { copy } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const onScreen = useLocation().pathname === "/conversations";
  const uses = useNotificationsQuery().data?.unreadConversations != null;
  const notifications = useNotifications();

  const { live, reconnecting } = useLiveUpdates(onScreen ? "direct" : uses ? "shared" : "off", (event) => {
    if (!wantsNotification()) return;
    const known = queryClient
      .getQueriesData<ThreadListResponse>({ queryKey: ["connect-threads"] })
      .flatMap(([, page]) => page?.data ?? [])
      .find((row) => row.id === event.threadId);
    const open = () => navigate(`/conversations?threadId=${event.threadId}`);
    // The list may never have been opened in this tab. Ask who it is.
    Promise.resolve(known ?? connectApi.getThread(event.threadId).catch(() => undefined)).then((thread) => {
      if (wantsNotification()) notifyMessage(event, thread, copy, open);
    });
  });

  const summary = useQuery({
    ...liveQuery,
    queryKey: ["connect-summary"],
    queryFn: () => connectApi.getSummary(),
    enabled: onScreen || uses,
    refetchInterval: onScreen && !live ? POLL_MS : POLL_LIVE_MS
  });
  const rows = summary.data ?? [];
  const unread = rows.reduce((sum, row) => sum + row.unread, 0);

  useEffect(() => {
    document.title = unread ? `(${unread}) ${PAGE_TITLE}` : PAGE_TITLE;
    return () => {
      document.title = PAGE_TITLE;
    };
  }, [unread]);

  // Signed out. What is unread and what was being typed are personal.
  useEffect(
    () => () => {
      clearDrafts();
      for (const key of ["connect-summary", "connect-threads", "connect-thread"]) queryClient.removeQueries({ queryKey: [key] });
    },
    [queryClient]
  );

  return (
    <LiveInboxContext.Provider value={{ live, reconnecting, summary: rows, unread, notifications }}>{props.children}</LiveInboxContext.Provider>
  );
}

export const healthQuery = {
  ...quiet,
  queryKey: ["connect-health"],
  queryFn: () => connectApi.listProblems(),
  refetchInterval: 60_000
};
