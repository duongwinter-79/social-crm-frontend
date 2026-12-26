import type { ReactNode } from "react";
import type { MessageRecord } from "@social-crm/api";
import type { OutboxItem } from "@social-crm/api/connect";
import { useI18n } from "@/i18n";
import { Attachment } from "./attachment";
import type { ChannelInfo } from "./channels";
import { bubbleTime, dayKey, dayLabel, fullTime, messageTime, nonTextLabel, type Copy } from "./format";

/** A reply that is not a message yet: on its way, refused, or without a clear answer. */
export function OutgoingRow(props: {
  item: OutboxItem;
  channel: ChannelInfo;
  canAct: boolean;
  canRetry: boolean;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const { item } = props;
  const { copy } = useI18n();
  const failed = item.status === "failed";
  const unconfirmed = item.status === "unconfirmed";
  const { label, windowClosed } = props.channel;
  const error = item.error ?? "";
  return (
    <div className={`connect-row is-out ${failed || unconfirmed ? "is-unsent" : "is-pending"}`}>
      <div className="connect-outgoing">
        <div className="connect-bubble" title={fullTime(item.attemptedAt)}>
          <p>{item.text}</p>
          <span className="connect-bubble-meta">{failed || unconfirmed ? bubbleTime(item.attemptedAt) : copy({ en: "Sending…", vi: "Đang gửi…" })}</span>
        </div>
        {failed || unconfirmed ? (
          <div className={`connect-unsent-note${unconfirmed ? " is-unconfirmed" : ""}`}>
            <p role="alert">
              <strong>
                {failed ? copy({ en: "Not sent", vi: "Chưa gửi được" }) : copy({ en: "Not sure this was delivered", vi: "Chưa rõ khách đã nhận hay chưa" })}
              </strong>
              {failed
                ? windowClosed.pattern.test(error) ? copy(windowClosed.reason) : error
                : copy({
                    en: `Check the chat on ${label} before you send it again, so the customer doesn't get it twice.`,
                    vi: `Bạn xem lại cuộc trò chuyện trên ${label} trước khi gửi lại, để khách không nhận tin hai lần.`
                  })}
            </p>
            {props.canAct ? (
              <span className="connect-unsent-actions">
                <button type="button" onClick={props.onRetry} disabled={!props.canRetry}>
                  {failed ? copy({ en: "Try again", vi: "Thử lại" }) : copy({ en: "Send again", vi: "Gửi lại" })}
                </button>
                <button type="button" onClick={props.onRemove}>
                  {copy({ en: "Remove", vi: "Xóa" })}
                </button>
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function MessageRows(props: { messages: MessageRecord[]; channelLabel: string; copy: Copy }) {
  const { copy } = props;
  const rows: ReactNode[] = [];
  let previous: MessageRecord | null = null;
  let previousDay = "";
  const last = props.messages[props.messages.length - 1];
  for (const message of props.messages) {
    const sentAt = message.sentAt ?? message.createdAt;
    const day = dayKey(sentAt);
    const newDay = day !== previousDay;
    if (newDay) {
      rows.push(
        <div key={`day-${day}-${message.id}`} className="connect-day" role="separator">
          <span>{dayLabel(sentAt, copy)}</span>
        </div>
      );
    }
    if (message.type === "event") {
      rows.push(
        <p key={message.id} className="connect-event" data-message-id={message.id}>
          {message.content?.trim() || nonTextLabel("event", copy)} · {bubbleTime(sentAt)}
        </p>
      );
    } else {
      const outbound = message.direction === "outbound";
      const continued =
        !newDay &&
        previous !== null &&
        previous.type !== "event" &&
        previous.direction === message.direction &&
        Math.abs(messageTime(message) - messageTime(previous)) < 5 * 60_000;
      rows.push(
        <div key={message.id} data-message-id={message.id} className={`connect-row${outbound ? " is-out" : ""}${continued ? " is-cont" : ""}`}>
          <div className="connect-bubble" title={fullTime(sentAt)}>
            {message.type === "text" ? (
              <p>{message.content}</p>
            ) : (
              <Attachment message={message} channelLabel={props.channelLabel} />
            )}
            <span className="connect-bubble-meta">
              {bubbleTime(sentAt)}
              {outbound && message === last ? copy({ en: " · Sent", vi: " · Đã gửi" }) : ""}
            </span>
          </div>
        </div>
      );
    }
    previous = message;
    previousDay = day;
  }
  return <>{rows}</>;
}

export function MessagesSkeleton() {
  return (
    <div aria-hidden="true">
      {[62, 40, 75, 30, 55].map((width, i) => (
        <div key={i} className={`connect-row${i % 2 ? " is-out" : ""}`}>
          <span className="connect-skel connect-skel-bubble" style={{ width: `${width}%` }} />
        </div>
      ))}
    </div>
  );
}
