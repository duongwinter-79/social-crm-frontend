import type { Order } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { EMPTY_ORDER_FILTER, filterOrders, orderRegions } from "./order-filter";

const order = (id: string, patch: Partial<Order>) => ({ id, name: id, orderNumber: id.charCodeAt(0) - 96, state: "open", genderRequired: "both", ...patch }) as Order;
const orders = [
  order("a", { name: "Cơ khí Đài Bắc", region: "Đài Bắc", genderRequired: "male" }),
  order("b", { name: "Điện tử", region: "Đào Viên ", genderRequired: "female", state: "expired" }),
  order("c", { name: "Thực phẩm", region: "Đài Bắc", liaison: "Chị Hoa" })
];
const ids = (patch: Partial<typeof EMPTY_ORDER_FILTER>) => filterOrders(orders, { ...EMPTY_ORDER_FILTER, ...patch }).map((o) => o.id);

describe("order filter", () => {
  it("finds words in any order, without accents", () => {
    expect(ids({})).toEqual(["a", "b", "c"]);
    expect(ids({ search: "dai bac co khi" })).toEqual(["a"]);
    expect(ids({ search: "HOA" })).toEqual(["c"]);
    expect(ids({ search: "dh-02" })).toEqual(["b"]);
    expect(ids({ search: "không có" })).toEqual([]);
  });

  it("filters by the status people see", () => {
    expect(ids({ status: "open" })).toEqual(["a", "c"]);
    expect(ids({ status: "expired" })).toEqual(["b"]);
  });

  it("keeps orders open to everyone when a gender is chosen", () => {
    expect(ids({ gender: "male" })).toEqual(["a", "c"]);
    expect(ids({ gender: "female", region: "Đào Viên" })).toEqual(["b"]);
  });

  it("lists each region once", () => expect(orderRegions(orders)).toHaveLength(2));
});
