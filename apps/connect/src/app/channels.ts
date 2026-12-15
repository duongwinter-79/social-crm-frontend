import type { ConnectChannel } from "@social-crm/api/connect";

export interface ChannelInfo {
  id: ConnectChannel;
  label: string;
  textMaxLength: number;
  /** When the platform still delivers a reply. Shown under the composer. */
  replyWindow: string;
  /** The platform's own wording when that time has passed, and ours for staff. */
  windowClosed: { pattern: RegExp; reason: string };
  sender: string;
}

export const CHANNELS: Record<ConnectChannel, ChannelInfo> = {
  zalo: {
    id: "zalo",
    label: "Zalo",
    textMaxLength: 2000,
    replyWindow: "Zalo only delivers to people who messaged the OA in the last 7 days.",
    windowClosed: {
      pattern: /7 days|not interacted/i,
      reason: "It has been more than 7 days since this person last wrote, so Zalo won't deliver it. You can reply once they write again."
    },
    sender: "Replies go out from the same Zalo Official Account the CRM uses."
  },
  facebook: {
    id: "facebook",
    label: "Facebook",
    textMaxLength: 2000,
    replyWindow: "Facebook only delivers within 24 hours of the person's last message.",
    windowClosed: {
      pattern: /outside of allowed window/i,
      reason: "It has been more than 24 hours since this person last wrote, so Facebook won't deliver it. You can reply once they write again."
    },
    sender: "Replies go out from the Facebook Page."
  }
};

export function channelOf(thread: { channel: string }): ChannelInfo {
  return thread.channel === "facebook" ? CHANNELS.facebook : CHANNELS.zalo;
}
