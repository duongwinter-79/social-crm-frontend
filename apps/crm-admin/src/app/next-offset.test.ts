import { expect, it, vi } from "vitest";

it("asks for the next page of a history until everything is shown", async () => {
  vi.stubGlobal("window", { localStorage: { getItem: () => null } });
  const { nextOffset } = await import("@social-crm/api");
  const page = (size: number, total = 230) => ({ data: Array(size).fill(0), total });
  expect(nextOffset(page(100), [page(100)])).toBe(100);
  expect(nextOffset(page(30), [page(100), page(100), page(30)])).toBeUndefined();
  // Shorter meanwhile: an empty page ends it.
  expect(nextOffset(page(0), [page(100), page(0)])).toBeUndefined();
});
