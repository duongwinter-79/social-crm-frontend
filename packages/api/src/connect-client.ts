import { AuthenticatedHttp, unwrapEnvelope } from "./http";
import type { ApiEnvelope, MessageListResponse, MessageRecord, ThreadListResponse, ThreadSummary } from "./types";

/** Well above the server's own limit for a platform call. The screen then asks what happened. */
const SEND_TIMEOUT_MS = 30_000;

/** A large video over a slow line. The server itself may first have to fetch it. */
const MEDIA_TIMEOUT_MS = 180_000;

export type ConnectChannel = "zalo" | "facebook";

/** A message the server has just stored, in either direction. */
export interface ConnectMessageEvent {
  channel: ConnectChannel;
  threadId: string;
  message: MessageRecord;
}

/**
 * A reply on its way out. `unconfirmed` means the platform gave no clear answer,
 * so the customer may already have it.
 */
export interface OutboxItem {
  clientId: string;
  text: string;
  status: "sending" | "sent" | "failed" | "unconfirmed" | "discarded";
  error: string | null;
  attemptedAt: string;
}

export interface ConnectOutboxEvent {
  channel: ConnectChannel;
  threadId: string;
  item: OutboxItem;
}

/** The signed-in person read a conversation, here or on another screen. */
export interface ConnectReadEvent {
  channel: ConnectChannel;
  threadId: string;
  unreadCount: number;
}

export interface ChannelSummary {
  channel: ConnectChannel;
  total: number;
  /** Conversations with something the signed-in person has not read. */
  unread: number;
  /** Conversations nobody is linked to yet. */
  unlinked: number;
}

/** A new person for a conversation. */
export interface NewLeadForThread {
  /** The same for every try, so sending it twice creates one person. */
  requestId: string;
  fullName: string;
  phone?: string;
  leadSource: string;
  /** Needed when somebody else already has the phone. */
  duplicatePhoneReason?: string;
}

/** Somebody said who a conversation belongs to. */
export interface ConnectLinkedEvent {
  channel: ConnectChannel;
  threadId: string;
  leadId: string;
}

/** One thing the AI read in the chats, next to what the CRM holds. */
export interface ComparisonField {
  field: string;
  /** What the AI read in the chat. */
  chat: unknown;
  confidence: "high" | "medium" | "low";
  /** What the CRM holds. */
  file: unknown;
  /** A person verified what the CRM holds. */
  confirmed: boolean;
  state: "same" | "different" | "missing";
  /** Other values the AI read in this person's chats before. */
  earlier: unknown[];
  /** Messages that state the value. Empty when the AI had to interpret. */
  lines: Array<{ messageId: string; text: string; sentAt: string; channel: string; here: boolean }>;
  duplicateLeadId: string | null;
}

export interface Comparison {
  fields: ComparisonField[];
  /** Messages here that the AI has not read yet. */
  unreadByAi: number;
}

/** A ready-made reply. Personal: the server only ever returns the signed-in person's own. */
export interface QuickReply {
  id: string;
  title: string;
  body: string;
  /** Sent back with a change, so an older screen cannot overwrite a newer one. */
  version: number;
  archived: boolean;
  updatedAt: string;
}

/** A contact's photo was fetched or replaced. */
export interface ConnectAvatarEvent {
  channel: ConnectChannel;
  threadId: string;
  avatar: string;
}

export interface ChannelProblem {
  channel: ConnectChannel;
  kind: "not_arriving" | "access_lost" | "not_processed";
  since: string;
  count?: number;
}

export interface ConnectStreamHandlers {
  /** The server is now sending live events. */
  onReady: () => void;
  onMessage: (event: ConnectMessageEvent) => void;
  /** A reply being sent changed state. */
  onOutbox: (event: ConnectOutboxEvent) => void;
  onAvatar: (event: ConnectAvatarEvent) => void;
  onRead: (event: ConnectReadEvent) => void;
  onLinked: (event: ConnectLinkedEvent) => void;
  /** Anything arrived, including the server's keep-alive pings. */
  onActivity: () => void;
}

/**
 * HTTP client for the conversation screen (`/connect` on the server). It shares login
 * and token refresh with the CRM client.
 */
export class ConnectApiClient extends AuthenticatedHttp {
  /** Every channel, unless one is given. */
  async listThreads(params: { channel?: ConnectChannel; offset: number; limit: number; search?: string; unread?: true; linked?: false }) {
    const response = await this.http.get<ApiEnvelope<ThreadListResponse> | ThreadListResponse>("/connect/threads", {
      params
    });
    return unwrapEnvelope(response.data);
  }

  async getThread(threadId: string) {
    const response = await this.http.get<ApiEnvelope<ThreadSummary> | ThreadSummary>(`/connect/threads/${encodeURIComponent(threadId)}`);
    return unwrapEnvelope(response.data);
  }

  /** Links a conversation to somebody in the CRM. Refused when it already belongs to somebody else. */
  async linkThread(threadId: string, leadId: string): Promise<{ leadId: string }> {
    const response = await this.http.post<ApiEnvelope<{ leadId: string }> | { leadId: string }>(`/connect/threads/${encodeURIComponent(threadId)}/link`, { leadId });
    return unwrapEnvelope(response.data);
  }

  /** Creates the person and links the conversation in one step. */
  async createLeadForThread(threadId: string, input: NewLeadForThread): Promise<{ leadId: string }> {
    const response = await this.http.post<ApiEnvelope<{ leadId: string }> | { leadId: string }>(`/connect/threads/${encodeURIComponent(threadId)}/lead`, input);
    return unwrapEnvelope(response.data);
  }

  /** Archived ones included. */
  async listQuickReplies(): Promise<QuickReply[]> {
    const response = await this.http.get<ApiEnvelope<QuickReply[]> | QuickReply[]>("/connect/quick-replies");
    return unwrapEnvelope(response.data);
  }

  /** What the AI read in the chats, next to what the CRM holds. */
  async getComparison(threadId: string): Promise<Comparison> {
    const response = await this.http.get<ApiEnvelope<Comparison> | Comparison>(
      `/connect/threads/${encodeURIComponent(threadId)}/comparison`
    );
    return unwrapEnvelope(response.data);
  }

  async createQuickReply(input: { title: string; body: string }): Promise<QuickReply> {
    const response = await this.http.post<ApiEnvelope<QuickReply> | QuickReply>("/connect/quick-replies", input);
    return unwrapEnvelope(response.data);
  }

  async updateQuickReply(id: string, input: { title: string; body: string; version: number }): Promise<QuickReply> {
    const response = await this.http.put<ApiEnvelope<QuickReply> | QuickReply>(`/connect/quick-replies/${encodeURIComponent(id)}`, input);
    return unwrapEnvelope(response.data);
  }

  async setQuickReplyArchived(id: string, input: { version: number; archived: boolean }): Promise<QuickReply> {
    const response = await this.http.put<ApiEnvelope<QuickReply> | QuickReply>(
      `/connect/quick-replies/${encodeURIComponent(id)}/archived`,
      input
    );
    return unwrapEnvelope(response.data);
  }

  /** Conversations and unread conversations of every channel. */
  async getSummary(): Promise<ChannelSummary[]> {
    const response = await this.http.get<ApiEnvelope<ChannelSummary[]> | ChannelSummary[]>("/connect/summary");
    return unwrapEnvelope(response.data);
  }

  /** Read up to and including `messageId`, for the signed-in person only. */
  async markRead(threadId: string, messageId: string): Promise<{ unreadCount: number }> {
    const response = await this.http.post<ApiEnvelope<{ unreadCount: number }> | { unreadCount: number }>(
      `/connect/threads/${encodeURIComponent(threadId)}/read`,
      { messageId }
    );
    return unwrapEnvelope(response.data);
  }

  async listThreadMessages(threadId: string, params: { offset: number; limit: number }) {
    const response = await this.http.get<ApiEnvelope<MessageListResponse> | MessageListResponse>(
      `/connect/threads/${encodeURIComponent(threadId)}/messages`,
      { params }
    );
    return unwrapEnvelope(response.data);
  }

  async sendMessage(
    channel: ConnectChannel,
    /** The same `clientId` never sends twice, so retrying with it is always safe. */
    input: { threadId: string; text: string; clientId: string }
  ): Promise<{ ok: boolean; messageId: string; message: MessageRecord }> {
    const response = await this.http.post<
      ApiEnvelope<{ ok: boolean; messageId: string; message: MessageRecord }> | { ok: boolean; messageId: string; message: MessageRecord }
    >(`/connect/${channel}/send`, input, { timeout: SEND_TIMEOUT_MS });
    return unwrapEnvelope(response.data);
  }

  /** Replies in this conversation that are being sent, failed or were not confirmed. */
  async listOutbox(threadId: string): Promise<OutboxItem[]> {
    const response = await this.http.get<ApiEnvelope<OutboxItem[]> | OutboxItem[]>(
      `/connect/threads/${encodeURIComponent(threadId)}/outbox`
    );
    return unwrapEnvelope(response.data);
  }

  async discardReply(clientId: string): Promise<void> {
    await this.http.delete(`/connect/outbox/${encodeURIComponent(clientId)}`);
  }

  /** The contact's photo. `version` only keeps browser copies apart; the server sends the current one. */
  async getAvatar(threadId: string, version: string): Promise<Blob> {
    const response = await this.http.get<Blob>(`/connect/threads/${encodeURIComponent(threadId)}/avatar`, {
      params: { v: version },
      responseType: "blob"
    });
    return response.data;
  }

  /** The photo or file sent in a message. Answers 404 once it is no longer available. */
  async getMedia(messageId: string): Promise<Blob> {
    const response = await this.http.get<Blob>(`/interactions/messages/${encodeURIComponent(messageId)}/media`, {
      responseType: "blob",
      timeout: MEDIA_TIMEOUT_MS
    });
    return response.data;
  }

  /** Channels whose messages are not getting through. Empty when all is well. */
  async listProblems(): Promise<ChannelProblem[]> {
    const response = await this.http.get<ApiEnvelope<ChannelProblem[]> | ChannelProblem[]>("/connect/health");
    return unwrapEnvelope(response.data);
  }

  /**
   * Read the live stream (Server-Sent Events) until the server ends it or
   * `signal` aborts. Not `EventSource`, which cannot send the Authorization
   * header. This way it also shares the token renewal of every other call.
   */
  async stream(signal: AbortSignal, on: ConnectStreamHandlers): Promise<void> {
    const response = await this.http.get<ReadableStream<Uint8Array>>("/connect/stream", {
      adapter: "fetch",
      responseType: "stream",
      signal
    });
    const reader = response.data.getReader();
    const cancel = () => void reader.cancel().catch(() => undefined);
    signal.addEventListener("abort", cancel);
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      while (!signal.aborted) {
        const { done, value } = await reader.read();
        if (done || signal.aborted) return;
        on.onActivity();
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const type = /^event: (.+)$/m.exec(frame)?.[1];
          const data = /^data: (.+)$/m.exec(frame)?.[1];
          if (type === "ready") on.onReady();
          else if (type === "message" && data) on.onMessage(JSON.parse(data) as ConnectMessageEvent);
          else if (type === "outbox" && data) on.onOutbox(JSON.parse(data) as ConnectOutboxEvent);
          else if (type === "avatar" && data) on.onAvatar(JSON.parse(data) as ConnectAvatarEvent);
          else if (type === "read" && data) on.onRead(JSON.parse(data) as ConnectReadEvent);
          else if (type === "linked" && data) on.onLinked(JSON.parse(data) as ConnectLinkedEvent);
        }
      }
    } finally {
      signal.removeEventListener("abort", cancel);
      cancel();
    }
  }
}

export const connectApi = new ConnectApiClient();
