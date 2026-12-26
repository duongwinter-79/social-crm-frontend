import type { QuickReply } from "@social-crm/api/connect";

export const TITLE_MAX = 70;
export const BODY_MAX = 1500;

/** "Hẹn gọi lại" is also found by typing "hen goi lai". */
function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

export function findReplies(replies: QuickReply[], search: string, archived: boolean) {
  const words = fold(search).split(/\s+/).filter(Boolean);
  return replies.filter((reply) => {
    if (reply.archived !== archived) return false;
    const text = fold(`${reply.title} ${reply.body}`);
    return words.every((word) => text.includes(word));
  });
}

/** The draft with the reply added below it, or null when that is too long to send. */
export function addToDraft(draft: string, body: string, maxLength: number) {
  const next = draft.trim() ? `${draft.trimEnd()}\n${body}` : body;
  return next.length > maxLength ? null : next;
}
