import type { LeadReview, ReviewStatus, ReviewTopic } from "@social-crm/api";

type Copy = { en: string; vi: string };

const TOPICS: Record<ReviewTopic, Copy> = {
  order: { en: "Order", vi: "Đơn hàng" },
  documents: { en: "Documents", vi: "Giấy tờ" },
  cost: { en: "Cost", vi: "Chi phí" }
};
export const reviewTopic = (topic: string): Copy => TOPICS[topic as ReviewTopic] ?? { en: topic, vi: topic };

export const REVIEW_STATUSES: Array<Copy & { value: ReviewStatus; tone: "neutral" | "success" | "danger" }> = [
  { value: "unchecked", en: "Not checked", vi: "Chưa kiểm tra", tone: "neutral" },
  { value: "ok", en: "OK", vi: "Đạt", tone: "success" },
  { value: "issue", en: "Has an issue", vi: "Có vướng mắc", tone: "danger" }
];
export const reviewStatus = (value: string) => REVIEW_STATUSES.find((status) => status.value === value) ?? REVIEW_STATUSES[0];

/** What "ok" needs, shown while it cannot be chosen. */
export const EVIDENCE_NEEDED: Record<ReviewTopic, Copy> = {
  order: { en: "“OK” needs a running application for an order that has not been cancelled.", vi: "Chỉ chọn được “Đạt” khi ứng viên có một ứng tuyển còn hiệu lực ở đơn hàng chưa bị hủy." },
  documents: { en: "“OK” needs the standard form and every required document to be approved and valid.", vi: "Chỉ chọn được “Đạt” khi Form chuẩn và mọi giấy tờ bắt buộc đã được duyệt và còn hạn." },
  cost: { en: "“OK” needs the agreed amount to be paid in full.", vi: "Chỉ chọn được “Đạt” khi đã thu đủ số tiền thỏa thuận." }
};

/** What an issue on this side holds up. */
export const ISSUE_EFFECT: Record<ReviewTopic, Copy> = {
  order: { en: "An issue here stops nominations, interview steps and the departure. Nothing is cancelled.", vi: "Vướng mắc ở phần này sẽ tạm dừng việc tiến cử, các bước phỏng vấn và xác nhận xuất cảnh. Không có gì bị hủy." },
  documents: { en: "An issue here stops the departure from being confirmed.", vi: "Vướng mắc ở phần này sẽ khiến chưa thể xác nhận xuất cảnh." },
  cost: { en: "An issue here is only a reminder. It stops nothing.", vi: "Vướng mắc ở phần này chỉ để nhắc việc và không chặn bước nào." }
};

export interface ReviewForm {
  status: ReviewStatus;
  reason: string;
  assigneeUserId: string;
  dueOn: string;
}

export const reviewForm = (review: LeadReview): ReviewForm => ({
  status: review.status,
  reason: review.reason ?? "",
  assigneeUserId: review.assigneeUserId ?? "",
  dueOn: review.dueOn ?? ""
});

/** What to complete before saving, or null. The server checks the same rules again. */
export function reviewFormProblem(saved: LeadReview, form: ReviewForm, today: string): Copy | null {
  if (form.status === "ok" && !saved.evidence) return EVIDENCE_NEEDED[saved.topic];
  if (form.status !== "issue") return null;
  if (!form.reason.trim()) return { en: "Describe the issue.", vi: "Hãy ghi rõ vướng mắc là gì." };
  if (!form.assigneeUserId) return { en: "Choose who will solve it.", vi: "Hãy chọn người phụ trách xử lý." };
  if (form.dueOn && form.dueOn !== saved.dueOn && form.dueOn < today) return { en: "The due date cannot be before today.", vi: "Hạn xử lý không được trước hôm nay." };
  return null;
}
