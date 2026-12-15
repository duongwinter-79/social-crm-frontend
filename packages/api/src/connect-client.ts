import { AuthenticatedHttp, unwrapEnvelope } from "./http";
import type { ApiEnvelope, MessageListResponse, MessageRecord, ThreadListResponse } from "./types";

export type ConnectChannel = "zalo" | "facebook";

/** A message the server has just stored, in either direction. */
export interface ConnectMessageEvent {
  channel: ConnectChannel;
  threadId: string;
  message: MessageRecord;
}

export interface ConnectStreamHandlers {
  /** The server is now sending live events. */
  onReady: () => void;
  onMessage: (event: ConnectMessageEvent) => void;
  /** Anything arrived, including the server's keep-alive pings. */
  onActivity: () => void;
}

/**
 * HTTP client for the Sao Mai Connect app. It shares login and token refresh with the
 * CRM client, and it does not import CRM hooks.
 */
export class ConnectApiClient extends AuthenticatedHttp {
  async listThreads(params: { channel: ConnectChannel; offset: number; limit: number; search?: string }) {
    const response = await this.http.get<ApiEnvelope<ThreadListResponse> | ThreadListResponse>("/connect/threads", {
      params
    });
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
    input: { threadId: string; text: string }
  ): Promise<{ ok: boolean; messageId: string; message: MessageRecord }> {
    const response = await this.http.post<
      ApiEnvelope<{ ok: boolean; messageId: string; message: MessageRecord }> | { ok: boolean; messageId: string; message: MessageRecord }
    >(`/connect/${channel}/send`, input);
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
        }
      }
    } finally {
      signal.removeEventListener("abort", cancel);
      cancel();
    }
  }
}

export const connectApi = new ConnectApiClient();
