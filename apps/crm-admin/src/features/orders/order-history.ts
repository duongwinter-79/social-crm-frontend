import type { OrderHistoryEntry } from "@social-crm/api";
import { formatDay } from "../milestones/milestones";
import { fieldSpec, ORDER_FIELDS, type OrderFormKey } from "./order-form";
import { ORDER_STATES } from "./order-status";

type Copy = { en: string; vi: string };
type Translate = (value: Copy) => string;

export function orderHistoryTitle(entry: Pick<OrderHistoryEntry, "action" | "changes" | "position">): Copy {
  if (entry.action === "order.intake.commit") return { en: "Created from a document", vi: "Tạo đơn từ file" };
  if (entry.action === "admin.order.create") return { en: "Order created", vi: "Tạo đơn" };
  const status = entry.changes?.find((change) => change.field === "status");
  if (entry.action.startsWith("order.position.")) {
    const name = entry.position ? ` “${entry.position}”` : "";
    if (entry.action === "order.position.add") return { en: `Position${name} added`, vi: `Thêm vị trí${name}` };
    if (entry.action === "order.position.remove") return { en: `Position${name} deleted`, vi: `Xóa vị trí${name}` };
    if (status) return status.to === "stopped" ? { en: `Position${name} stopped`, vi: `Dừng tuyển vị trí${name}` } : { en: `Position${name} recruits again`, vi: `Tuyển tiếp vị trí${name}` };
    return { en: `Position${name} edited`, vi: `Sửa vị trí${name}` };
  }
  if (!status) return { en: "Order edited", vi: "Sửa thông tin đơn" };
  if (status.from === "closed") return { en: "Order reopened", vi: "Mở lại đơn đã đóng" };
  return {
    draft: { en: "Moved back to draft", vi: "Chuyển về bản nháp" },
    open: { en: "Recruitment opened", vi: "Mở tuyển" },
    paused: { en: "Recruitment paused", vi: "Tạm dừng tuyển" },
    closed: { en: "Order closed", vi: "Đóng đơn" },
  }[status.to as "draft"];
}

const OTHER_LABELS: Record<string, Copy> = {
  status: { en: "Status", vi: "Trạng thái" },
  ageRange: { en: "Age", vi: "Độ tuổi" },
  salaryConfig: { en: "Salary for matching", vi: "Mức lương dùng để đối chiếu" },
};

function show(field: string, value: unknown, copy: Translate): string {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length)) return copy({ en: "empty", vi: "chưa có" });
  if (field === "status") return copy(value === "stopped" ? { en: "Stopped", vi: "Dừng tuyển" } : ORDER_STATES[value as "open"].label);
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") {
    const { min, max, currency } = value as { min?: number; max?: number; currency?: string };
    return `${min ?? "?"}–${max ?? "?"}${currency ? ` ${currency}` : ""}`;
  }
  const spec = field in ORDER_FIELDS ? fieldSpec(field as OrderFormKey) : undefined;
  if (spec?.kind === "date") return formatDay(String(value));
  const option = spec?.options?.find(([key]) => key === String(value));
  return option ? copy(option[1]) : String(value);
}

/** One line per changed field: "Hạn tuyển: 10/01/2027 → 20/01/2027". */
export function orderHistoryLines(entry: OrderHistoryEntry, copy: Translate): string[] {
  if (entry.filename) return [copy({ en: `File: ${entry.filename}`, vi: `File: ${entry.filename}` })];
  if (entry.action !== "admin.order.update" && entry.action !== "order.position.update") return [];
  if (!entry.changes) return [copy({ en: "The changed values were not kept at that time.", vi: "Thời điểm đó hệ thống chưa lưu nội dung thay đổi." })];
  const position = entry.action === "order.position.update";
  return entry.changes.map(({ field, from, to }) => {
    const label = position && field === "name" ? { en: "Name", vi: "Tên vị trí" } : field in ORDER_FIELDS ? ORDER_FIELDS[field as OrderFormKey].label : OTHER_LABELS[field] ?? { en: field, vi: field };
    return `${copy(label)}: ${show(field, from, copy)} → ${show(field, to, copy)}`;
  });
}
