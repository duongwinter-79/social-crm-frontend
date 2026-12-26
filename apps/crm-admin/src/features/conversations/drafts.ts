/**
 * Replies being typed, per conversation, so looking at another chat or at the
 * lead does not lose them. In memory only: they can hold a customer's details.
 */
const drafts = new Map<string, string>();

export const readDraft = (threadId: string) => drafts.get(threadId) ?? "";

export function keepDraft(threadId: string, text: string) {
  if (text.trim()) drafts.set(threadId, text);
  else drafts.delete(threadId);
}

export const clearDrafts = () => drafts.clear();
