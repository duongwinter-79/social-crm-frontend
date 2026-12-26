import { useEffect, useState } from "react";
import type { ConnectMessageEvent } from "@social-crm/api/connect";
import type { ThreadSummary } from "@social-crm/api/common";
import { CHANNELS } from "./channels";
import { messagePreview, threadTitle, type Copy } from "./format";

const MUTED_KEY = "connect-notifications-off";

export type NotificationState = "unsupported" | "ask" | "blocked" | "on" | "off";

/** Phone browsers only allow notifications from an installed app. */
const supported = () => "Notification" in window && !/Android|iPhone|iPad/i.test(navigator.userAgent);

function readState(): NotificationState {
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission === "default") return "ask";
  return localStorage.getItem(MUTED_KEY) ? "off" : "on";
}

/** One per conversation, so ten messages from one person do not fill the screen. */
const shown = new Map<string, Notification>();

export function useNotifications() {
  const [state, setState] = useState(readState);

  // The setting can change in the browser's own menu or in another tab.
  useEffect(() => {
    const refresh = () => setState(readState());
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  async function toggle() {
    if (state === "ask") await Notification.requestPermission();
    else if (state === "on") localStorage.setItem(MUTED_KEY, "1");
    else if (state === "off") localStorage.removeItem(MUTED_KEY);
    setState(readState());
  }

  return { state, toggle };
}

/** Only while they are in another tab or program, and want them. */
export const wantsNotification = () => !document.hasFocus() && readState() === "on";

/** Tell the person about a customer message. */
export function notifyMessage(
  { channel, threadId, message }: ConnectMessageEvent,
  thread: ThreadSummary | undefined,
  copy: Copy,
  onOpen: () => void
) {
  const { label } = CHANNELS[channel];
  const notification = new Notification(thread ? `${threadTitle(thread, copy)} · ${label}` : copy({ en: `New message on ${label}`, vi: `Tin nhắn mới trên ${label}` }), {
    body: messagePreview(message, copy),
    icon: "/sao-mai-logo.png",
    // Also keeps several open tabs from each showing the same message.
    tag: `connect-${threadId}`
  });
  notification.onclick = () => {
    window.focus();
    notification.close();
    onOpen();
  };
  shown.set(threadId, notification);
}

/** The conversation was read, here or elsewhere. */
export function clearNotification(threadId: string) {
  shown.get(threadId)?.close();
  shown.delete(threadId);
}
