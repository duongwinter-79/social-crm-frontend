import { useEffect, useRef, useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { MessageRecord, ThreadListResponse } from "@social-crm/api/common";
import { connectApi, type ConnectChannel, type ConnectReadEvent } from "@social-crm/api/connect";
import { clearNotification } from "./notifications";
import { threadListKeys } from "./queries";

/** Follow and "seen" events come from the platform. There is nothing to read in them. */
export const isCustomerMessage = (message: MessageRecord) => message.direction === "inbound" && message.type !== "event";

/** The conversation on screen, and whether its newest message is in sight. */
let open: { threadId: string; atNewest: () => boolean } | null = null;

/** A message here is read as it arrives, so it never shows as unread. */
export const isBeingRead = (threadId: string) => open?.threadId === threadId && document.hasFocus() && open.atNewest();

/** Apply what this person has read, on this screen or another. */
export function applyRead(queryClient: QueryClient, { channel, threadId, unreadCount }: ConnectReadEvent) {
  if (unreadCount === 0) clearNotification(threadId);
  for (const threadsKey of threadListKeys(channel)) {
    if (queryClient.isFetching({ queryKey: threadsKey }) > 0) void queryClient.invalidateQueries({ queryKey: threadsKey });
    queryClient.setQueriesData<ThreadListResponse>({ queryKey: threadsKey }, (page) =>
      page?.data.some((row) => row.id === threadId && row.unreadCount !== unreadCount)
        ? { ...page, data: page.data.map((row) => (row.id === threadId ? { ...row, unreadCount } : row)) }
        : page
    );
  }
  void queryClient.invalidateQueries({ queryKey: ["connect-summary"] });
}

/**
 * Marks the open conversation read, but only once the person can really see the
 * newest message: this window is in use and they are at the end of it.
 */
export function useMarkRead(input: {
  threadId: string;
  channel: ConnectChannel;
  messages: MessageRecord[];
  atNewest: () => boolean;
  /** Messages below the part on screen. Reaching them counts as reading them. */
  unseen: number;
}) {
  const { threadId, channel, messages, atNewest, unseen } = input;
  const queryClient = useQueryClient();
  const [inUse, setInUse] = useState(() => document.hasFocus());
  const marked = useRef<string | null>(null);

  useEffect(() => {
    const current = { threadId, atNewest };
    open = current;
    return () => {
      if (open === current) open = null;
    };
  });

  useEffect(() => {
    const update = () => setInUse(document.hasFocus());
    window.addEventListener("focus", update);
    window.addEventListener("blur", update);
    return () => {
      window.removeEventListener("focus", update);
      window.removeEventListener("blur", update);
    };
  }, []);

  // The one stored last. A late message can sit higher up in the conversation.
  let newest: MessageRecord | null = null;
  for (const message of messages) {
    if (isCustomerMessage(message) && (message.createdAt ?? "") >= (newest?.createdAt ?? "")) newest = message;
  }
  const newestId = newest?.id ?? null;

  useEffect(() => {
    if (!inUse || !atNewest() || !newestId || marked.current === newestId) return;
    marked.current = newestId;
    connectApi.markRead(threadId, newestId).then(
      ({ unreadCount }) => applyRead(queryClient, { channel, threadId, unreadCount }),
      () => {
        // Stays unread, and is tried again when they come back or a message arrives.
        if (marked.current === newestId) marked.current = null;
      }
    );
    // `atNewest` reads the scroll position; `unseen` says when it matters again.
  }, [inUse, unseen, newestId, threadId, channel, queryClient]);
}
