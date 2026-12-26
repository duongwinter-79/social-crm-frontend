import type { CareRecord, CareStatus } from "@social-crm/api";

type Copy = { en: string; vi: string };

export const CARE_STATUSES: Array<Copy & { value: CareStatus; tone: "neutral" | "accent" | "warning" | "success" }> = [
  { value: "new", en: "Not contacted", vi: "Chưa liên hệ", tone: "neutral" },
  { value: "contacted", en: "Contacted", vi: "Đã liên hệ", tone: "accent" },
  { value: "working", en: "Being handled", vi: "Đang xử lý", tone: "warning" },
  { value: "resolved", en: "Solved", vi: "Đã giải quyết", tone: "success" }
];
export const careStatus = (value: CareStatus) => CARE_STATUSES.find((status) => status.value === value) ?? CARE_STATUSES[0];

export const CARE_CHANNELS: Array<Copy & { value: string }> = [
  { value: "phone", en: "Phone", vi: "Điện thoại" },
  { value: "zalo", en: "Zalo", vi: "Zalo" },
  { value: "facebook", en: "Facebook", vi: "Facebook" },
  { value: "line", en: "LINE", vi: "LINE" },
  { value: "other", en: "Another channel", vi: "Kênh khác" }
];

/** Names of the details, for the care log and the history. */
export const CARE_DETAILS: Record<string, Copy> = {
  status: { en: "care status", vi: "trạng thái chăm sóc" },
  ownerUserId: { en: "person responsible", vi: "người phụ trách" },
  nextContactOn: { en: "next contact", vi: "ngày hẹn tiếp theo" },
  issue: { en: "what to handle", vi: "việc cần xử lý" },
  phone: { en: "contact number", vi: "số liên hệ" },
  channel: { en: "preferred channel", vi: "kênh ưu tiên" },
  contactDetail: { en: "other contact details", vi: "thông tin liên hệ bổ sung" }
};

export interface CareForm {
  status: CareStatus;
  ownerUserId: string;
  nextContactOn: string;
  issue: string;
  phone: string;
  channel: string;
  contactDetail: string;
}

export const careForm = (care: CareRecord): CareForm => ({
  status: care.status,
  ownerUserId: care.ownerUserId ?? "",
  nextContactOn: care.nextContactOn ?? "",
  issue: care.issue ?? "",
  phone: care.phone ?? "",
  channel: care.channel ?? "",
  contactDetail: care.contactDetail ?? ""
});

/** What to correct before saving, or null. The server checks the same rules again. */
export function careProblem(saved: Pick<CareRecord, "nextContactOn" | "lastContactOn">, form: CareForm, today: string): Copy | null {
  if (form.nextContactOn && form.nextContactOn !== saved.nextContactOn && form.nextContactOn < today) {
    return { en: "Choose a next contact from today on.", vi: "Hãy chọn ngày hẹn từ hôm nay trở đi." };
  }
  if (form.status === "working" && !form.issue.trim()) {
    return { en: "Say what is being handled.", vi: "Hãy ghi việc cần xử lý khi chọn trạng thái Đang xử lý." };
  }
  if (form.status === "resolved" && form.nextContactOn) {
    return { en: "Remove the next contact, or choose a status that is still open.", vi: "Hãy xóa ngày hẹn, hoặc chọn một trạng thái còn theo dõi." };
  }
  if (form.status === "new" && saved.lastContactOn) {
    return { en: "This person has already been contacted. Choose another status.", vi: "Người lao động đã được liên hệ. Hãy chọn một trạng thái khác Chưa liên hệ." };
  }
  if (form.phone.trim() && (!/^\+?[\d ().-]+$/.test(form.phone.trim()) || form.phone.replace(/\D/g, "").length < 6)) {
    return { en: "The contact number does not look right.", vi: "Số liên hệ chưa đúng. Hãy kiểm tra và nhập lại." };
  }
  return null;
}
