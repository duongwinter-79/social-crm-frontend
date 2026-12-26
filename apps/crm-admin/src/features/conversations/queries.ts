import { connectApi, type ConnectChannel } from "@social-crm/api/connect";

/** Which conversations the list shows. */
export type ChannelFilter = ConnectChannel | "all";

/** Errors show in the conversation screen itself. A message every few seconds would only be in the way. */
export const quiet = { meta: { quiet: true } } as const;

/** For what changes while nobody touches the screen. */
export const liveQuery = { ...quiet, refetchOnWindowFocus: true } as const;

/** The live connection delivers changes. Polling is the fallback, and a slow safety net while live. */
export const POLL_LIST_MS = 8_000;
export const POLL_CONVERSATION_MS = 5_000;
export const POLL_LIVE_MS = 60_000;

/** Channels whose messages are not getting through. */
export const healthQuery = {
  ...quiet,
  queryKey: ["connect-health"],
  queryFn: () => connectApi.listProblems(),
  refetchInterval: 60_000
};

/** A conversation is in the list of its own channel and in the one with every channel. */
export const threadListKeys = (channel: ConnectChannel) => [
  ["connect-threads", channel],
  ["connect-threads", "all"]
];
