import { describe, expect, it } from "vitest";
import type { ApplicationRecord } from "@social-crm/api";
import {
  applicationStatusOptions,
  applicationToDraft,
  hasApplicationNextStatus,
  isCreateStage,
  isDraftDirty,
  requiresInterviewDate,
  closingsFor,
  isRecruiting,
} from "./application-logic";
import { matchReason } from "./match-reason";

function app(overrides: Partial<ApplicationRecord> = {}): ApplicationRecord {
  return { id: "A1", lead_id: "L1", order_id: "O1", status: "matching", revision: 1, ...overrides };
}

describe("application state machine", () => {
  it("offers only valid next statuses plus the current one", () => {
    expect(applicationStatusOptions("matching")).toEqual(["matching", "referred"]);
    expect(applicationStatusOptions("interview_scheduled")).toEqual(["interview_scheduled", "interview_passed"]);
  });

  it("terminal statuses expose no further transitions", () => {
    expect(hasApplicationNextStatus("ready_to_depart")).toBe(false);
    expect(hasApplicationNextStatus("interview_failed")).toBe(false);
    expect(hasApplicationNextStatus("matching")).toBe(true);
  });

  it("interview_scheduled requires an interview date", () => {
    expect(requiresInterviewDate("interview_scheduled")).toBe(true);
    expect(requiresInterviewDate("referred")).toBe(false);
  });

  it("isCreateStage gates on qualified or matching only", () => {
    expect(isCreateStage("qualified")).toBe(true);
    expect(isCreateStage("matching")).toBe(true);
    expect(isCreateStage("new")).toBe(false);
    expect(isCreateStage(null)).toBe(false);
  });

  it("only an admin can cancel or move to another order, and only an interview can be failed", () => {
    expect(closingsFor("interview_scheduled", false)).toEqual(["failed", "rejected", "withdrawn"]);
    expect(closingsFor("signing", false)).toEqual(["rejected", "withdrawn"]);
    expect(closingsFor("signing", true)).toEqual(["rejected", "withdrawn", "cancelled", "transferred"]);
  });

  it("only an open order recruits", () => {
    expect(isRecruiting({ state: "open" })).toBe(true);
    for (const state of ["draft", "paused", "full", "expired", "closed"] as const) expect(isRecruiting({ state })).toBe(false);
  });

  it("shows the engine's reasons in Vietnamese, and an unknown one as it is", () => {
    expect(matchReason("Candidate's home province (Nghệ An) is excluded by this order").vi).toBe("Đơn hàng không nhận ứng viên ở Nghệ An.");
    expect(matchReason("Something new").vi).toBe("Something new");
  });

  it("a draft is dirty only after a change", () => {
    const a = app({ status: "matching", interviewDate: null });
    const clean = applicationToDraft(a);
    expect(isDraftDirty(a, clean)).toBe(false);
    expect(isDraftDirty(a, { ...clean, status: "referred" })).toBe(true);
  });
});
