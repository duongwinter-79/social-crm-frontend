import type { LeadHistoryEntry } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { historyDetails, historyTitle } from "./lead-history";
import { nextStepTeam } from "./next-step-team";

const same = (value: string) => value;
const details = (entry: Partial<LeadHistoryEntry>) =>
  historyDetails({ id: "1", at: "", actor: "a", system: false, action: "x", ...entry }, {
    copy: (value) => value.en,
    formatStatus: same,
    formatDocumentType: same,
    formatFieldLabel: same
  });

describe("lead history", () => {
  it("names an action, and still shows one it does not know", () => {
    expect(historyTitle({ action: "lead.pause" }).vi).toBe("Tạm dừng hồ sơ");
    expect(historyTitle({ action: "something.new" }).en).toBe("Record updated");
  });

  it("says what changed", () => {
    expect(details({ from: "new", to: "contacted" })).toEqual(["new → contacted"]);
    expect(details({ orderName: "O1", dates: { visaDate: "2026-12-26", flightDate: null } })).toEqual(["Order O1", "Visa: 26/12/2026", "Flight: removed"]);
    expect(details({ orderName: "O1", positions: { worker: "A", factory: null } })).toEqual(["Order O1", "Worker: A", "Factory: not chosen"]);
    expect(details({ situation: "no_show" })).toEqual(["Missed the interview"]);
    expect(details({ fields: ["phone", "region"] })).toEqual(["phone, region"]);
  });

  it("shows how an application ended instead of its status", () => {
    expect(details({ closedAs: "withdrawn", from: "applied", to: "withdrawn" })).toHaveLength(1);
  });
});

describe("who does the next step", () => {
  it("follows the visa", () => {
    expect(nextStepTeam("new")?.en).toBe("Recruitment");
    expect(nextStepTeam("contract_signed")?.en).toBe("Documents");
    expect(nextStepTeam("visa_processing", { status: "ready_to_depart", visaStatus: "in_progress" })?.en).toBe("Documents");
    expect(nextStepTeam("visa_processing", { status: "ready_to_depart", visaStatus: "received" })?.en).toBe("Finance");
    expect(nextStepTeam("interview_passed", { status: "interview_passed", slots: [] })?.en).toBe("Admin (slots)");
    expect(nextStepTeam("interview_passed", { status: "interview_passed", slots: [], positionPending: true })?.en).toBe("Recruitment");
    expect(nextStepTeam("departed")).toBeNull();
  });
});
