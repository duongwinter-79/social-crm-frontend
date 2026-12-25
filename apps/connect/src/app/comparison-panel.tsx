import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSessionStore } from "@social-crm/api/common";
import { connectApi, type ComparisonField } from "@social-crm/api/connect";
import { fieldLabel, inOrder, needsCheck, showValue } from "./comparison";
import { fullTime, requestError } from "./format";

const CHANNEL: Record<string, string> = { zalo: "Zalo", facebook: "Messenger" };

/** What the AI read in the chat, next to the CRM. Shows only: every change is made in the CRM. */
export function ComparisonPanel(props: { threadId: string; leadUrl: string; crmUrl: string }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // By person: some may only see part of a phone number.
  const username = useSessionStore((state) => state.user?.username);
  const comparison = useQuery({
    queryKey: ["connect-comparison", props.threadId, username],
    queryFn: () => connectApi.getComparison(props.threadId),
    enabled: open,
    staleTime: 0,
    refetchOnWindowFocus: true
  });
  const rows = inOrder(comparison.data?.fields ?? []);
  const waiting = comparison.data?.unreadByAi ?? 0;

  return (
    <>
      <button type="button" className="connect-crm-link" popoverTarget={id} aria-label="AI comparison">
        <span className="connect-crm-link-long">AI comparison</span>
        <span className="connect-crm-link-short">AI</span>
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        className="connect-quick connect-compare"
        role="dialog"
        aria-label="AI comparison"
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        <header className="connect-quick-head">
          <h3>AI comparison</h3>
          <button type="button" className="connect-quick-close" onClick={() => panel.current?.hidePopover()} aria-label="Close">
            ×
          </button>
        </header>

        {comparison.isLoading ? <p className="connect-quick-empty">Loading…</p> : null}
        {comparison.isError ? (
          <p className="connect-alert" role="alert">
            {requestError(comparison.error)}
          </p>
        ) : null}
        {waiting > 0 ? (
          <p className="connect-quick-empty">
            The AI has not read {waiting === 1 ? "1 message" : `${waiting} messages`} in this conversation yet.
          </p>
        ) : null}
        {comparison.isSuccess && rows.length === 0 ? (
          <p className="connect-quick-empty">The AI has found nothing clear enough to compare. Read the messages and fill in the lead yourself.</p>
        ) : null}

        <ul className="connect-compare-rows">
          {rows.map((row) => (
            <Row key={row.field} row={row} crmUrl={props.crmUrl} />
          ))}
        </ul>

        <footer className="connect-quick-actions">
          <a className="connect-crm-link" href={props.leadUrl} target="_blank" rel="noopener noreferrer">
            Open lead in CRM
          </a>
        </footer>
        <small>The AI can be wrong. This only compares: change or confirm the lead in the CRM.</small>
      </div>
    </>
  );
}

function Row({ row, crmUrl }: { row: ComparisonField; crmUrl: string }) {
  return (
    <li className={needsCheck(row) ? "is-check" : undefined}>
      <h4>{fieldLabel(row.field)}</h4>
      <dl>
        <dt>Chat</dt>
        <dd>
          <strong>{showValue(row.field, row.chat)}</strong>
          {row.confidence === "low" ? <span> · AI is not sure</span> : null}
        </dd>
        <dt>CRM</dt>
        <dd>
          {showValue(row.field, row.file)}
          {row.state === "missing" ? null : <span> · {row.confirmed ? "verified" : "not verified"}</span>}
        </dd>
      </dl>
      {row.lines.map((line) => (
        <blockquote key={line.messageId}>
          {line.text}
          <footer>
            {line.here ? "" : `${CHANNEL[line.channel] ?? line.channel} · `}
            {fullTime(line.sentAt)}
          </footer>
        </blockquote>
      ))}
      {row.lines.length === 0 ? <p>No single message says this word for word. Check the conversation.</p> : null}
      {row.duplicateLeadId ? (
        <p className="is-warning">
          <a href={`${crmUrl}/leads/${row.duplicateLeadId}`} target="_blank" rel="noopener noreferrer">
            Another lead
          </a>{" "}
          has this number. Check for a duplicate before changing it.
        </p>
      ) : null}
      {row.earlier.length > 0 ? (
        <p className="is-warning">
          This person's chats also gave: {row.earlier.map((value) => showValue(row.field, value)).join("; ")}. Ask the candidate again.
        </p>
      ) : null}
      {row.state === "same" && !needsCheck(row) ? <p>Already matches the CRM.</p> : null}
      {row.state === "different" && row.earlier.length === 0 ? <p className="is-warning">The CRM says something else. Ask the candidate which is right.</p> : null}
    </li>
  );
}
