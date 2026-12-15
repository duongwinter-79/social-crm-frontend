import { useEffect, useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { MessageListResponse, ThreadListResponse } from "@social-crm/api/common";
import { connectApi, type ConnectMessageEvent } from "@social-crm/api/connect";

/** The server pings every 20 s. Silence for longer than this means the connection is dead. */
const SILENCE_LIMIT_MS = 45_000;
const RETRY_MIN_MS = 500;
const RETRY_MAX_MS = 30_000;
/** A connection that lasted this long was healthy, so the next retry starts fast again. */
const STABLE_MS = 10_000;
/** Short gaps are normal (token renewal, a deploy). Only mention longer ones. */
const NOTICE_AFTER_MS = 5_000;

/** Pending replies, so a live event does not show one while "Sending…" still does. */
export const sendMutationKey = (threadId: string) => ["connect-send", threadId];

/**
 * Keeps one live connection to the server while Connect is open and applies each
 * new message to the cached lists. Every (re)connect reloads what is on screen,
 * which is how messages missed while disconnected appear.
 */
export function useLiveUpdates() {
  const queryClient = useQueryClient();
  const [live, setLive] = useState(false);
  const [showNotice, setShowNotice] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    void keepConnected(stop.signal, {
      onReady: () => {
        setLive(true);
        void queryClient.invalidateQueries({ queryKey: ["connect-threads"] });
        void queryClient.invalidateQueries({ queryKey: ["connect-messages"] });
      },
      onMessage: (event) => applyMessage(queryClient, event),
      onDown: () => setLive(false)
    });
    return () => stop.abort();
  }, [queryClient]);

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
  on: { onReady: () => void; onMessage: (event: ConnectMessageEvent) => void; onDown: () => void }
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
        onMessage: on.onMessage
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
  // Our own reply: the send response is about to add it, in step with removing
  // the "Sending…" bubble.
  const sendingHere =
    message.direction === "outbound" && queryClient.isMutating({ mutationKey: sendMutationKey(threadId) }) > 0;
  if (!sendingHere) {
    queryClient.setQueriesData<MessageListResponse>({ queryKey: messagesKey }, (page) =>
      page && !page.data.some((row) => row.id === message.id)
        ? { ...page, data: [message, ...page.data], total: page.total + 1 }
        : page
    );
    // A reload already on its way may have been answered before this message was
    // stored, and would remove it again. Restart it.
    if (queryClient.isFetching({ queryKey: messagesKey }) > 0) {
      void queryClient.invalidateQueries({ queryKey: messagesKey });
    }
  }

  const threadsKey = ["connect-threads", channel];
  let reload = queryClient.isFetching({ queryKey: threadsKey }) > 0;
  queryClient.setQueriesData<ThreadListResponse>({ queryKey: threadsKey }, (page) => {
    const thread = page?.data.find((row) => row.id === threadId);
    if (!page || !thread) {
      // A new conversation, or one further down than the loaded rows.
      reload = true;
      return page;
    }
    if (thread.lastMessage?.id === message.id) return page;
    const updated = {
      ...thread,
      lastMessage: message,
      lastMessageAt: message.createdAt ?? thread.lastMessageAt,
      messageCount: thread.messageCount + 1
    };
    return { ...page, data: [updated, ...page.data.filter((row) => row.id !== threadId)] };
  });
  if (reload) void queryClient.invalidateQueries({ queryKey: threadsKey });
}
