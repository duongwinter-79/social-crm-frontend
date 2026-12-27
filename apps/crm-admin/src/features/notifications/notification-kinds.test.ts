import type { NotificationGroup } from "@social-crm/api";
import { expect, it } from "vitest";
import { knownGroups } from "./notification-kinds";

it("leaves out a kind from a newer server instead of failing", () => {
  const group = (kind: string) => ({ kind, total: 1, items: [] }) as unknown as NotificationGroup;
  expect(knownGroups([group("departure_due"), group("something_new")]).map(({ kind }) => kind)).toEqual(["departure_due"]);
});
