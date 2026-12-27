import { describe, expect, it } from "vitest";
import type { ApplicationRecord } from "@social-crm/api";
import { contractVisaProblem, formatDay, pickPlacement, vietnamToday } from "./milestones";

const app = (over: Partial<ApplicationRecord> = {}): ApplicationRecord => ({ id: "a", lead_id: "l", order_id: "o", status: "signing", revision: 1, ...over });
const form = (over = {}) => ({ contractDate: "", visaStatus: "", visaDate: "", reason: "", ...over });
const TODAY = "2026-12-26";

describe("milestones", () => {
  it("uses the application the person is leaving on, not a newer closed one", () => {
    const active = app({ id: "active", status: "ready_to_depart" });
    expect(pickPlacement([app({ id: "closed", status: "withdrawn" }), active])).toBe(active);
    expect(pickPlacement([app({ id: "matching", status: "matching" })])?.id).toBe("matching");
    expect(pickPlacement([])).toBeNull();
    expect(pickPlacement([app({ id: "closed", status: "withdrawn" })])).toBeNull();
  });

  it("counts days in Vietnam", () => {
    expect(vietnamToday(new Date("2026-12-25T17:00:00Z"))).toBe("2026-12-26");
    expect(formatDay("2026-12-05")).toBe("05/12/2026");
  });

  it("checks contract and visa dates before saving", () => {
    const problem = (over: object, saved = app()) => contractVisaProblem(saved, form(over), TODAY)?.en ?? null;
    expect(problem({ contractDate: "2026-12-01" })).toBeNull();
    expect(problem({ contractDate: "2026-12-01", visaStatus: "received", visaDate: "2026-12-20" })).toBeNull();
    expect(problem({ contractDate: "2026-12-27" })).toMatch(/future/);
    expect(problem({ contractDate: "2026-12-01", visaStatus: "received" })).toMatch(/visa was issued/);
    expect(problem({ visaStatus: "received", visaDate: "2026-12-20" })).toMatch(/contract date before/);
    expect(problem({ contractDate: "2026-12-21", visaStatus: "received", visaDate: "2026-12-20" })).toMatch(/before the contract/);
    expect(problem({}, app({ contractDate: "2026-12-01" }))).toMatch(/reason/);
    expect(problem({ reason: "Nhập nhầm" }, app({ contractDate: "2026-12-01" }))).toBeNull();
  });
});
