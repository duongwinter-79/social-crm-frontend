import { useId, useRef } from "react";
import type { MessageRecord, ThreadSummary } from "@social-crm/api/common";
import { useI18n } from "@/i18n";
import { fullTime, messagePreview, type Copy } from "./format";

const RAW_MESSAGES = 20;

const analyzeStatus: Record<string, { en: string; vi: string }> = {
  pending: { en: "Waiting", vi: "Chờ xử lý" },
  analyzing: { en: "Reading", vi: "Đang phân tích" },
  completed: { en: "Done", vi: "Đã phân tích" },
  needs_phone: { en: "Needs a phone number", vi: "Thiếu số điện thoại" }
};

/** For admins looking into a problem: what the AI and the webhooks stored for this conversation. */
export function TechnicalDetails(props: { thread: ThreadSummary; messages: MessageRecord[] }) {
  const { thread } = props;
  const { copy } = useI18n();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const title = copy({ en: "Technical details", vi: "Chi tiết kỹ thuật" });
  const status = analyzeStatus[thread.analyzeStatus];
  const raw = props.messages.filter((message) => message.rawPayload).slice(-RAW_MESSAGES).reverse();

  return (
    <>
      <button type="button" className="connect-crm-link connect-technical" popoverTarget={id} aria-label={title} title={title}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" />
        </svg>
      </button>
      <div ref={panel} id={id} popover="auto" className="connect-quick connect-compare" role="dialog" aria-label={title}>
        <header className="connect-quick-head">
          <h3>{title}</h3>
          <button
            type="button"
            className="connect-quick-close"
            onClick={() => panel.current?.hidePopover()}
            aria-label={copy({ en: "Close", vi: "Đóng" })}
          >
            ×
          </button>
        </header>
        <dl className="connect-technical-list">
          <dt>{copy({ en: "AI analysis", vi: "AI phân tích" })}</dt>
          <dd>{status ? copy(status) : thread.analyzeStatus}</dd>
          <dt>{copy({ en: "Messages waiting for the AI", vi: "Tin nhắn chờ AI đọc" })}</dt>
          <dd>{thread.unscannedTextCount}</dd>
          <dt>{copy({ en: "User ID on the channel", vi: "Mã người dùng trên kênh" })}</dt>
          <dd>{thread.externalId || "—"}</dd>
        </dl>
        <Fields title={copy({ en: "Read by the AI", vi: "Dữ liệu AI trích xuất" })} data={thread.lead?.aiExtractedData} copy={copy} />
        <Fields title={copy({ en: "Verified", vi: "Dữ liệu đã xác minh" })} data={thread.lead?.verifiedProfileData} copy={copy} />
        <h4>{copy({ en: "Raw webhook data", vi: "Dữ liệu webhook gốc" })}</h4>
        {raw.length === 0 ? <p className="connect-quick-empty">{copy({ en: "None.", vi: "Chưa có." })}</p> : null}
        {raw.map((message) => (
          <details key={message.id}>
            <summary>
              {fullTime(message.sentAt ?? message.createdAt)} · {messagePreview(message, copy)}
            </summary>
            <pre>{JSON.stringify(message.rawPayload, null, 2)}</pre>
          </details>
        ))}
      </div>
    </>
  );
}

function Fields(props: { title: string; data?: Record<string, unknown> | null; copy: Copy }) {
  const { formatFieldLabel, formatFieldValue, formatConfidence, formatExtractionSourceSummary } = useI18n();
  const entries = Object.entries(props.data ?? {}).filter(([, value]) => value !== null && value !== undefined && value !== "");

  function show(key: string, value: unknown) {
    if (typeof value === "string") {
      if (key === "confidence") return formatConfidence(value);
      if (key === "source") return formatExtractionSourceSummary(value);
      if (key === "extractedAt") return fullTime(value) || value;
    }
    return formatFieldValue(key, value);
  }

  return (
    <>
      <h4>{props.title}</h4>
      {entries.length ? (
        <dl className="connect-technical-list">
          {entries.map(([key, value]) => (
            <div key={key}>
              <dt>{formatFieldLabel(key)}</dt>
              <dd>{show(key, value)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="connect-quick-empty">{props.copy({ en: "None.", vi: "Chưa có." })}</p>
      )}
    </>
  );
}
