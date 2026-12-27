import type { Order, OrderState } from "@social-crm/api";
import { formatDay, vietnamToday } from "../milestones/milestones";

type Copy = { en: string; vi: string };

export const ORDER_STATES: Record<OrderState, { label: Copy; tone: "neutral" | "success" | "warning" | "danger" | "accent" }> = {
  draft: { label: { en: "Draft", vi: "Bản nháp" }, tone: "neutral" },
  open: { label: { en: "Recruiting", vi: "Đang tuyển" }, tone: "success" },
  paused: { label: { en: "Paused", vi: "Tạm dừng" }, tone: "warning" },
  full: { label: { en: "Full", vi: "Đủ chỉ tiêu" }, tone: "accent" },
  expired: { label: { en: "Expired", vi: "Hết hạn" }, tone: "danger" },
  closed: { label: { en: "Closed", vi: "Đã đóng" }, tone: "neutral" },
};

/** A state this version does not know yet is shown by its name. */
export const orderState = (value: string) => ORDER_STATES[value as OrderState] ?? { label: { en: value, vi: value }, tone: "neutral" as const };

export const orderCode = (order: Pick<Order, "orderNumber">) => `DH-${String(order.orderNumber).padStart(2, "0")}`;

/** "31/12/2026 (còn 4 ngày)" while the order is open. The deadline day itself still counts. */
export function deadlineText({ deadline, status }: Pick<Order, "deadline" | "status">, today = vietnamToday()): Copy {
  if (!deadline) return { en: "No deadline", vi: "Không đặt hạn" };
  const day = formatDay(deadline);
  if (status !== "open") return { en: day, vi: day };
  const left = Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000);
  if (left < 0) return { en: `${day} (passed)`, vi: `${day} (đã qua)` };
  if (left === 0) return { en: `${day} (today is the last day)`, vi: `${day} (hôm nay là ngày cuối)` };
  return { en: `${day} (${left} day${left === 1 ? "" : "s"} left)`, vi: `${day} (còn ${left} ngày)` };
}
