import { useMemo } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { MessageListResponse, MessageRecord } from "@social-crm/api/common";
import { connectApi, type ConnectChannel, type OutboxItem } from "@social-crm/api/connect";
import { messageTime, requestError, type Copy } from "./format";
import { liveQuery } from "./queries";

const POLL_MS = 5_000;
const POLL_LIVE_MS = 60_000;

const outboxKey = (threadId: string) => ["connect-outbox", threadId];
/** Replies this browser is sending that the server may not know about yet. */
const localKey = (threadId: string) => ["connect-outbox-local", threadId];

/** The reply a stored message came from, if any. */
function clientIdOf(message: MessageRecord) {
  return message.clientId ?? (message.rawPayload?.clientId as string | undefined);
}

/** Add a message to every loaded window of its conversation, newest first. */
export function addMessage(queryClient: QueryClient, threadId: string, message: MessageRecord) {
  queryClient.setQueriesData<MessageListResponse>({ queryKey: ["connect-messages", threadId] }, (page) => {
    if (!page || page.data.some((row) => row.id === message.id)) return page;
    const at = messageTime(message);
    const index = page.data.findIndex((row) => messageTime(row) <= at);
    const data = [...page.data];
    data.splice(index < 0 ? data.length : index, 0, message);
    return { ...page, data, total: page.total + 1 };
  });
}

/** Apply a live change to a reply. */
export function applyOutboxItem(queryClient: QueryClient, threadId: string, item: OutboxItem) {
  const key = outboxKey(threadId);
  const open = item.status !== "sent" && item.status !== "discarded";
  queryClient.setQueryData<OutboxItem[]>(key, (items) => {
    if (!items) return items;
    const index = items.findIndex((row) => row.clientId === item.clientId);
    if (!open) return index < 0 ? items : items.filter((row) => row.clientId !== item.clientId);
    return index < 0 ? [...items, item] : items.map((row) => (row.clientId === item.clientId ? item : row));
  });
  if (queryClient.isFetching({ queryKey: key }) > 0) void queryClient.invalidateQueries({ queryKey: key });
}

/**
 * Replies of one conversation that are not messages yet, and the actions on them.
 *
 * Each reply gets an id when it is written, and the server never sends the same
 * id twice. So after any error the rule is simple: ask the server what happened,
 * and if it knows nothing, trying again with the same id is safe.
 */
export function useOutbox(input: {
  threadId: string;
  channel: ConnectChannel;
  live: boolean;
  messages: MessageRecord[];
  copy: Copy;
}) {
  const { threadId, channel, messages, copy } = input;
  const queryClient = useQueryClient();

  const server = useQuery({
    ...liveQuery,
    queryKey: outboxKey(threadId),
    queryFn: () => connectApi.listOutbox(threadId),
    refetchInterval: (query) =>
      input.live && !query.state.data?.some((item) => item.status === "sending") ? POLL_LIVE_MS : POLL_MS
  });
  // In the query cache, so a reply survives switching to another conversation.
  const local = useQuery<OutboxItem[]>({
    queryKey: localKey(threadId),
    queryFn: () => [],
    enabled: false,
    staleTime: Infinity,
    gcTime: Infinity
  });

  const items = useMemo(() => {
    const stored = new Set(messages.map(clientIdOf));
    const known = server.data ?? [];
    const merged = [...known, ...(local.data ?? []).filter((item) => !known.some((row) => row.clientId === item.clientId))];
    return merged
      .filter((item) => !stored.has(item.clientId))
      .sort((a, b) => a.attemptedAt.localeCompare(b.attemptedAt));
  }, [messages, server.data, local.data]);

  function setLocal(clientId: string, item: OutboxItem | null) {
    queryClient.setQueryData<OutboxItem[]>(localKey(threadId), (rows = []) => {
      const rest = rows.filter((row) => row.clientId !== clientId);
      return item ? [...rest, item] : rest;
    });
  }

  async function deliver(clientId: string, text: string) {
    const item: OutboxItem = { clientId, text, status: "sending", error: null, attemptedAt: new Date().toISOString() };
    setLocal(clientId, item);
    applyOutboxItem(queryClient, threadId, { ...item, status: "discarded" }); // the local copy shows progress
    try {
      const { message } = await connectApi.sendMessage(channel, { threadId, text, clientId });
      addMessage(queryClient, threadId, { ...message, clientId });
      setLocal(clientId, null);
    } catch (error) {
      const [known] = await Promise.all([
        queryClient
          .fetchQuery({ queryKey: outboxKey(threadId), queryFn: () => connectApi.listOutbox(threadId), staleTime: 0, retry: false, meta: liveQuery.meta })
          .catch(() => null),
        queryClient.invalidateQueries({ queryKey: ["connect-messages", threadId] })
      ]);
      const stored = queryClient
        .getQueriesData<MessageListResponse>({ queryKey: ["connect-messages", threadId] })
        .some(([, page]) => page?.data.some((row) => clientIdOf(row) === clientId));
      const settled = stored || known?.some((row) => row.clientId === clientId);
      setLocal(clientId, settled ? null : { ...item, status: "failed", error: requestError(error, copy) });
    }
    void queryClient.invalidateQueries({ queryKey: ["connect-threads"] });
  }

  /** False when the reply can no longer be removed, for example because it was delivered after all. */
  async function remove(item: OutboxItem) {
    try {
      await connectApi.discardReply(item.clientId);
      setLocal(item.clientId, null);
      applyOutboxItem(queryClient, threadId, { ...item, status: "discarded" });
      return true;
    } catch {
      void queryClient.invalidateQueries({ queryKey: ["connect-messages", threadId] });
      return false;
    } finally {
      void queryClient.invalidateQueries({ queryKey: outboxKey(threadId) });
      void queryClient.invalidateQueries({ queryKey: ["connect-threads"] });
    }
  }

  return {
    items,
    /** This browser is sending a reply here. One at a time keeps them in order. */
    sending: items.some((item) => item.status === "sending" && local.data?.some((row) => row.clientId === item.clientId)),
    send: (text: string) => void deliver(crypto.randomUUID(), text),
    remove: (item: OutboxItem) => void remove(item),
    /**
     * A failed reply goes out again under its own id. An unconfirmed one may have
     * arrived, so it is first withdrawn. That fails if it turns out to be
     * delivered, and then nothing is sent.
     */
    retry: async (item: OutboxItem) => {
      if (item.status === "failed") await deliver(item.clientId, item.text);
      else if (await remove(item)) await deliver(crypto.randomUUID(), item.text);
    }
  };
}
