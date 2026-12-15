import type { ConnectChannel } from "@social-crm/api/connect";

interface ChannelInfo {
  id: ConnectChannel;
  label: string;
  textMaxLength: number;
  /** When the platform still delivers a reply. Shown under the composer. */
  replyWindow: string;
  sender: string;
}

export const CHANNELS: Record<ConnectChannel, ChannelInfo> = {
  zalo: {
    id: "zalo",
    label: "Zalo",
    textMaxLength: 2000,
    replyWindow: "Zalo only delivers to people who messaged the OA in the last 7 days.",
    sender: "Replies go out from the same Zalo Official Account the CRM uses."
  },
  facebook: {
    id: "facebook",
    label: "Facebook",
    textMaxLength: 2000,
    replyWindow: "Facebook only delivers within 24 hours of the person's last message.",
    sender: "Replies go out from the Facebook Page."
  }
};

export function channelOf(thread: { channel: string }): ChannelInfo {
  return thread.channel === "facebook" ? CHANNELS.facebook : CHANNELS.zalo;
}
