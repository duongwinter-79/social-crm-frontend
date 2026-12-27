type Copy = { en: string; vi: string };
type Point = { to: string; title: Copy; why: Copy };

const CHATS: Point = { to: "/conversations", title: { en: "Open the chats", vi: "Mở hội thoại" }, why: { en: "Answer new Zalo and Facebook messages", vi: "Trả lời tin nhắn mới từ Zalo và Facebook" } };
const FORMS: Point = { to: "/leads?status=contacted", title: { en: "Forms to complete", vi: "Hồ sơ chưa xác nhận Form" }, why: { en: "People who were contacted but have no confirmed form", vi: "Những người đã liên hệ nhưng chưa xác nhận thông tin trong Form" } };
const ORDERS: Point = { to: "/orders", title: { en: "Find an order", vi: "Tìm đơn hàng" }, why: { en: "See the orders and match candidates", vi: "Xem các đơn hàng và ghép ứng viên phù hợp" } };
const INTERVIEWS: Point = { to: "/leads?condition=awaiting_interview", title: { en: "Waiting for an interview", vi: "Ứng viên chờ phỏng vấn" }, why: { en: "Interviews without a result", vi: "Những lịch phỏng vấn chưa có kết quả" } };
const ISSUES: Point = { to: "/leads?condition=issue", title: { en: "Issues to solve", vi: "Hồ sơ có vướng mắc" }, why: { en: "Records that cannot go on until an issue is solved", vi: "Những hồ sơ cần giải quyết vướng mắc trước khi đi tiếp" } };
const CARE: Point = { to: "/care", title: { en: "Care after departure", vi: "Chăm sóc sau xuất cảnh" }, why: { en: "Keep in touch with people abroad", vi: "Giữ liên hệ với người lao động đã xuất cảnh" } };
const DEPARTURES: Point = { to: "/leads?condition=departure_due", title: { en: "Departures to confirm", vi: "Đến hạn xác nhận xuất cảnh" }, why: { en: "The flight day has come", vi: "Những người đã đến ngày bay" } };
const NO_FLIGHT: Point = { to: "/leads?condition=no_flight", title: { en: "No flight yet", vi: "Chưa có lịch bay" }, why: { en: "The visa is there, the flight is not", vi: "Những người đã có visa nhưng chưa có lịch bay" } };
const CONTRACTS: Point = { to: "/leads?status=contract_signed", title: { en: "Papers signed", vi: "Hồ sơ đã ký giấy tờ" }, why: { en: "Collect documents and record the visa", vi: "Bổ sung giấy tờ và ghi nhận visa" } };
const VISAS: Point = { to: "/leads?status=visa_processing", title: { en: "Visa step", vi: "Hồ sơ đang ở bước visa" }, why: { en: "Check that every document is valid", vi: "Kiểm tra giấy tờ còn hiệu lực trước khi xuất cảnh" } };

const BY_ROLE: Record<string, Point[]> = {
  recruiter: [CHATS, FORMS, ORDERS, INTERVIEWS],
  document_staff: [CONTRACTS, VISAS, NO_FLIGHT, DEPARTURES],
  finance_staff: [DEPARTURES, NO_FLIGHT],
  ops_manager: [ORDERS, INTERVIEWS, CARE],
  admin: [CHATS, FORMS, ISSUES, DEPARTURES]
};

export const startingPoints = (role: string | undefined): Point[] => BY_ROLE[role ?? ""] ?? [INTERVIEWS, ISSUES];
