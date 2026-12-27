import type { LeadHistoryEntry } from "@social-crm/api";
import { CLOSING_LABELS } from "../applications/application-logic";
import { CRITERIA, RESPONSES } from "../applications/criteria";
import { CARE_DETAILS } from "../care/care";
import { formatDay } from "../milestones/milestones";
import { reviewStatus, reviewTopic } from "../reviews/reviews";

type Copy = { en: string; vi: string };

const ACTIONS: Record<string, Copy> = {
  "lead.create": { en: "Record created", vi: "Tạo hồ sơ" },
  "lead.excel_import": { en: "Created from an Excel file", vi: "Tạo hồ sơ từ file Excel" },
  "lead.chat_link": { en: "Conversation linked", vi: "Gắn hội thoại với hồ sơ" },
  "lead.update": { en: "Contact details edited", vi: "Sửa thông tin liên hệ" },
  "lead.dossier.update": { en: "Form edited", vi: "Sửa thông tin trong Form" },
  "lead.qualification_update": { en: "Form details confirmed", vi: "Xác nhận thông tin trong Form" },
  "lead.form_standard.export": { en: "Form exported", vi: "Xuất FORM CHUẨN" },
  "lead.status_change": { en: "Step changed", vi: "Chuyển trạng thái" },
  "lead.status_advance": { en: "Step changed", vi: "Chuyển trạng thái" },
  "lead.disqualify": { en: "Disqualified", vi: "Loại ứng viên" },
  "lead.restore": { en: "Restored after disqualification", vi: "Khôi phục ứng viên đã loại" },
  "lead.archive": { en: "Archived", vi: "Lưu trữ hồ sơ" },
  "lead.unarchive": { en: "Brought back from the archive", vi: "Khôi phục hồ sơ đã lưu trữ" },
  "lead.merge": { en: "Another record merged into this one", vi: "Gộp một hồ sơ trùng vào hồ sơ này" },
  "lead.unmerge": { en: "Merge undone", vi: "Hoàn tác gộp hồ sơ" },
  "lead.pause": { en: "Paused", vi: "Tạm dừng hồ sơ" },
  "lead.resume": { en: "Continued", vi: "Tiếp tục xử lý" },
  "lead.priority_set": { en: "Marked as priority", vi: "Ưu tiên xử lý riêng" },
  "lead.priority_remove": { en: "Priority removed", vi: "Bỏ ưu tiên riêng" },
  "lead.review": { en: "File checked", vi: "Kiểm tra hồ sơ" },
  "lead.form_reconfirm": { en: "Form changed, to be confirmed again", vi: "Form đã thay đổi, cần xác nhận lại" },
  "lead.note_add": { en: "Consulting note added", vi: "Thêm ghi chú tư vấn" },
  "lead.order_save": { en: "Order of interest saved", vi: "Lưu đơn quan tâm" },
  "lead.order_forget": { en: "Order of interest removed", vi: "Bỏ khỏi đơn quan tâm" },
  "lead.position_choice": { en: "Position choice recorded", vi: "Ghi nhận vị trí được chọn" },
  "exception.request": { en: "Exception requested", vi: "Đề xuất ngoại lệ" },
  "exception.respond": { en: "Factory's answer to an exception recorded", vi: "Ghi phản hồi của nhà máy về ngoại lệ" },
  "exception.verify": { en: "Condition of an exception verified", vi: "Xác minh điều kiện của ngoại lệ" },
  "exception.approve": { en: "Exception approved", vi: "Duyệt ngoại lệ" },
  "exception.reject": { en: "Exception refused", vi: "Từ chối ngoại lệ" },
  "lead.reserve_add": { en: "Registered as a reserve", vi: "Đăng ký dự bị" },
  "lead.reserve_remove": { en: "Removed from the reserve list", vi: "Bỏ đăng ký dự bị" },
  "lead.tag_add": { en: "Tag added", vi: "Gắn nhãn" },
  "application.create": { en: "Nominated", vi: "Tiến cử vào đơn hàng" },
  "application.update": { en: "Application updated", vi: "Cập nhật ứng tuyển" },
  "application.close": { en: "Application closed", vi: "Đóng ứng tuyển" },
  "application.position_confirm": { en: "Position confirmed", vi: "Xác nhận vị trí" },
  "application.recheck": { en: "Checked again after the criteria changed", vi: "Đối chiếu lại theo tiêu chí mới" },
  "application.slot_assign": { en: "Slot given", vi: "Phân suất" },
  "application.slot_wait": { en: "Put on the slot waiting list", vi: "Đưa vào danh sách chờ suất" },
  "application.slot_wait_end": { en: "Taken off the slot waiting list", vi: "Bỏ khỏi danh sách chờ suất" },
  "application.slot_release": { en: "Slot released", vi: "Nhả suất" },
  "application.situation": { en: "Interview situation recorded", vi: "Ghi nhận tình huống phỏng vấn" },
  "application.contract_visa": { en: "Contract and visa saved", vi: "Lưu hợp đồng và visa" },
  "application.flight": { en: "Flight saved", vi: "Lưu lịch bay" },
  "application.confirm_departure": { en: "Departure confirmed", vi: "Xác nhận đã xuất cảnh" },
  "application.departure_correction_request": { en: "Correction of the departure asked for", vi: "Yêu cầu đính chính xuất cảnh" },
  "application.departure_correction_approve": { en: "Correction of the departure approved", vi: "Duyệt đính chính xuất cảnh" },
  "application.departure_correction_reject": { en: "Correction of the departure refused", vi: "Không duyệt đính chính xuất cảnh" },
  "care.update": { en: "Care after departure updated", vi: "Cập nhật chăm sóc sau xuất cảnh" },
  "care.note": { en: "Care note added", vi: "Ghi nhận chăm sóc sau xuất cảnh" },
  "application.delete": { en: "Application record deleted", vi: "Xóa bản ghi ứng tuyển" },
  "document.form_standard.commit": { en: "Form file saved", vi: "Lưu file Form" },
  "document.form_standard.unlink": { en: "Form file removed", vi: "Gỡ file Form" },
  "document.lead.upload": { en: "Document uploaded", vi: "Tải giấy tờ lên" },
  "document.lead.delete": { en: "Document deleted", vi: "Xóa giấy tờ" },
  "document.update": { en: "Document updated", vi: "Cập nhật giấy tờ" },
  "document.verify": { en: "Document checked", vi: "Kiểm tra giấy tờ" },
  "training_finance.agreement": { en: "Agreed cost updated", vi: "Cập nhật chi phí thỏa thuận" },
  "training_finance.receipt_add": { en: "Receipt recorded", vi: "Ghi nhận khoản thu" },
  "training_finance.receipt_confirm": { en: "Receipt confirmed", vi: "Xác nhận khoản thu" },
  "training_finance.receipt_reject": { en: "Receipt rejected", vi: "Từ chối khoản thu" },
  "training_finance.update": { en: "Costs updated", vi: "Cập nhật chi phí" },
  "training_finance.delete": { en: "Cost record deleted", vi: "Xóa bản ghi chi phí" }
};

const DATES: Record<string, Copy> = {
  interviewDate: { en: "Interview", vi: "Phỏng vấn" },
  contractDate: { en: "Contract", vi: "Hợp đồng" },
  visaDate: { en: "Visa", vi: "Visa" },
  flightDate: { en: "Flight", vi: "Lịch bay" },
  departedOn: { en: "Departure", vi: "Xuất cảnh" }
};

/** What happened. Something the screen does not know yet is still shown. */
export const historyTitle = (entry: Pick<LeadHistoryEntry, "action">): Copy => ACTIONS[entry.action] ?? { en: "Record updated", vi: "Cập nhật hồ sơ" };

export function historyDetails(
  entry: LeadHistoryEntry,
  { copy, formatStatus, formatDocumentType, formatFieldLabel }: {
    copy: (value: Copy) => string;
    formatStatus: (value: string) => string;
    formatDocumentType: (value: string) => string;
    formatFieldLabel: (key: string) => string;
  }
): string[] {
  const details: string[] = [];
  if (entry.orderName) details.push(copy({ en: `Order ${entry.orderName}`, vi: `Đơn ${entry.orderName}` }));
  if (entry.criterion) details.push(copy(CRITERIA[entry.criterion]));
  if (entry.response) details.push(copy(RESPONSES[entry.response]));
  if (entry.positions) {
    const none = copy({ en: "not chosen", vi: "chưa chọn" });
    details.push(copy({ en: "Worker: ", vi: "Người lao động: " }) + (entry.positions.worker ?? none), copy({ en: "Factory: ", vi: "Nhà máy: " }) + (entry.positions.factory ?? none));
  }
  if (entry.excel) {
    const { sheet, row, sourceLabel } = entry.excel;
    details.push(copy({ en: `Sheet “${sheet}”, row ${row}`, vi: `Sheet “${sheet}”, dòng ${row}` }));
    if (sourceLabel) details.push(copy({ en: `Source in the file: ${sourceLabel}`, vi: `Nguồn ghi trong file: ${sourceLabel}` }));
  }
  if (entry.docType) details.push(formatDocumentType(entry.docType));
  if (entry.topic) {
    details.push(copy(reviewTopic(entry.topic)));
    if (entry.from && entry.to) details.push(`${copy(reviewStatus(entry.from))} → ${copy(reviewStatus(entry.to))}`);
  } else if (entry.closedAs) details.push(copy(CLOSING_LABELS[entry.closedAs as keyof typeof CLOSING_LABELS] ?? { en: entry.closedAs, vi: entry.closedAs }));
  else if (entry.to) details.push(entry.from ? `${formatStatus(entry.from)} → ${formatStatus(entry.to)}` : formatStatus(entry.to));
  if (entry.situation) details.push(entry.situation === "no_show" ? copy({ en: "Missed the interview", vi: "Vắng phỏng vấn" }) : copy({ en: "Interview postponed", vi: "Hoãn phỏng vấn" }));
  for (const [key, day] of Object.entries(entry.dates ?? {})) {
    if (DATES[key]) details.push(`${copy(DATES[key])}: ${day ? formatDay(day) : copy({ en: "removed", vi: "đã xóa" })}`);
  }
  if (entry.fields?.length) {
    const care = entry.action === "care.update";
    details.push(entry.fields.map((key) => (care && CARE_DETAILS[key] ? copy(CARE_DETAILS[key]) : formatFieldLabel(key))).join(", "));
  }
  return details;
}
