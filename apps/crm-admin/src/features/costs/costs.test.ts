import type { CostRecord, Receipt } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { canDeleteCosts, oldStatus, pendingTotal, readMoney, showMoney, splitCosts } from "./costs";

const receipt = (amount: number, status: Receipt["status"], carriedOver = false) => ({ id: `${amount}`, amount, status, carriedOver }) as Receipt;
const record = (id: string, more: Partial<CostRecord> = {}) => ({ id, lead_id: "l", application_id: "a", currency: "VND", agreementRevision: 1, receipts: [], ...more }) as CostRecord;

describe("amounts", () => {
  it("reads what people type", () => {
    for (const typed of ["25000000", "25.000.000", "25,000,000", " 25 000 000 "]) expect(readMoney(typed, "VND")).toBe(25_000_000);
    expect(readMoney("1,500.50", "USD")).toBe(1500.5);
    expect(readMoney("1.500,5", "TWD")).toBe(1500.5);
    expect(readMoney("1.500", "TWD")).toBe(1500);
    expect(readMoney("0", "VND")).toBe(0);
  });

  it("refuses what could be read in two ways, or is no amount", () => {
    for (const typed of ["", "25.5", "25.00.000", "2.5000", "-5", "abc", "1e9", "9999999999999"]) expect(readMoney(typed, "VND")).toBeNull();
    for (const typed of ["1.2345", ".5", "1,50.0"]) expect(readMoney(typed, "USD")).toBeNull();
  });

  it("shows the currency", () => {
    expect(showMoney(25_000_000, "VND", "vi")).toBe("25.000.000 đ");
    expect(showMoney(1500.5, "USD", "en")).toBe("1,500.5 USD");
  });
});

describe("cost records", () => {
  it("adds up only what waits", () => {
    expect(pendingTotal(record("r", { receipts: [receipt(0.1, "pending"), receipt(0.2, "pending"), receipt(5, "confirmed"), receipt(7, "rejected")] }))).toBe(0.3);
    expect(pendingTotal(null)).toBe(0);
  });

  it("keeps the costs of earlier applications apart", () => {
    const records = [record("new"), record("double"), record("old", { application_id: "b" }), record("loose", { application_id: null })];
    const { current, earlier } = splitCosts(records, "a");
    expect([current?.id, earlier.map((item) => item.id)]).toEqual(["new", ["double", "old", "loose"]]);
    expect(splitCosts(records).current).toBeNull();
  });

  it("shows a status set by hand earlier, and protects receipts from deletion", () => {
    expect(oldStatus(record("r", { depositStatus: "partial", depositStatusMode: "auto" }))).toBeNull();
    expect(oldStatus(record("r", { depositStatus: "full", depositStatusMode: "manual" }))?.vi).toBe("Đã đặt cọc đủ");
    expect(oldStatus(record("r", { depositRefunded: true }))?.vi).toBe("Đã hoàn cọc");
    expect(canDeleteCosts(record("r", { receipts: [receipt(5, "confirmed", true)] }))).toBe(true);
    expect(canDeleteCosts(record("r", { receipts: [receipt(5, "rejected")] }))).toBe(false);
  });
});
