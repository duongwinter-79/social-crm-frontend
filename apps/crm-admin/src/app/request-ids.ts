import { useState } from "react";

/**
 * The same id for the same content until it is done. Trying again after a lost
 * answer is then recognised by the server and does not record it twice.
 */
export function requestIds(create: () => string = () => crypto.randomUUID()) {
  let last: { content: string; id: string } | null = null;
  return {
    idFor(content: unknown) {
      const text = JSON.stringify(content);
      if (last?.content !== text) last = { content: text, id: create() };
      return last.id;
    },
    done() {
      last = null;
    }
  };
}

export const useRequestIds = () => useState(() => requestIds())[0];

export const errorStatus = (error: unknown) => (error as { response?: { status?: number } } | null)?.response?.status;
