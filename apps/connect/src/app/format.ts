import type { MessageRecord, ThreadSummary } from "@social-crm/api/common";
import { channelOf } from "./channels";

export function requestError(error: unknown): string {
  const response = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (typeof response === "string") return response;
  if (response && typeof response === "object" && "message" in response) {
    const nested = (response as { message?: unknown }).message;
    if (typeof nested === "string") return nested;
  }
  if (Array.isArray(response)) return response.map(String).join(", ");
  return "Connect could not reach the server. Check your internet and try again.";
}

/** A placeholder display name the webhook sets before the real name is fetched. */
function isPlaceholderName(name: string) {
  return /^(Zalo|Facebook):\d+$/.test(name);
}

export function threadTitle(thread: ThreadSummary) {
  const display = thread.lead?.displayName;
  if (display && !isPlaceholderName(display)) return display;
  return thread.lead?.fullName || display || `${channelOf(thread).label} contact`;
}

export function threadSubtitle(thread: ThreadSummary) {
  const title = threadTitle(thread);
  const fullName = thread.lead?.fullName;
  const parts = [thread.lead?.phone, fullName && fullName !== title ? fullName : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : "No phone number yet";
}

export function initials(name: string) {
  const words = name
    .replace(/[^\p{L}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "?";
  // Vietnamese names put the given name last: "Nguyễn Thị Hồng Nhung" → "HN".
  const picked = words.length === 1 ? [words[0]] : words.slice(-2);
  return picked.map((word) => word[0]!.toUpperCase()).join("");
}

/** Stable avatar colour per thread, so the list is easier to scan. */
export function avatarTone(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return `tone-${Math.abs(hash) % 6}`;
}

const NON_TEXT_LABELS: Record<string, string> = {
  image: "Photo",
  file: "File",
  location: "Location",
  event: "Event",
  sticker: "Sticker",
  gif: "GIF",
  audio: "Voice message",
  video: "Video",
  link: "Link",
  contact: "Contact card"
};

export function nonTextLabel(type: string) {
  return NON_TEXT_LABELS[type] ?? type;
}

/**
 * What a photo, file or location is called, plus any text with it. The server
 * stores a placeholder such as "[Image]" or "[Sticker]" as the content.
 */
export function attachmentParts(message: MessageRecord) {
  const content = message.content?.trim() ?? "";
  const placeholder = /^\[(\w+)\]\s*(.*)$/s.exec(content);
  if (!placeholder) return { label: nonTextLabel(message.type), detail: content };
  return { label: nonTextLabel(placeholder[1]!.toLowerCase()), detail: placeholder[2]! };
}

export function messagePreview(message: MessageRecord | null | undefined) {
  if (!message) return "No messages yet";
  const body = message.type === "text" ? message.content?.trim() || "" : attachmentParts(message).label;
  return message.direction === "outbound" ? `You: ${body}` : body;
}

/** When a message was sent, in milliseconds. Older servers only know when it was stored. */
export function messageTime(message: MessageRecord) {
  return new Date(message.sentAt ?? message.createdAt ?? 0).getTime();
}

function parse(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

const DAY_MS = 86_400_000;
const timeFormat = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });
const shortDateFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" });
const longDateFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short" });

/** Thread list: 14:05 today, "Yesterday", weekday within a week, otherwise 13/12. */
export function listTime(value?: string | null) {
  const date = parse(value);
  if (!date) return "";
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY_MS);
  if (days <= 0) return timeFormat.format(date);
  if (days === 1) return "Yesterday";
  if (days < 7) return weekdayFormat.format(date);
  return shortDateFormat.format(date);
}

export function bubbleTime(value?: string | null) {
  const date = parse(value);
  return date ? timeFormat.format(date) : "";
}

export function fullTime(value?: string | null) {
  const date = parse(value);
  return date ? `${longDateFormat.format(date)} ${timeFormat.format(date)}` : "";
}

export function dayKey(value?: string | null) {
  const date = parse(value);
  return date ? String(startOfDay(date)) : "";
}

export function dayLabel(value?: string | null) {
  const date = parse(value);
  if (!date) return "";
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY_MS);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${weekdayFormat.format(date)}, ${longDateFormat.format(date)}`;
}
