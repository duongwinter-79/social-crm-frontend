import type { Order, OrderDocExtractedFields, OrderMutationPayload } from "@social-crm/api";
import { plainText } from "./order-filter";

type Copy = { en: string; vi: string };

/** Every field as typed. Ages are two boxes, the regions one comma-separated line. */
export type OrderFormState = Record<OrderFormKey, string>;

const YES_NO = [["true", { en: "Yes", vi: "Có" }], ["false", { en: "No", vi: "Không" }]] as const;

type FieldSpec = {
  label: Copy;
  kind?: "number" | "date" | "boolean" | "list";
  options?: ReadonlyArray<readonly [string, Copy]>;
  max?: number;
  hint?: Copy;
  /** Belongs to one round only: a new round starts without it. */
  once?: true;
};

export const ORDER_FIELDS = {
  name: { label: { en: "Order name", vi: "Tên đơn" }, max: 255 },
  region: { label: { en: "Region", vi: "Khu vực" }, max: 255 },
  industry: { label: { en: "Industry", vi: "Ngành" }, max: 255 },
  description: { label: { en: "Job description", vi: "Mô tả công việc" } },
  quantity: { label: { en: "People needed", vi: "Số lượng cần tuyển" }, kind: "number", once: true },
  deadline: { label: { en: "Recruitment deadline", vi: "Hạn tuyển" }, kind: "date", once: true },
  interviewDate: { label: { en: "Planned interview date", vi: "Ngày phỏng vấn dự kiến" }, kind: "date", once: true },
  expectedDeparture: { label: { en: "Expected departure", vi: "Dự kiến xuất cảnh" }, max: 255, once: true },
  agentName: { label: { en: "Agent / broker", vi: "Môi giới" }, max: 255 },
  dateReceived: { label: { en: "Date received", vi: "Ngày nhận đơn" }, kind: "date", once: true },
  liaison: { label: { en: "Contact for this order", vi: "Người liên hệ phụ trách đơn" }, max: 255 },
  factoryNameLocal: { label: { en: "Factory name (local)", vi: "Tên nhà máy (bản địa)" }, max: 255 },
  factoryAddress: { label: { en: "Factory address", vi: "Địa chỉ nhà máy" }, max: 500 },
  referenceWebsite: { label: { en: "Reference website", vi: "Website tham khảo" }, max: 512 },
  existingVnWorkers: { label: { en: "Has Vietnamese workers already", vi: "Đã có lao động Việt Nam" }, kind: "boolean", options: YES_NO },
  workShiftPattern: { label: { en: "Work shift pattern", vi: "Chế độ ca làm việc" }, max: 255 },
  salaryRange: { label: { en: "Salary range", vi: "Mức lương" }, max: 255, once: true },
  allowances: { label: { en: "Allowances", vi: "Phụ cấp" }, max: 2000, once: true },
  deductions: { label: { en: "Deductions", vi: "Các khoản khấu trừ" }, max: 2000, once: true },
  overtimeInfo: { label: { en: "Overtime", vi: "Tăng ca" }, once: true },
  housingMealsInfo: { label: { en: "Housing / meals", vi: "Ăn ở" }, once: true },
  contractLength: { label: { en: "Contract length", vi: "Thời hạn hợp đồng" }, max: 255, once: true },
  expectedCost: { label: { en: "Expected cost", vi: "Chi phí dự kiến" }, max: 255, once: true },
  feeItems: { label: { en: "What it covers", vi: "Các khoản phí gồm" }, max: 2000, once: true },
  genderRequired: {
    label: { en: "Gender requirement", vi: "Yêu cầu giới tính" },
    options: [["both", { en: "Both", vi: "Cả nam và nữ" }], ["male", { en: "Male", vi: "Nam" }], ["female", { en: "Female", vi: "Nữ" }]],
  },
  ageMin: { label: { en: "Minimum age", vi: "Tuổi tối thiểu" }, kind: "number" },
  ageMax: { label: { en: "Maximum age", vi: "Tuổi tối đa" }, kind: "number" },
  heightMin: { label: { en: "Minimum height (cm)", vi: "Chiều cao tối thiểu (cm)" }, kind: "number" },
  weightMin: { label: { en: "Minimum weight (kg)", vi: "Cân nặng tối thiểu (kg)" }, kind: "number" },
  educationLevel: { label: { en: "Education level", vi: "Trình độ" }, max: 255 },
  maritalStatusRequired: {
    label: { en: "Marital status requirement", vi: "Yêu cầu hôn nhân" },
    options: [
      ["any", { en: "Any", vi: "Không yêu cầu" }],
      ["single", { en: "Single", vi: "Độc thân" }],
      ["married", { en: "Married", vi: "Đã kết hôn" }],
      ["married_with_children", { en: "Married with children", vi: "Đã kết hôn và có con" }],
    ],
  },
  experienceRequired: { label: { en: "Requires experience", vi: "Yêu cầu kinh nghiệm" }, kind: "boolean", options: [["true", { en: "Required", vi: "Bắt buộc" }], ["false", { en: "Not required", vi: "Không bắt buộc" }]] },
  acceptsReturnees: { label: { en: "Accepts returnees", vi: "Nhận lao động đi về" }, kind: "boolean", options: [["true", { en: "Accepted", vi: "Nhận" }], ["false", { en: "Not accepted", vi: "Không nhận" }]] },
  excludedCandidateRegions: {
    label: { en: "Excluded candidate regions", vi: "Khu vực ứng viên không nhận" },
    kind: "list",
    hint: { en: "Comma-separated, e.g. Miền Trung, Nghệ An", vi: "Cách nhau bằng dấu phẩy, ví dụ: Miền Trung, Nghệ An" },
  },
  selectionMethod: { label: { en: "Selection method", vi: "Hình thức tuyển chọn" }, max: 255 },
  requirements: { label: { en: "Requirement notes", vi: "Ghi chú yêu cầu" } },
} satisfies Record<string, FieldSpec>;

export type OrderFormKey = keyof typeof ORDER_FIELDS;
export const ORDER_FORM_KEYS = Object.keys(ORDER_FIELDS) as OrderFormKey[];
export const fieldSpec = (key: OrderFormKey): FieldSpec => ORDER_FIELDS[key];

export type OrderFormSection = { title: Copy; columns: 2 | 3; keys: OrderFormKey[] };

export const OVERVIEW_SECTIONS: OrderFormSection[] = [
  { title: { en: "This round", vi: "Đợt tuyển này" }, columns: 3, keys: ["name", "quantity", "deadline", "interviewDate", "expectedDeparture", "liaison", "agentName", "dateReceived"] },
  { title: { en: "Factory and job", vi: "Nhà máy và công việc" }, columns: 3, keys: ["factoryNameLocal", "factoryAddress", "region", "industry", "workShiftPattern", "existingVnWorkers", "referenceWebsite", "description"] },
  { title: { en: "Pay and benefits", vi: "Thu nhập và phúc lợi" }, columns: 2, keys: ["salaryRange", "allowances", "deductions", "overtimeInfo", "housingMealsInfo", "contractLength"] },
  { title: { en: "Cost to the worker", vi: "Chi phí người lao động" }, columns: 2, keys: ["expectedCost", "feeItems"] },
];

export const CRITERIA_SECTIONS: OrderFormSection[] = [
  { title: { en: "Compared automatically", vi: "Hệ thống tự đối chiếu" }, columns: 3, keys: ["genderRequired", "ageMin", "ageMax", "heightMin", "weightMin", "educationLevel", "maritalStatusRequired", "experienceRequired", "acceptsReturnees", "excludedCandidateRegions"] },
  { title: { en: "Selection", vi: "Tuyển chọn" }, columns: 2, keys: ["selectionMethod", "requirements"] },
];

export const EMPTY_ORDER_FORM: OrderFormState = {
  ...(Object.fromEntries(ORDER_FORM_KEYS.map((key) => [key, ""])) as OrderFormState),
  genderRequired: "both",
  experienceRequired: "false",
};

const toText = (value: unknown) => (value == null ? "" : Array.isArray(value) ? value.join(", ") : String(value));

export function orderToForm(order: Pick<Order, "ageRange">): OrderFormState {
  const values: Record<string, unknown> = { ...order, ageMin: order.ageRange?.min, ageMax: order.ageRange?.max };
  return Object.fromEntries(ORDER_FORM_KEYS.map((key) => [key, toText(values[key])])) as OrderFormState;
}

/** The factory, the job and the criteria. Numbers, dates, pay and cost are entered again. */
export function newRoundForm(previous: Order): OrderFormState {
  const form = orderToForm(previous);
  for (const key of ORDER_FORM_KEYS) if (fieldSpec(key).once) form[key] = "";
  return form;
}

/** Only what the document really states replaces what is in the form. */
export function extractedEdits(fields: OrderDocExtractedFields): Partial<OrderFormState> {
  const found = Object.entries(fields).filter(([key, value]) => key in ORDER_FIELDS && value !== undefined);
  return Object.fromEntries(found.map(([key, value]) => [key, toText(value)]));
}

/** The edits with what the document filled in taken out again. `before` is how those fields were. */
export function withoutExtracted(edits: Partial<OrderFormState>, before: Partial<OrderFormState>): Partial<OrderFormState> {
  return Object.fromEntries(Object.entries({ ...edits, ...before }).filter(([, value]) => value !== undefined));
}

function toValue(key: OrderFormKey, typed: string): unknown {
  const text = typed.trim();
  if (!text) return null;
  const { kind } = fieldSpec(key);
  if (kind === "number") return Number.isFinite(Number(text)) ? Number(text) : null;
  if (kind === "boolean") return text === "true";
  if (kind === "list") return text.split(",").map((item) => item.trim()).filter(Boolean);
  return text;
}

/** Only one of the two ages typed. The server needs both. */
export const halfAgeRange = (form: OrderFormState) => !form.ageMin.trim() !== !form.ageMax.trim();

/** What to send. With `saved`, only the fields that differ, so another person's change is not undone. */
export function orderPayload(form: OrderFormState, saved?: OrderFormState): OrderMutationPayload {
  const keys = ORDER_FORM_KEYS.filter((key) => !saved || form[key].trim() !== saved[key].trim());
  const payload: Record<string, unknown> = {};
  for (const key of keys) {
    if (key === "ageMin" || key === "ageMax") {
      const [min, max] = [toValue("ageMin", form.ageMin), toValue("ageMax", form.ageMax)];
      payload.ageRange = min == null || max == null ? null : { min, max };
    } else payload[key] = toValue(key, form[key]);
  }
  if (keys.includes("experienceRequired")) payload.experienceRequired = form.experienceRequired === "true";
  return payload as OrderMutationPayload;
}

/** Orders of the same factory, newest first: this one may be a new round of the first. */
export function sameFactoryOrders(orders: Order[], form: OrderFormState): Order[] {
  const same = (a?: string | null, b?: string | null) => Boolean(a?.trim() && b?.trim() && plainText(a) === plainText(b));
  return orders
    .filter((order) => same(order.factoryNameLocal, form.factoryNameLocal) || same(order.factoryAddress, form.factoryAddress))
    .sort((a, b) => b.orderNumber - a.orderNumber);
}

