import type { MessageRecord, ThreadSummary } from "@social-crm/api";
import { channelOf } from "./channels";

export type Text = { en: string; vi: string };
export type Copy = (value: Text) => string;

export function requestError(error: unknown, copy: Copy): string {
  const response = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (typeof response === "string") return response;
  if (response && typeof response === "object" && "message" in response) {
    const nested = (response as { message?: unknown }).message;
    if (typeof nested === "string") return nested;
  }
  if (Array.isArray(response)) return response.map(String).join(", ");
  return copy({
    en: "The server could not be reached. Check your internet and try again.",
    vi: "Chưa kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại."
  });
}

/** A placeholder display name the webhook sets before the real name is fetched. */
function isPlaceholderName(name: string) {
  return /^(Zalo|Facebook):\d+$/.test(name);
}

/** Nobody has said yet who this is. */
export const NOT_LINKED: Text = { en: "Not linked to a record", vi: "Chưa liên kết hồ sơ" };

export function threadTitle(thread: ThreadSummary, copy: Copy) {
  const display = thread.lead ? thread.lead.displayName : thread.displayName;
  if (display && !isPlaceholderName(display)) return display;
  return thread.lead?.fullName || display || copy({ en: `${channelOf(thread).label} contact`, vi: `Người dùng ${channelOf(thread).label}` });
}

export function threadSubtitle(thread: ThreadSummary, copy: Copy) {
  const title = threadTitle(thread, copy);
  const fullName = thread.lead?.fullName;
  return [
    channelOf(thread).name,
    !thread.lead ? copy(NOT_LINKED) : thread.lead.phone || copy({ en: "No phone number yet", vi: "Chưa có số điện thoại" }),
    fullName && fullName !== title ? fullName : null
  ]
    .filter(Boolean)
    .join(" · ");
}

/** One conversation next to the person's others. The name tells two on one channel apart. */
export function threadLabel(thread: { id: string; channel: string; displayName?: string | null }, all: Array<{ channel: string }>) {
  const { name } = channelOf(thread);
  if (all.filter((other) => other.channel === thread.channel).length < 2) return name;
  return `${name} · ${thread.displayName || thread.id.slice(0, 4)}`;
}

/** The person who already has the phone, when that is why the server refused. */
export function phoneOwner(error: unknown): { id: string; name: string | null; archived: boolean } | null {
  const reason = (error as { response?: { data?: { message?: { code?: string; lead?: { id: string; name: string | null; archived: boolean } } } } })?.response?.data?.message;
  return reason?.code === "phone_in_use" ? reason.lead ?? null : null;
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

const NON_TEXT_LABELS: Record<string, Text> = {
  image: { en: "Photo", vi: "Ảnh" },
  file: { en: "File", vi: "Tệp" },
  location: { en: "Location", vi: "Vị trí" },
  event: { en: "Event", vi: "Sự kiện" },
  sticker: { en: "Sticker", vi: "Nhãn dán" },
  gif: { en: "GIF", vi: "Ảnh GIF" },
  audio: { en: "Voice message", vi: "Tin nhắn thoại" },
  video: { en: "Video", vi: "Video" },
  link: { en: "Link", vi: "Liên kết" },
  contact: { en: "Contact card", vi: "Danh thiếp" }
};

export function nonTextLabel(type: string, copy: Copy) {
  const label = NON_TEXT_LABELS[type];
  return label ? copy(label) : type;
}

/**
 * What a photo, file or location is called, plus any text with it. The server
 * stores a placeholder such as "[Image]" or "[Sticker]" as the content.
 */
export function attachmentParts(message: MessageRecord, copy: Copy) {
  const content = message.content?.trim() ?? "";
  const placeholder = /^\[(\w+)\]\s*(.*)$/s.exec(content);
  const kind = placeholder ? placeholder[1]!.toLowerCase() : message.type;
  return { kind, label: nonTextLabel(kind, copy), detail: placeholder ? placeholder[2]! : content };
}

export function messagePreview(message: MessageRecord | null | undefined, copy: Copy) {
  if (!message) return copy({ en: "No messages yet", vi: "Chưa có tin nhắn" });
  const body = message.type === "text" ? message.content?.trim() || "" : attachmentParts(message, copy).label;
  return message.direction === "outbound" ? `Sao Mai: ${body}` : body;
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
const weekdayFormat = {
  en: new Intl.DateTimeFormat("en-GB", { weekday: "short" }),
  vi: new Intl.DateTimeFormat("vi-VN", { weekday: "short" })
};
const weekday = (date: Date, copy: Copy) => copy({ en: weekdayFormat.en.format(date), vi: weekdayFormat.vi.format(date) });
const yesterday: Text = { en: "Yesterday", vi: "Hôm qua" };

/** Thread list: 14:05 today, "Yesterday", weekday within a week, otherwise 13/12. */
export function listTime(value: string | null | undefined, copy: Copy) {
  const date = parse(value);
  if (!date) return "";
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY_MS);
  if (days <= 0) return timeFormat.format(date);
  if (days === 1) return copy(yesterday);
  if (days < 7) return weekday(date, copy);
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

export function dayLabel(value: string | null | undefined, copy: Copy) {
  const date = parse(value);
  if (!date) return "";
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY_MS);
  if (days <= 0) return copy({ en: "Today", vi: "Hôm nay" });
  if (days === 1) return copy(yesterday);
  return `${weekday(date, copy)}, ${longDateFormat.format(date)}`;
}
