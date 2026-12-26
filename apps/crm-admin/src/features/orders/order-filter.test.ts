import type { Order } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { EMPTY_ORDER_FILTER, filterOrders, orderRegions } from "./order-filter";

const order = (id: string, patch: Partial<Order>) => ({ id, name: id, genderRequired: "both", ...patch }) as Order;
const orders = [
  order("a", { name: "Cơ khí Đài Bắc", region: "Đài Bắc", genderRequired: "male", recruitmentStatus: "recruiting" }),
  order("b", { name: "Điện tử", region: "Đào Viên ", genderRequired: "female", recruitmentStatus: "cancelled" }),
  order("c", { name: "Thực phẩm", region: "Đài Bắc", liaison: "Chị Hoa" })
];
const ids = (patch: Partial<typeof EMPTY_ORDER_FILTER>) => filterOrders(orders, { ...EMPTY_ORDER_FILTER, ...patch }).map((o) => o.id);

describe("order filter", () => {
  it("finds words in any order, without accents", () => {
    expect(ids({})).toEqual(["a", "b", "c"]);
    expect(ids({ search: "dai bac co khi" })).toEqual(["a"]);
    expect(ids({ search: "HOA" })).toEqual(["c"]);
    expect(ids({ search: "không có" })).toEqual([]);
  });

  it("counts an order without a status as recruiting", () => {
    expect(ids({ status: "recruiting" })).toEqual(["a", "c"]);
    expect(ids({ status: "cancelled" })).toEqual(["b"]);
  });

  it("keeps orders open to everyone when a gender is chosen", () => {
    expect(ids({ gender: "male" })).toEqual(["a", "c"]);
    expect(ids({ gender: "female", region: "Đào Viên" })).toEqual(["b"]);
  });

  it("lists each region once", () => expect(orderRegions(orders)).toHaveLength(2));
});
