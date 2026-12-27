import type { NotificationGroup, NotificationKind } from "@social-crm/api";

export const NOTIFICATION_TITLES: Record<NotificationKind, { en: string; vi: string }> = {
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

/** A newer server may send a kind this version has no text for. */
export const knownGroups = (groups: NotificationGroup[]) => groups.filter((group) => group.kind in NOTIFICATION_TITLES);
