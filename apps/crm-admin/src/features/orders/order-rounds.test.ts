import type { Order, OrderPerson } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { EMPTY_ORDER_FORM, halfAgeRange, newRoundForm, ORDER_FORM_KEYS, orderPayload, orderToForm, OVERVIEW_SECTIONS, CRITERIA_SECTIONS, extractedEdits, sameFactoryOrders, withoutExtracted } from "./order-form";
import { orderHistoryLines, orderHistoryTitle } from "./order-history";
import { interviewRows } from "./order-people";
import { deadlineText, orderCode } from "./order-status";

const old = {
  id: "o1", orderNumber: 3, name: "Cơ khí", status: "closed", region: "Đài Trung", factoryNameLocal: "玉鼎電機", liaison: "Chị Hoa",
  genderRequired: "male", experienceRequired: true, ageRange: { min: 20, max: 35 }, heightMin: 160, excludedCandidateRegions: ["Nghệ An"],
  quantity: 12, deadline: "2026-11-30", interviewDate: "2026-12-05", salaryRange: "32.000 TWD", expectedCost: "5.000 USD", dateReceived: "2026-10-01",
} as Order;
const vi = (value: { en: string; vi: string }) => value.vi;

describe("order rounds", () => {
  it("shows every field once", () => {
    const shown = [...OVERVIEW_SECTIONS, ...CRITERIA_SECTIONS].flatMap((section) => section.keys);
    expect([...shown].sort()).toEqual([...ORDER_FORM_KEYS].sort());
  });

  it("copies the factory, the job and the criteria, never numbers, dates, pay or cost", () => {
    const form = newRoundForm(old);
    expect([form.name, form.region, form.factoryNameLocal, form.ageMin, form.heightMin, form.excludedCandidateRegions]).toEqual(["Cơ khí", "Đài Trung", "玉鼎電機", "20", "160", "Nghệ An"]);
    for (const key of ["quantity", "deadline", "interviewDate", "salaryRange", "expectedCost", "dateReceived"] as const) expect(form[key]).toBe("");
  });

  it("sends only what changed", () => {
    const saved = orderToForm(old);
    expect(orderPayload(saved, saved)).toEqual({});
    expect(orderPayload({ ...saved, ageMax: "40", salaryRange: " ", quantity: "8" }, saved)).toEqual({ ageRange: { min: 20, max: 40 }, salaryRange: null, quantity: 8 });
    expect(orderPayload({ ...saved, ageMin: "", ageMax: "" }, saved)).toEqual({ ageRange: null });
    expect(orderPayload(EMPTY_ORDER_FORM)).toMatchObject({ genderRequired: "both", experienceRequired: false, acceptsReturnees: null, deadline: null });
    expect(halfAgeRange({ ...saved, ageMax: "" })).toBe(true);
  });

  it("puts a changed Word file over the copied round", () => {
    const form = { ...newRoundForm(old), ...extractedEdits({ quantity: 6, ageMin: 18, existingVnWorkers: true }) };
    expect([form.quantity, form.ageMin, form.ageMax, form.existingVnWorkers, form.region]).toEqual(["6", "18", "35", "true", "Đài Trung"]);
  });

  it("takes only the document out again, not what was typed beside it", () => {
    // Typed before: the name and the number. Then the document filled in two fields, and the region was typed.
    const before = { quantity: "3", ageMin: undefined };
    const edits = { name: "Đơn A", quantity: "6", ageMin: "18", region: "Đài Bắc" };
    expect(withoutExtracted(edits, before)).toEqual({ name: "Đơn A", quantity: "3", region: "Đài Bắc" });
  });

  it("finds the earlier orders of a factory, newest first", () => {
    const orders = [old, { ...old, id: "o2", orderNumber: 7 }, { ...old, id: "o3", orderNumber: 9, factoryNameLocal: "Khác" }, { ...old, id: "o4", orderNumber: 10, factoryNameLocal: null }];
    expect(sameFactoryOrders(orders, orderToForm(old)).map(orderCode)).toEqual(["DH-07", "DH-03"]);
    expect(sameFactoryOrders(orders, EMPTY_ORDER_FORM)).toEqual([]);
  });

  it("counts the deadline day itself", () => {
    expect(deadlineText({ status: "open", deadline: "2027-01-10" }, "2027-01-08").vi).toBe("10/01/2027 (còn 2 ngày)");
    expect(deadlineText({ status: "open", deadline: "2027-01-10" }, "2027-01-10").vi).toContain("hôm nay là ngày cuối");
    expect(deadlineText({ status: "open", deadline: "2027-01-10" }, "2027-01-11").vi).toContain("đã qua");
    expect(deadlineText({ status: "closed", deadline: "2027-01-10" }, "2027-01-08").vi).toBe("10/01/2027");
  });

  it("writes the old and the new value in the history", () => {
    const entry = { id: "1", at: "", actor: "a", action: "admin.order.update", changes: [
      { field: "deadline", from: null, to: "2027-01-20" }, { field: "ageRange", from: { min: 20, max: 35 }, to: { min: 18, max: 35 } },
      { field: "genderRequired", from: "both", to: "female" }, { field: "acceptsReturnees", from: true, to: null }, { field: "status", from: "open", to: "paused" },
    ] };
    expect(orderHistoryLines(entry, vi)).toEqual(["Hạn tuyển: chưa có → 20/01/2027", "Độ tuổi: 20–35 → 18–35", "Yêu cầu giới tính: Cả nam và nữ → Nữ", "Nhận lao động đi về: Nhận → chưa có", "Trạng thái: Đang tuyển → Tạm dừng"]);
    expect(orderHistoryTitle(entry).vi).toBe("Tạm dừng tuyển");
    expect(orderHistoryTitle({ ...entry, changes: [{ field: "status", from: "closed", to: "paused" }] }).vi).toBe("Mở lại đơn đã đóng");
    expect(orderHistoryLines({ ...entry, changes: undefined }, vi)[0]).toContain("chưa lưu nội dung");
  });

  it("lists the next interviews first and names every result", () => {
    const person = (applicationId: string, patch: Partial<OrderPerson>) => ({ applicationId, status: "interview_scheduled", interviewDate: null, situation: null, closedAs: null, ...patch }) as OrderPerson;
    const rows = interviewRows([
      person("none", { status: "referred" }),
      person("passed", { status: "signing", interviewDate: "2027-01-02" }),
      person("late", { interviewDate: "2027-01-05" }),
      person("next", { interviewDate: "2027-01-10" }),
      person("later", { interviewDate: "2027-01-12", situation: "postponed" }),
      person("failed", { status: "interview_failed", interviewDate: "2027-01-01" }),
      person("left", { status: "withdrawn", closedAs: "withdrawn" }),
    ], "2027-01-10");
    expect(rows.map((row) => [row.applicationId, row.result.vi])).toEqual([
      ["next", "Chờ phỏng vấn"], ["later", "Hoãn phỏng vấn"], ["late", "Chưa ghi kết quả"], ["passed", "Đạt"], ["failed", "Không đạt"], ["none", "Chưa có lịch"],
    ]);
  });
});
