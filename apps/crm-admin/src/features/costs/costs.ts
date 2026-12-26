import type { CostCurrency, CostRecord, Receipt } from "@social-crm/api";

type Copy = { en: string; vi: string };

export const CURRENCIES: CostCurrency[] = ["VND", "TWD", "USD"];

export const ORDER_TYPES: Array<[string, Copy]> = [
  ["standard", { en: "Standard", vi: "Tiêu chuẩn" }],
  ["engineer", { en: "Engineer", vi: "Kỹ sư" }],
  ["free", { en: "Free", vi: "Miễn phí" }],
];

export const RECEIPT_STATUS: Record<Receipt["status"], { label: Copy; tone: "success" | "warning" | "neutral" }> = {
  pending: { label: { en: "Waiting for approval", vi: "Chờ xác nhận" }, tone: "warning" },
  confirmed: { label: { en: "Confirmed", vi: "Đã xác nhận" }, tone: "success" },
  rejected: { label: { en: "Rejected", vi: "Bị từ chối" }, tone: "neutral" },
};

/** What could be recorded by hand before there were receipts. */
export const OLD_STATUS: Record<string, Copy> = {
  none: { en: "No deposit", vi: "Chưa đặt cọc" },
  partial: { en: "Partial deposit", vi: "Đặt cọc một phần" },
  full: { en: "Paid in full", vi: "Đã đặt cọc đủ" },
  refunded: { en: "Refunded", vi: "Đã hoàn cọc" },
};

/** Set by hand earlier, so it can differ from the amounts. */
export const oldStatus = (record: CostRecord) =>
  record.depositRefunded ? OLD_STATUS.refunded : record.depositStatusMode === "manual" && record.depositStatus ? OLD_STATUS[record.depositStatus] ?? null : null;

/** 25000000 → "25.000.000 đ" */
export function showMoney(value: number, currency: CostCurrency, lang: "vi" | "en"): string {
  const number = new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: 2 }).format(value);
  return `${number} ${currency === "VND" ? "đ" : currency}`;
}

/**
 * The typed amount, or null when it is not one. Dots, commas and spaces between
 * thousands are fine. For TWD and USD a last dot or comma with one or two
 * digits behind it starts the decimals.
 */
export function readMoney(typed: string, currency: CostCurrency): number | null {
  const text = typed.replace(/\s/g, "");
  const cents = currency === "VND" ? null : /^(.*\d)[.,](\d{1,2})$/.exec(text);
  const whole = cents ? cents[1] : text;
  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(whole)) return null;
  const value = Number(`${whole.replace(/[.,]/g, "")}.${cents?.[2] ?? 0}`);
  return value <= 999_999_999_999.99 ? value : null;
}

export const pendingTotal = (record?: CostRecord | null) =>
  (record?.receipts ?? []).filter((receipt) => receipt.status === "pending").reduce((sum, receipt) => sum + Math.round(receipt.amount * 100), 0) / 100;

/** The record of this application, and everything else as history. Old data can have several for one application: the newest one is in use. */
export function splitCosts(records: CostRecord[], applicationId?: string) {
  const current = applicationId ? records.find((record) => record.application_id === applicationId) ?? null : null;
  return { current, earlier: records.filter((record) => record !== current) };
}

/** An admin can remove a record made by mistake, not one with receipts entered since. */
export const canDeleteCosts = (record: CostRecord) => !(record.receipts ?? []).some((receipt) => !receipt.carriedOver);
