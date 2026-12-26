import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useSessionStore } from "@social-crm/api/common";
import { connectApi, type ComparisonField } from "@social-crm/api/connect";
import type { NavigationReturnState } from "@/app/navigation-state";
import { useI18n } from "@/i18n";
import { fieldLabel, inOrder, needsCheck, showValue } from "./comparison";
import { fullTime, requestError, type Copy } from "./format";
import { liveQuery } from "./queries";

const CHANNEL: Record<string, string> = { zalo: "Zalo", facebook: "Facebook" };

/** What the AI read in the chat, next to the lead. Shows only: every change is made on the lead. */
export function ComparisonPanel(props: { threadId: string; leadId: string; returnState: NavigationReturnState }) {
  const { copy } = useI18n();
  const title = copy({ en: "AI comparison", vi: "Đối chiếu AI" });
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // By person: some may only see part of a phone number.
  const username = useSessionStore((state) => state.user?.username);
  const comparison = useQuery({
    ...liveQuery,
    queryKey: ["connect-comparison", props.threadId, username],
    queryFn: () => connectApi.getComparison(props.threadId),
    enabled: open,
    staleTime: 0
  });
  const rows = inOrder(comparison.data?.fields ?? []);
  const waiting = comparison.data?.unreadByAi ?? 0;

  return (
    <>
      <button type="button" className="connect-crm-link" popoverTarget={id} aria-label={title}>
        <span className="connect-crm-link-long">{title}</span>
        <span className="connect-crm-link-short">AI</span>
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        className="connect-quick connect-compare"
        role="dialog"
        aria-label={title}
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        <header className="connect-quick-head">
          <h3>{title}</h3>
          <button type="button" className="connect-quick-close" onClick={() => panel.current?.hidePopover()} aria-label={copy({ en: "Close", vi: "Đóng" })}>
            ×
          </button>
        </header>

        {comparison.isLoading ? <p className="connect-quick-empty">{copy({ en: "Loading…", vi: "Đang tải…" })}</p> : null}
        {comparison.isError ? (
          <p className="connect-alert" role="alert">
            {requestError(comparison.error, copy)}
          </p>
        ) : null}
        {waiting > 0 ? (
          <p className="connect-quick-empty">
            {copy({
              en: `The AI has not read ${waiting === 1 ? "1 message" : `${waiting} messages`} in this conversation yet.`,
              vi: `Còn ${waiting} tin nhắn trong cuộc trò chuyện này AI chưa đọc.`
            })}
          </p>
        ) : null}
        {comparison.isSuccess && rows.length === 0 ? (
          <p className="connect-quick-empty">
            {copy({
              en: "The AI has found nothing clear enough to compare. Read the messages and fill in the lead yourself.",
              vi: "AI chưa tìm thấy thông tin nào đủ rõ để đối chiếu. Bạn đọc tin nhắn và tự điền vào hồ sơ nhé."
            })}
          </p>
        ) : null}

        <ul className="connect-compare-rows">
          {rows.map((row) => (
            <Row key={row.field} row={row} copy={copy} returnState={props.returnState} />
          ))}
        </ul>

        <footer className="connect-quick-actions">
          <Link className="connect-crm-link" to={`/leads/${props.leadId}`} state={props.returnState}>
            {copy({ en: "Open lead", vi: "Mở hồ sơ" })}
          </Link>
        </footer>
        <small>
          {copy({
            en: "The AI can be wrong. This only compares: change or confirm the values on the lead.",
            vi: "AI có thể sai. Bảng này chỉ để đối chiếu, bạn sửa hoặc xác nhận thông tin trong hồ sơ."
          })}
        </small>
      </div>
    </>
  );
}

function Row({ row, copy, returnState }: { row: ComparisonField; copy: Copy; returnState: NavigationReturnState }) {
  return (
    <li className={needsCheck(row) ? "is-check" : undefined}>
      <h4>{fieldLabel(row.field, copy)}</h4>
      <dl>
        <dt>{copy({ en: "Chat", vi: "Tin nhắn" })}</dt>
        <dd>
          <strong>{showValue(row.field, row.chat, copy)}</strong>
          {row.confidence === "low" ? <span> · {copy({ en: "AI is not sure", vi: "AI chưa chắc chắn" })}</span> : null}
        </dd>
        <dt>{copy({ en: "Lead", vi: "Hồ sơ" })}</dt>
        <dd>
          {showValue(row.field, row.file, copy)}
          {row.state === "missing" ? null : <span> · {row.confirmed ? copy({ en: "verified", vi: "đã xác minh" }) : copy({ en: "not verified", vi: "chưa xác minh" })}</span>}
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
      {row.lines.length === 0 ? (
        <p>
          {copy({
            en: "No single message says this word for word. Check the conversation.",
            vi: "Không có tin nhắn nào ghi đúng nguyên văn thông tin này. Bạn xem lại cuộc trò chuyện nhé."
          })}
        </p>
      ) : null}
      {row.duplicateLeadId ? (
        <p className="is-warning">
          <Link to={`/leads/${row.duplicateLeadId}`} state={returnState}>
            {copy({ en: "Another lead", vi: "Một hồ sơ khác" })}
          </Link>{" "}
          {copy({
            en: "has this number. Check for a duplicate before changing it.",
            vi: "đã có số điện thoại này. Bạn kiểm tra xem có trùng hồ sơ không trước khi sửa."
          })}
        </p>
      ) : null}
      {row.earlier.length > 0 ? (
        <p className="is-warning">
          {copy({ en: "This person's chats also gave:", vi: "Tin nhắn của người này còn ghi:" })}{" "}
          {row.earlier.map((value) => showValue(row.field, value, copy)).join("; ")}.{" "}
          {copy({ en: "Ask the candidate again.", vi: "Bạn nên hỏi lại ứng viên." })}
        </p>
      ) : null}
      {row.state === "same" && !needsCheck(row) ? <p>{copy({ en: "Already matches the lead.", vi: "Đã khớp với hồ sơ." })}</p> : null}
      {row.state === "different" && row.earlier.length === 0 ? (
        <p className="is-warning">
          {copy({
            en: "The lead says something else. Ask the candidate which is right.",
            vi: "Hồ sơ đang ghi khác. Bạn hỏi lại ứng viên xem thông tin nào đúng."
          })}
        </p>
      ) : null}
    </li>
  );
}
