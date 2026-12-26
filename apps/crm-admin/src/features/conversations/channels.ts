import type { ConnectChannel } from "@social-crm/api/connect";
import type { Text } from "./format";

export interface ChannelInfo {
  id: ConnectChannel;
  /** The platform, in a sentence. */
  label: string;
  /** Our account on it, in lists and buttons. */
  name: string;
  textMaxLength: number;
  /** When the platform still delivers a reply. Shown under the reply box. */
  replyWindow: Text;
  /** The platform's own wording when that time has passed, and ours for staff. */
  windowClosed: { pattern: RegExp; reason: Text };
}

export const CHANNELS: Record<ConnectChannel, ChannelInfo> = {
  zalo: {
    id: "zalo",
    label: "Zalo",
    name: "Zalo OA",
    textMaxLength: 2000,
    replyWindow: {
      en: "Zalo only delivers to people who messaged the OA in the last 7 days.",
      vi: "Zalo chỉ gửi được cho người đã nhắn cho OA trong 7 ngày gần đây."
    },
    windowClosed: {
      pattern: /7 days|not interacted/i,
      reason: {
        en: "It has been more than 7 days since this person last wrote, so Zalo won't deliver it. You can reply once they write again.",
        vi: "Đã hơn 7 ngày kể từ tin nhắn gần nhất của người này nên Zalo không cho gửi. Bạn có thể trả lời khi họ nhắn lại."
      }
    }
  },
  facebook: {
    id: "facebook",
    label: "Facebook",
    name: "Facebook",
    textMaxLength: 2000,
    replyWindow: {
      en: "Facebook only delivers within 24 hours of the person's last message.",
      vi: "Facebook chỉ cho gửi trong vòng 24 giờ kể từ tin nhắn gần nhất của khách."
    },
    windowClosed: {
      pattern: /outside of allowed window/i,
      reason: {
        en: "It has been more than 24 hours since this person last wrote, so Facebook won't deliver it. You can reply once they write again.",
        vi: "Đã hơn 24 giờ kể từ tin nhắn gần nhất của người này nên Facebook không cho gửi. Bạn có thể trả lời khi họ nhắn lại."
      }
    }
  }
};

export function channelOf(thread: { channel: string }): ChannelInfo {
  return thread.channel === "facebook" ? CHANNELS.facebook : CHANNELS.zalo;
}
