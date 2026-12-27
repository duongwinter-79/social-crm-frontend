import { useEffect, useRef, useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { ThreadListResponse } from "@social-crm/api";
import {
  connectApi,
  type ConnectAvatarEvent,
  type ConnectLinkedEvent,
  type ConnectMessageEvent,
  type ConnectOutboxEvent,
  type ConnectReadEvent
} from "@social-crm/api/connect";
import { messageTime } from "./format";
import { addMessage, applyOutboxItem } from "./outbox";
import { threadListKeys } from "./queries";
import { applyRead, isBeingRead, isCustomerMessage } from "./read-state";

/** The server pings every 20 s. Silence for longer than this means the connection is dead. */
const SILENCE_LIMIT_MS = 45_000;
const RETRY_MIN_MS = 500;
const RETRY_MAX_MS = 30_000;
/** A connection that lasted this long was healthy, so the next retry starts fast again. */
const STABLE_MS = 10_000;
/** Short gaps are normal (token renewal, a deploy). Only mention longer ones. */
const NOTICE_AFTER_MS = 5_000;
/** Held by the one tab that stays connected while no conversation screen is in it. */
const SHARED_LOCK = "social-crm-live-messages";

/**
 * "direct" is for the conversation screen. "shared" is for every other screen: of
 * all the tabs of this browser only one connects, for notifications. A browser
 * allows few connections to one server, and CRM users keep many tabs open.
 */
export type LiveMode = "direct" | "shared" | "off";

/**
 * Keeps a live connection to the server and applies each new message to the
 * cached lists. Every (re)connect reloads what is on screen, which is how
 * messages missed while disconnected appear.
 */
export function useLiveUpdates(mode: LiveMode, onCustomerMessage: (event: ConnectMessageEvent) => void) {
  const queryClient = useQueryClient();
  const notify = useRef(onCustomerMessage);
  notify.current = onCustomerMessage;
  const [live, setLive] = useState(false);
  const [showNotice, setShowNotice] = useState(false);

  useEffect(() => {
    if (mode === "off") return;
    const stop = new AbortController();
    const connect = () => keepConnected(stop.signal, {
      onReady: () => {
        setLive(true);
        void queryClient.invalidateQueries({ queryKey: ["connect-threads"] });
        void queryClient.invalidateQueries({ queryKey: ["connect-messages"] });
        void queryClient.invalidateQueries({ queryKey: ["connect-outbox"] });
        void queryClient.invalidateQueries({ queryKey: ["connect-health"] });
        void queryClient.invalidateQueries({ queryKey: ["connect-summary"] });
      },
      onMessage: (event) => {
        applyMessage(queryClient, event);
        if (isCustomerMessage(event.message)) notify.current(event);
      },
      onOutbox: (event) => applyOutbox(queryClient, event),
      onAvatar: (event) => applyAvatar(queryClient, event),
      onRead: (event) => applyRead(queryClient, event),
      onLinked: (event) => applyLinked(queryClient, event),
      onDown: () => setLive(false)
    });
    if (mode === "direct") void connect();
    // Without Web Locks the other screens rely on checking once a minute.
    else navigator.locks?.request(SHARED_LOCK, { signal: stop.signal }, connect).catch(() => undefined);
    return () => {
      stop.abort();
      setLive(false);
    };
  }, [queryClient, mode]);

  useEffect(() => {
    if (live) {
      setShowNotice(false);
      return;
    }
    const timer = setTimeout(() => setShowNotice(true), NOTICE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [live]);

  return { live, reconnecting: showNotice && !live };
}

async function keepConnected(
  stop: AbortSignal,
  on: {
    onReady: () => void;
    onMessage: (event: ConnectMessageEvent) => void;
    onOutbox: (event: ConnectOutboxEvent) => void;
    onAvatar: (event: ConnectAvatarEvent) => void;
    onRead: (event: ConnectReadEvent) => void;
    onLinked: (event: ConnectLinkedEvent) => void;
    onDown: () => void;
  }
) {
  let failures = 0;
  while (!stop.aborted) {
    const attempt = new AbortController();
    const abort = () => attempt.abort();
    stop.addEventListener("abort", abort);
    let silence = setTimeout(abort, SILENCE_LIMIT_MS);
    let readyAt = 0;
    try {
      await connectApi.stream(attempt.signal, {
        onActivity: () => {
          clearTimeout(silence);
          silence = setTimeout(abort, SILENCE_LIMIT_MS);
        },
        onReady: () => {
          readyAt = Date.now();
          on.onReady();
        },
        onMessage: on.onMessage,
        onOutbox: on.onOutbox,
        onAvatar: on.onAvatar,
        onRead: on.onRead,
        onLinked: on.onLinked
      });
    } catch {
      // Offline, refused or cut. Handled like a normal end: wait, then retry.
    }
    clearTimeout(silence);
    stop.removeEventListener("abort", abort);
    if (stop.aborted) return;
    on.onDown();
    failures = readyAt && Date.now() - readyAt > STABLE_MS ? 0 : failures + 1;
    // Random spread, so every open tab does not return at the same instant after a deploy.
    const delay = Math.min(RETRY_MAX_MS, RETRY_MIN_MS * 2 ** Math.max(0, failures - 1));
    await waitToRetry(delay * (0.5 + Math.random() / 2), stop);
  }
}

/** Wait, but retry at once when the network returns or the person comes back to the tab. */
function waitToRetry(ms: number, stop: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("online", done);
      document.removeEventListener("visibilitychange", onVisible);
      stop.removeEventListener("abort", done);
      resolve();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") done();
    };
    const timer = setTimeout(done, ms);
    window.addEventListener("online", done);
    document.addEventListener("visibilitychange", onVisible);
    stop.addEventListener("abort", done);
  });
}

function applyMessage(queryClient: QueryClient, { channel, threadId, message }: ConnectMessageEvent) {
  const messagesKey = ["connect-messages", threadId];
  addMessage(queryClient, threadId, message);
  // A reload already on its way may have been answered before this message was
  // stored, and would remove it again. Restart it.
  if (queryClient.isFetching({ queryKey: messagesKey }) > 0) {
    void queryClient.invalidateQueries({ queryKey: messagesKey });
  }

  const unread = isCustomerMessage(message) && !isBeingRead(threadId) ? 1 : 0;
  if (unread) void queryClient.invalidateQueries({ queryKey: ["connect-summary"] });

  for (const threadsKey of threadListKeys(channel)) {
    let reload = queryClient.isFetching({ queryKey: threadsKey }) > 0;
    queryClient.setQueriesData<ThreadListResponse>({ queryKey: threadsKey }, (page) => {
      const thread = page?.data.find((row) => row.id === threadId);
      if (!page || !thread) {
        // A new conversation, or one further down than the loaded rows.
        reload = true;
        return page;
      }
      if (thread.lastMessage?.id === message.id) return page;
      const late = thread.lastMessage && messageTime(message) < messageTime(thread.lastMessage);
      const updated = {
        ...thread,
        lastMessage: late ? thread.lastMessage : message,
        lastMessageAt: message.createdAt ?? thread.lastMessageAt,
        messageCount: thread.messageCount + 1,
        unreadCount: (thread.unreadCount ?? 0) + unread
      };
      return { ...page, data: [updated, ...page.data.filter((row) => row.id !== threadId)] };
    });
    if (reload) void queryClient.invalidateQueries({ queryKey: threadsKey });
  }
}

function applyOutbox(queryClient: QueryClient, { threadId, item }: ConnectOutboxEvent) {
  applyOutboxItem(queryClient, threadId, item);
  // The list marks conversations with a reply that did not go through.
  if (item.status !== "sending") void queryClient.invalidateQueries({ queryKey: ["connect-threads"] });
}

/** The name, the phone and the other conversations all come with the person. */
function applyLinked(queryClient: QueryClient, { threadId, leadId }: ConnectLinkedEvent) {
  for (const queryKey of [["connect-threads"], ["connect-thread", threadId], ["connect-summary"], ["lead", leadId]]) void queryClient.invalidateQueries({ queryKey });
}

function applyAvatar(queryClient: QueryClient, { channel, threadId, avatar }: ConnectAvatarEvent) {
  for (const threadsKey of threadListKeys(channel)) {
    // As with messages: a reload already on its way may not know the photo yet.
    if (queryClient.isFetching({ queryKey: threadsKey }) > 0) {
      void queryClient.invalidateQueries({ queryKey: threadsKey });
    }
    queryClient.setQueriesData<ThreadListResponse>({ queryKey: threadsKey }, (page) =>
      page?.data.some((row) => row.id === threadId)
        ? { ...page, data: page.data.map((row) => (row.id === threadId ? { ...row, avatar } : row)) }
        : page
    );
  }
}
