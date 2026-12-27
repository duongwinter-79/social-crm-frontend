import type { ApplicationRecord } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { slotActions, slotLabel, slotOfApplication, type SlotCase } from "./slots";

const may = { assign: true, release: true };
const passed: SlotCase = { applicationId: "a", revision: 1, status: "interview_passed", slot: null, waitReason: null, hasMilestone: false };
const slot = { id: "s", assignedAt: "2026-12-01T00:00:00Z", carriedOver: false, note: null };

describe("slots", () => {
  it("shows a slot only from a passed interview on, and longer when an ended application still holds one", () => {
    expect(slotLabel({ ...passed, status: "interview_scheduled" })).toBeNull();
    expect(slotLabel(passed)?.label.vi).toBe("Đạt, chờ phân suất");
    expect(slotLabel({ ...passed, waitReason: "Hết suất" })?.label.vi).toBe("Trong danh sách chờ suất");
    expect(slotLabel({ ...passed, slot, status: "signing" })?.label.vi).toBe("Đã phân suất");
    expect(slotLabel({ ...passed, slot, status: "withdrawn" })?.label.vi).toBe("Suất chưa nhả");
    expect(slotLabel({ ...passed, status: "withdrawn" })).toBeNull();
  });

  it("offers only what the server would accept", () => {
    expect(slotActions(passed, may)).toEqual(["assign", "wait"]);
    expect(slotActions({ ...passed, waitReason: "Hết suất" }, may)).toEqual(["assign", "wait_end"]);
    expect(slotActions({ ...passed, slot }, may)).toEqual(["release"]);
    expect(slotActions({ ...passed, slot, hasMilestone: true }, may)).toEqual([]);
    expect(slotActions({ ...passed, slot, status: "signing" }, may)).toEqual([]);
    expect(slotActions({ ...passed, slot, status: "withdrawn", hasMilestone: true }, may)).toEqual(["release"]);
    expect(slotActions(passed, { assign: false, release: false })).toEqual([]);
  });

  it("lets a later step from before slots existed get one", () => {
    for (const status of ["signing", "ready_to_depart"]) {
      expect(slotLabel({ ...passed, status })?.label.vi).toBe("Chưa phân suất");
      expect(slotActions({ ...passed, status }, may)).toEqual(["assign"]);
      expect(slotActions({ ...passed, status, positionPending: true }, may)).toEqual([]);
    }
    expect(slotActions({ ...passed, status: "withdrawn" }, may)).toEqual([]);
  });

  it("gives no slot while the factory still has to choose the position", () => {
    const pending = { ...passed, positionPending: true };
    expect(slotLabel(pending)?.label.vi).toBe("Đạt, chờ xếp vị trí");
    expect(slotActions(pending, may)).toEqual(["wait"]);
  });

  it("reads the slot that is not released", () => {
    const application = { id: "a", revision: 2, status: "interview_passed", slots: [{ ...slot, releasedAt: "2026-12-02T00:00:00Z" }, { ...slot, id: "t", releasedAt: null }] } as unknown as ApplicationRecord;
    expect(slotOfApplication(application).slot?.id).toBe("t");
  });
});
