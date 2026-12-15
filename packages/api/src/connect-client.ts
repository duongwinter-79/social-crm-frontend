import { AuthenticatedHttp, unwrapEnvelope } from "./http";
import type { ApiEnvelope, MessageListResponse, MessageRecord, ThreadListResponse } from "./types";

export type ConnectChannel = "zalo" | "facebook";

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
}

export const connectApi = new ConnectApiClient();
