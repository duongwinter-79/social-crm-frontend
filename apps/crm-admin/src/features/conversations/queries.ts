import type { ConnectChannel } from "@social-crm/api/connect";

/** Which conversations the list shows. */
export type ChannelFilter = ConnectChannel | "all";

/** Errors show in the conversation screen itself. A message every few seconds would only be in the way. */
export const quiet = { meta: { quiet: true } } as const;

/** For what changes while nobody touches the screen. */
export const liveQuery = { ...quiet, refetchOnWindowFocus: true } as const;

/** A conversation is in the list of its own channel and in the one with every channel. */
export const threadListKeys = (channel: ConnectChannel) => [
  ["connect-threads", channel],
  ["connect-threads", "all"]
];
