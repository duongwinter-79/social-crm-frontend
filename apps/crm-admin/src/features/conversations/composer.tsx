import { FormEvent, KeyboardEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useImeSafeInput } from "@social-crm/ui";
import { useI18n } from "@/i18n";
import { keepDraft, readDraft } from "./drafts";
import { FileHelp } from "./file-help";
import { addToDraft } from "./quick-replies";
import { QuickRepliesPanel } from "./quick-replies-panel";

/** Show the character counter for the last stretch before the limit. */
const COUNTER_LAST = 500;

export function Composer(props: {
  threadId: string;
  channelLabel: string;
  maxLength: number;
  replyWindow: string;
  sending: boolean;
  onSend: (text: string) => void;
}) {
  const { copy } = useI18n();
  const [draft, setDraft] = useState(() => readDraft(props.threadId));
  const quickId = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const ime = useImeSafeInput<HTMLTextAreaElement>(draft, (event) => setDraft(event.target.value));
  const touch = useMemo(() => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches, []);
  const text = draft.trim();
  const canSend = text.length > 0 && !props.sending;

  useEffect(() => keepDraft(props.threadId, draft), [props.threadId, draft]);

  // Grow with the text up to the CSS max-height, then scroll inside.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [ime.value]);

  useEffect(() => {
    if (!touch) area.current?.focus();
  }, [touch]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!canSend) return;
    // The text moves to the conversation, which also shows it if the send fails.
    setDraft("");
    area.current?.focus();
    props.onSend(text);
  }

  /** Add to what is already typed, and leave sending to the person. */
  function insert(note: string) {
    setDraft((current) => (current.trim() ? `${current.trimEnd()}\n${note}` : note).slice(0, props.maxLength));
    area.current?.focus();
  }

  /** A ready-made reply goes in whole or not at all. */
  function insertReply(body: string) {
    const next = addToDraft(draft, body, props.maxLength);
    if (next === null) return false;
    setDraft(next);
    area.current?.focus();
    return true;
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends on desktop. Never while an IME (Vietnamese Telex/VNI) is composing,
    // and never on touch keyboards, where Enter is the only way to add a line.
    if (event.key !== "Enter" || event.shiftKey || touch) return;
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    submit();
  }

  return (
    <>
    <form className="connect-composer" onSubmit={submit}>
      <div className="connect-composer-tools">
        <button type="button" className="connect-crm-link" popoverTarget={quickId}>
          {copy({ en: "Quick replies", vi: "Tin nhắn nhanh" })}
        </button>
        <FileHelp channelLabel={props.channelLabel} onInsert={insert} />
      </div>
      <div className="connect-composer-box">
        <textarea
          ref={area}
          rows={1}
          maxLength={props.maxLength}
          value={ime.value}
          onChange={ime.onChange}
          onCompositionStart={ime.onCompositionStart}
          onCompositionEnd={ime.onCompositionEnd}
          onKeyDown={onKeyDown}
          placeholder={copy({ en: `Reply on ${props.channelLabel}…`, vi: `Trả lời trên ${props.channelLabel}…` })}
          aria-label={copy({ en: `Reply on ${props.channelLabel}`, vi: `Trả lời trên ${props.channelLabel}` })}
        />
        <button type="submit" className="connect-send" disabled={!canSend}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3.1 2.3a.75.75 0 0 0-1.02.9l1.95 6.05H11a.75.75 0 0 1 0 1.5H4.03l-1.95 6.05a.75.75 0 0 0 1.02.9l15-7a.75.75 0 0 0 0-1.36l-15-7Z" />
          </svg>
          {copy({ en: "Send", vi: "Gửi" })}
        </button>
      </div>
      <div className="connect-composer-hint">
        <span>
          {touch ? "" : `${copy({ en: "Enter to send · Shift+Enter for a new line", vi: "Enter để gửi · Shift+Enter để xuống dòng" })} · `}
          {props.replyWindow}
        </span>
        {draft.length >= props.maxLength - COUNTER_LAST ? (
          <span className={draft.length >= props.maxLength ? "is-limit" : undefined}>
            {draft.length}/{props.maxLength}
          </span>
        ) : null}
      </div>
    </form>
    <QuickRepliesPanel id={quickId} draft={draft} onInsert={insertReply} />
    </>
  );
}
