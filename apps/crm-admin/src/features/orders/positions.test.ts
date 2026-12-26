import type { Order, OrderPosition } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { needsRecheck, takesReserves } from "../applications/application-logic";
import { filterOrders, EMPTY_ORDER_FILTER } from "./order-filter";
import { orderHistoryLines, orderHistoryTitle } from "./order-history";
import { criteriaSummary, positionForm, positionPayload, positionProblem } from "./positions";

const vi = (value: { en: string; vi: string }) => value.vi;
const position = {
  id: "p1", name: "Lắp ráp", quantity: 3, status: "open", state: "open", slots: 0, genderRequired: "female", ageRange: { min: 20, max: 35 }, heightMin: 155, weightMin: null,
  educationLevel: null, maritalStatusRequired: "any", experienceRequired: false, acceptsReturnees: false, excludedCandidateRegions: ["Nghệ An"], requirements: null, criteriaVersion: 1,
} as OrderPosition;
const order = { id: "o1", name: "Đơn điện tử", state: "open", quantity: 9, genderRequired: "male", ageRange: { min: 18, max: 30 }, heightMin: 160, salaryRange: "30.000", requirements: "Ghi chú của đơn", experienceRequired: true } as Order;

describe("positions", () => {
  it("starts from the criteria of the order, without its name, number and notes", () => {
    const form = positionForm(order);
    expect([form.name, form.quantity, form.requirements, form.genderRequired, form.ageMin, form.heightMin, form.salaryRange]).toEqual(["", "", "", "male", "18", "160", ""]);
  });

  it("sends only fields of a position, and only what changed", () => {
    const sent = positionPayload({ ...positionForm(order), name: " Kiểm hàng ", quantity: "2" });
    expect(sent).toMatchObject({ name: "Kiểm hàng", quantity: 2, genderRequired: "male", ageRange: { min: 18, max: 30 }, experienceRequired: true });
    expect(Object.keys(sent)).not.toContain("salaryRange");
    expect(Object.keys(sent)).not.toContain("region");
    const saved = positionForm(order, position);
    expect(positionPayload(saved, saved)).toEqual({});
    expect(positionPayload({ ...saved, ageMax: "40" }, saved)).toEqual({ ageRange: { min: 20, max: 40 } });
  });

  it("asks for a name, a number and both ages", () => {
    const form = positionForm(order, position);
    expect(positionProblem(form)).toBeNull();
    for (const wrong of [{ name: " " }, { quantity: "0" }, { quantity: "" }, { ageMin: "" }, { ageMin: "40" }]) expect(positionProblem({ ...form, ...wrong })).not.toBeNull();
  });

  it("shows only what the position asks for", () => {
    expect(criteriaSummary(position, vi)).toBe("Nữ · 20–35 tuổi · Cao từ 155 cm · Không nhận lao động đi về · Không nhận người ở Nghệ An");
  });

  it("finds an order by its positions", () => {
    const divided = { ...order, positions: [position] };
    const found = (filter: object, item: Order) => filterOrders([item], { ...EMPTY_ORDER_FILTER, ...filter }).length;
    expect([found({ gender: "female" }, divided), found({ gender: "male" }, divided), found({ gender: "female" }, order), found({ gender: "male" }, order)]).toEqual([1, 0, 0, 1]);
    expect(found({ search: "lap rap" }, divided)).toBe(1);
  });

  it("names the position in the order's history", () => {
    const entry = { id: "1", at: "", actor: "a", position: "Lắp ráp" };
    expect(vi(orderHistoryTitle({ ...entry, action: "order.position.add" }))).toBe("Thêm vị trí “Lắp ráp”");
    const stop = { ...entry, action: "order.position.update", changes: [{ field: "status", from: "open", to: "stopped" }] };
    expect(vi(orderHistoryTitle(stop))).toBe("Dừng tuyển vị trí “Lắp ráp”");
    expect(orderHistoryLines(stop, vi)).toEqual(["Trạng thái: Đang tuyển → Dừng tuyển"]);
    expect(orderHistoryLines({ ...entry, action: "order.position.update", changes: [{ field: "name", from: "A", to: "B" }] }, vi)).toEqual(["Tên vị trí: A → B"]);
  });
});

describe("new check after a change of the criteria", () => {
  const application = { status: "referred", criteriaVersion: 1, order: { criteriaVersion: 2 } as Order };
  it("compares with the position when there is one, and stops at a passed interview", () => {
    expect(needsRecheck(application)).toBe(true);
    expect(needsRecheck({ ...application, position: { id: "p", name: "p", criteriaVersion: 1 } })).toBe(false);
    expect(needsRecheck({ ...application, criteriaVersion: 2 })).toBe(false);
    expect(needsRecheck({ ...application, status: "interview_passed" })).toBe(false);
    expect(needsRecheck({ ...application, positionPending: true })).toBe(false);
    // An order from an older answer without the number.
    expect(needsRecheck({ ...application, order: {} as Order })).toBe(false);
  });

  it("takes reserves on a full order, not on a paused one", () => {
    expect((["open", "full", "paused", "expired"] as const).map((state) => takesReserves({ state }))).toEqual([true, true, false, false]);
  });
});
