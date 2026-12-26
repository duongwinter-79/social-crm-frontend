import type { Order } from "@social-crm/api";
import { orderCode } from "./order-status";

export type OrderFilter = { search: string; status: string; region: string; gender: string };
export const EMPTY_ORDER_FILTER: OrderFilter = { search: "", status: "", region: "", gender: "" };

/** Lower case, without accents, so "dai loan" finds "Đài Loan". */
export const plainText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();

/** The whole order list is already loaded, so this covers every page. */
export function filterOrders(orders: Order[], filter: OrderFilter): Order[] {
  const words = plainText(filter.search).split(/\s+/).filter(Boolean);
  return orders.filter((order) => {
    if (filter.status && order.state !== filter.status) return false;
    if (filter.region && (order.region ?? "").trim() !== filter.region) return false;
    // Someone looking for a man's order also wants the ones open to both.
    const genders = order.positions?.length ? order.positions.map((position) => position.genderRequired) : [order.genderRequired];
    if (filter.gender && !genders.some((gender) => !gender || gender === "both" || gender === filter.gender)) return false;
    if (!words.length) return true;
    const text = plainText([orderCode(order), order.name, order.description, order.region, order.industry, order.factoryAddress, order.factoryNameLocal, order.agentName, order.liaison, ...(order.positions ?? []).map((position) => position.name)].filter(Boolean).join(" "));
    return words.every((word) => text.includes(word));
  });
}

export const orderRegions = (orders: Order[]) =>
  [...new Set(orders.map((order) => order.region?.trim()).filter((region): region is string => Boolean(region)))].sort((a, b) => a.localeCompare(b, "vi"));
