import type { Criterion, CriterionGap, ExceptionState, FactoryResponse } from "@social-crm/api";

type Copy = { en: string; vi: string };

export const CRITERIA: Record<Criterion, Copy> = {
  age: { en: "Age", vi: "Tuổi" },
  height: { en: "Height", vi: "Chiều cao" },
  gender: { en: "Gender", vi: "Giới tính" },
  region: { en: "Home province", vi: "Quê quán" },
  returnee: { en: "Worked abroad before", vi: "Từng đi lao động nước ngoài" },
  tattoo: { en: "Tattoo", vi: "Hình xăm" },
  health: { en: "Health", vi: "Sức khỏe" },
  history: { en: "False profile", vi: "Hồ sơ không trung thực" },
};

export const EXCEPTION_STATES: Record<ExceptionState, { label: Copy; tone: "success" | "warning" | "danger" | "neutral" }> = {
  not_requested: { label: { en: "Not met", vi: "Chưa đáp ứng" }, tone: "warning" },
  pending: { label: { en: "Exception requested", vi: "Đang xin ngoại lệ" }, tone: "warning" },
  approved: { label: { en: "Exception approved", vi: "Đã duyệt ngoại lệ" }, tone: "success" },
  rejected: { label: { en: "Exception refused", vi: "Ngoại lệ bị từ chối" }, tone: "danger" },
  review: { label: { en: "Out of date, request again", vi: "Thông tin đã đổi, cần đề xuất lại" }, tone: "warning" },
};

export const RESPONSES: Record<FactoryResponse, Copy> = {
  accepted: { en: "Accepted", vi: "Chấp thuận" },
  conditional: { en: "Accepted with conditions", vi: "Chấp thuận có điều kiện" },
  declined: { en: "Not accepted", vi: "Không chấp thuận" },
  more: { en: "More information needed", vi: "Cần bổ sung thông tin" },
};

const GENDERS: Record<string, Copy> = { male: { en: "male", vi: "nam" }, female: { en: "female", vi: "nữ" } };
const TATTOOS: Record<string, Copy> = {
  visible: { en: "visible", vi: "lộ rõ" },
  offensive: { en: "offensive", vi: "phản cảm" },
  forbidden_zone: { en: "in a forbidden place", vi: "ở vị trí không được phép" },
};
const same = (text: string): Copy => ({ en: text, vi: text });

/** What is asked for and what the person has, in words. */
export function gapFacts({ criterion, required, actual }: Pick<CriterionGap, "criterion" | "required" | "actual">): { required: Copy; actual: Copy } {
  const missing: Copy = { en: "not recorded", vi: "chưa có thông tin" };
  if (criterion === "age") {
    const [min, max] = (required ?? "").split("–");
    return {
      required: min && max ? { en: `${min}–${max}`, vi: `${min}–${max} tuổi` } : min ? { en: `from ${min}`, vi: `từ ${min} tuổi` } : { en: `up to ${max}`, vi: `đến ${max} tuổi` },
      actual: actual ? { en: actual, vi: `${actual} tuổi` } : missing,
    };
  }
  if (criterion === "height") return { required: { en: `from ${required} cm`, vi: `từ ${required} cm` }, actual: actual ? same(`${actual} cm`) : missing };
  if (criterion === "gender") return { required: GENDERS[required ?? ""] ?? same(required ?? ""), actual: actual ? GENDERS[actual] ?? same(actual) : missing };
  if (criterion === "region") return { required: { en: "not from this province", vi: "không nhận người ở tỉnh này" }, actual: actual ? same(actual) : missing };
  if (criterion === "returnee") return { required: { en: "never worked abroad", vi: "chưa từng đi lao động nước ngoài" }, actual: { en: "has worked abroad", vi: "đã từng đi" } };
  if (criterion === "tattoo") return { required: { en: "none that shows", vi: "không lộ, không phản cảm" }, actual: actual ? TATTOOS[actual] ?? same(actual) : missing };
  if (criterion === "health") return { required: { en: "healthy", vi: "đủ sức khỏe" }, actual: { en: "not healthy enough", vi: "không đủ sức khỏe" } };
  return { required: { en: "none recorded", vi: "chưa từng khai gian" }, actual: { en: "recorded before", vi: "đã từng khai gian" } };
}

/** An exception cannot help: the data is completed first, or the condition is mandatory. */
export const isMandatory = (gap: CriterionGap) => gap.actual === null || !gap.negotiable;

/** The same rule as the server: refused, out of date, or no agreement from the factory. */
export const canRequest = (gap: CriterionGap) =>
  !isMandatory(gap) && gap.state !== "approved" && (gap.state !== "pending" || ["declined", "more"].includes(gap.exception?.response ?? ""));

/** Everything but the final decision is there. */
export const readyToApprove = (gap: CriterionGap) =>
  gap.state === "pending" && ["accepted", "conditional"].includes(gap.exception?.response ?? "") && gap.exception!.conditions.every((condition) => condition.evidence);
