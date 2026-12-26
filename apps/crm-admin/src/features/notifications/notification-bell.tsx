import { reviewTopic } from "../reviews/reviews";
import { useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useNotificationsQuery, type NotificationGroup, type NotificationItem, type NotificationKind } from "@social-crm/api";
import { useLiveInbox } from "@/features/conversations/live-inbox";
import { useI18n } from "@/i18n";
import "./notification-bell.css";

/** Rows shown before "Show more". */
const FIRST_ROWS = 3;

type Copy = (value: { en: string; vi: string }) => string;

const titles: Record<NotificationKind, { en: string; vi: string }> = {
  departure_due: { en: "Confirm departure", vi: "Cần xác nhận đã xuất cảnh" },
  departure_soon: { en: "Departing in the next 7 days", vi: "Xuất cảnh trong 7 ngày tới" },
  departure_correction: { en: "Departure corrections to decide", vi: "Đính chính xuất cảnh chờ duyệt" },
  issue_due: { en: "Issues due today or earlier", vi: "Vướng mắc đến hạn xử lý" },
  care_due: { en: "People abroad to contact", vi: "Đến hẹn liên hệ sau xuất cảnh" },
  interview_result: { en: "Interview result missing", vi: "Chưa có kết quả phỏng vấn" },
  criteria_changed: { en: "Criteria changed, check again", vi: "Tiêu chí đã thay đổi, cần đối chiếu lại" },
  exception_response: { en: "Exceptions waiting for the factory's answer", vi: "Ngoại lệ chờ phản hồi của nhà máy" },
  exception_decision: { en: "Exceptions to decide", vi: "Ngoại lệ chờ duyệt" },
  exception_answered: { en: "Exceptions answered", vi: "Ngoại lệ đã có kết quả" },
  receipt_pending: { en: "Receipts to confirm", vi: "Khoản thu chờ xác nhận" },
  slot_waiting: { en: "Passed the interview, waiting for a slot", vi: "Đạt phỏng vấn, chờ phân suất" },
  documents_expiring: { en: "Documents expired or expiring in 7 days", vi: "Giấy tờ đã hoặc sắp hết hạn trong 7 ngày" }
};

/** 2026-12-25 → 25/12/2026 */
const showDate = (date: string) => date.split("-").reverse().join("/");

function itemNote(kind: NotificationKind, item: NotificationItem, copy: Copy, formatDocumentType: (value: string) => string) {
  const date = showDate(item.date);
  if (kind === "interview_result" || kind === "slot_waiting") return [copy({ en: `Interview on ${date}`, vi: `Phỏng vấn ngày ${date}` }), item.detail].filter(Boolean).join(" · ");
  if (kind === "criteria_changed") return [item.detail, copy({ en: `updated on ${date}`, vi: `cập nhật ngày ${date}` })].filter(Boolean).join(" · ");
  if (kind.startsWith("exception_")) {
    return [item.detail, copy({ en: `since ${date}`, vi: `từ ngày ${date}` }), item.count > 1 ? copy({ en: `${item.count} criteria`, vi: `${item.count} tiêu chí` }) : null].filter(Boolean).join(" · ");
  }
  if (kind === "receipt_pending") {
    return [item.detail, copy({ en: `recorded on ${date}`, vi: `ghi ngày ${date}` }), item.count > 1 ? copy({ en: `${item.count} receipts`, vi: `${item.count} khoản` }) : null].filter(Boolean).join(" · ");
  }
  if (kind === "documents_expiring") {
    const more = item.count - 1;
    return [
      item.detail ? formatDocumentType(item.detail) : null,
      copy({ en: `valid until ${date}`, vi: `hạn đến ${date}` }),
      more > 0 ? copy({ en: `and ${more} more`, vi: `và ${more} giấy tờ khác` }) : null
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (kind === "departure_correction") return copy({ en: `Asked by ${item.detail} on ${date}`, vi: `${item.detail} gửi yêu cầu ngày ${date}` });
  if (kind === "care_due") return [copy({ en: `Next contact ${date}`, vi: `Hẹn liên hệ ngày ${date}` }), item.detail].filter(Boolean).join(" · ");
  if (kind === "issue_due") return `${copy(reviewTopic(item.detail ?? ""))} · ${copy({ en: `due ${date}`, vi: `hạn xử lý ${date}` })}`;
  return copy({ en: `Departure date ${date}`, vi: `Ngày xuất cảnh ${date}` });
}

/** Work that needs attention now. An item leaves the list once the work is done. */
export function NotificationBell() {
  const { copy } = useI18n();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const query = useNotificationsQuery();
  const groups = query.data?.groups ?? [];
  const { unread } = useLiveInbox();
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  const close = () => panel.current?.hidePopover();

  const unreadText = copy({
    en: `${unread} unread ${unread === 1 ? "conversation" : "conversations"}`,
    vi: `${unread} hội thoại chưa đọc`
  });

  return (
    <>
      <button
        type="button"
        className="admin-bell"
        popoverTarget={id}
        aria-label={
          total
            ? copy({ en: `Notifications, ${total} to handle`, vi: `Thông báo, ${total} việc cần xử lý` })
            : copy({ en: "Notifications", vi: "Thông báo" })
        }
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
        {total ? <span className="admin-bell-count" aria-hidden="true">{total > 9 ? "9+" : total}</span> : null}
      </button>
      <div ref={panel} id={id} popover="auto" className="admin-bell-panel" role="dialog" aria-label={copy({ en: "Notifications", vi: "Thông báo" })}>
        <h2>{copy({ en: "Notifications", vi: "Thông báo" })}</h2>
        {query.isError && !query.data ? (
          <p role="alert">{copy({ en: "Notifications could not be loaded. They are tried again every minute.", vi: "Chưa tải được thông báo. Hệ thống sẽ tự thử lại sau mỗi phút." })}</p>
        ) : null}
        {query.data && !total && !unread ? <p>{copy({ en: "Nothing needs your attention right now.", vi: "Hiện không có việc nào cần xử lý." })}</p> : null}
        {groups.map((group) => (
          <Group key={group.kind} group={group} copy={copy} onOpen={close} />
        ))}
        {unread ? (
          <section>
            <Link className="admin-bell-item" to="/conversations?unread=1" onClick={close}>
              <strong>{unreadText}</strong>
            </Link>
          </section>
        ) : null}
      </div>
    </>
  );
}

function Group(props: { group: NotificationGroup; copy: Copy; onOpen: () => void }) {
  const { group, copy } = props;
  const { formatDocumentType } = useI18n();
  const [all, setAll] = useState(false);
  const rows = all ? group.items : group.items.slice(0, FIRST_ROWS);
  const hidden = group.total - group.items.length;
  return (
    <section data-kind={group.kind}>
      <h3>
        {copy(titles[group.kind])} <span>{group.total}</span>
      </h3>
      <ul>
        {rows.map((item) => (
          <li key={item.leadId}>
            <Link className="admin-bell-item" to={group.kind === "care_due" ? `/care/${item.leadId}` : `/leads/${item.leadId}`} onClick={props.onOpen}>
              <strong>{item.leadName || copy({ en: "No name yet", vi: "Chưa có tên" })}</strong>
              <span>{itemNote(group.kind, item, copy, formatDocumentType)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {group.items.length > FIRST_ROWS ? (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? copy({ en: "Show less", vi: "Thu gọn" }) : copy({ en: `Show ${group.items.length - FIRST_ROWS} more`, vi: `Xem thêm ${group.items.length - FIRST_ROWS}` })}
        </button>
      ) : null}
      {all && hidden > 0 ? (
        <p>{copy({ en: `${hidden} more will appear as these are handled.`, vi: `Còn ${hidden} trường hợp nữa, sẽ hiện ra khi các trường hợp trên được xử lý.` })}</p>
      ) : null}
    </section>
  );
}
