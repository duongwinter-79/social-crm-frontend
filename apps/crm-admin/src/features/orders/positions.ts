import type { Order, OrderPosition, OrderPositionPayload } from "@social-crm/api";
import { CRITERIA_SECTIONS, EMPTY_ORDER_FORM, fieldSpec, orderPayload, orderToForm, type OrderFormKey, type OrderFormState } from "./order-form";

type Copy = { en: string; vi: string };

/** What a position decides for itself. Everything else stays with the order. */
export const POSITION_SECTIONS = [{ ...CRITERIA_SECTIONS[0], title: { en: "Criteria of this position", vi: "Tiêu chí của vị trí này" }, keys: [...CRITERIA_SECTIONS[0].keys, "requirements" as OrderFormKey] }];
const POSITION_KEYS = new Set<string>(["name", "quantity", "ageRange", ...POSITION_SECTIONS[0].keys]);

export const POSITION_STATES: Record<OrderPosition["state"], { label: Copy; tone: "success" | "accent" | "warning" }> = {
  open: { label: { en: "Recruiting", vi: "Đang tuyển" }, tone: "success" },
  full: { label: { en: "Full", vi: "Đủ chỉ tiêu" }, tone: "accent" },
  stopped: { label: { en: "Stopped", vi: "Dừng tuyển" }, tone: "warning" },
};

export const hasPositions = (order?: Pick<Order, "positions"> | null) => Boolean(order?.positions?.length);

/** A new position starts from the criteria already on the order. */
export function positionForm(order: Order, position?: OrderPosition): OrderFormState {
  const from = orderToForm(position ?? order);
  const form = Object.fromEntries(Object.entries({ ...EMPTY_ORDER_FORM, ...from }).filter(([key]) => POSITION_KEYS.has(key)));
  return { ...EMPTY_ORDER_FORM, ...form, ...(position ? {} : { name: "", quantity: "", requirements: "" }) };
}

/** With `saved`, only the fields that differ. Never a field that belongs to the order. */
export const positionPayload = (form: OrderFormState, saved?: OrderFormState): OrderPositionPayload =>
  Object.fromEntries(Object.entries(orderPayload(form, saved)).filter(([key]) => POSITION_KEYS.has(key))) as OrderPositionPayload;

/** The server checks the same. */
export function positionProblem(form: OrderFormState): Copy | null {
  if (!form.name.trim()) return { en: "The position needs a name.", vi: "Vị trí cần có tên." };
  if (!(Number(form.quantity) >= 1)) return { en: "Enter how many people this position needs.", vi: "Hãy nhập chỉ tiêu của vị trí, ít nhất là 1 người." };
  if (!form.ageMin.trim() || !form.ageMax.trim()) return { en: "Enter both the minimum and the maximum age.", vi: "Hãy nhập cả tuổi tối thiểu và tuổi tối đa." };
  if (Number(form.ageMin) > Number(form.ageMax)) return { en: "The minimum age is above the maximum age.", vi: "Tuổi tối thiểu đang lớn hơn tuổi tối đa." };
  return null;
}

/** "Nữ · 20–35 tuổi · Từ 155 cm". Only what the position asks for. */
export function criteriaSummary(position: OrderPosition, copy: (value: Copy) => string): string {
  const option = (key: OrderFormKey, value: unknown) => {
    const found = fieldSpec(key).options?.find(([name]) => name === String(value));
    return found ? copy(found[1]) : String(value);
  };
  return [
    option("genderRequired", position.genderRequired),
    copy({ en: `${position.ageRange.min}–${position.ageRange.max} years`, vi: `${position.ageRange.min}–${position.ageRange.max} tuổi` }),
    position.heightMin && copy({ en: `From ${position.heightMin} cm`, vi: `Cao từ ${position.heightMin} cm` }),
    position.weightMin && copy({ en: `From ${position.weightMin} kg`, vi: `Nặng từ ${position.weightMin} kg` }),
    position.educationLevel,
    position.maritalStatusRequired && position.maritalStatusRequired !== "any" && option("maritalStatusRequired", position.maritalStatusRequired),
    position.experienceRequired && copy({ en: "Experience required", vi: "Cần có kinh nghiệm" }),
    position.acceptsReturnees === false && copy({ en: "No returnees", vi: "Không nhận lao động đi về" }),
    position.excludedCandidateRegions?.length && copy({ en: `Not from ${position.excludedCandidateRegions.join(", ")}`, vi: `Không nhận người ở ${position.excludedCandidateRegions.join(", ")}` }),
  ].filter(Boolean).join(" · ");
}
