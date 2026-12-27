import type { CriteriaException, CriterionGap } from "@social-crm/api";
import { describe, expect, it } from "vitest";
import { canRequest, gapFacts, isMandatory, readyToApprove } from "./criteria";

const gap = (more: Partial<CriterionGap> = {}, exception?: Partial<CriteriaException>): CriterionGap =>
  ({ criterion: "age", required: "20–35", actual: "38", negotiable: true, state: exception ? "pending" : "not_requested", exception: exception ? { conditions: [], response: null, ...exception } : null, ...more }) as CriterionGap;

describe("criteria exceptions", () => {
  it("says what is asked for and what the person has", () => {
    const vi = (...values: Parameters<typeof gapFacts>) => { const facts = gapFacts(...values); return [facts.required.vi, facts.actual.vi]; };
    expect(vi(gap())).toEqual(["20–35 tuổi", "38 tuổi"]);
    expect(vi(gap({ required: "–35" }))).toEqual(["đến 35 tuổi", "38 tuổi"]);
    expect(vi(gap({ required: "20–", actual: "19" }))).toEqual(["từ 20 tuổi", "19 tuổi"]);
    expect(vi(gap({ criterion: "gender", required: "female", actual: null }))).toEqual(["nữ", "chưa có thông tin"]);
    expect(vi(gap({ criterion: "height", required: "165", actual: "160" }))).toEqual(["từ 165 cm", "160 cm"]);
  });

  it("offers a request only where one can help", () => {
    expect(canRequest(gap())).toBe(true);
    expect(canRequest(gap({ negotiable: false }))).toBe(false);
    expect(canRequest(gap({ actual: null }))).toBe(false);
    expect(isMandatory(gap({ actual: null }))).toBe(true);
    expect(canRequest(gap({ state: "approved" }))).toBe(false);
    expect(canRequest(gap({ state: "review" }, {}))).toBe(true);
    expect(canRequest(gap({}, { response: "accepted" }))).toBe(false);
    expect(canRequest(gap({}, { response: "more" }))).toBe(true);
  });

  it("is ready for the decision once the factory agreed and every condition has evidence", () => {
    const condition = (evidence: string | null) => ({ text: "Khám lại", evidence, verifiedBy: null, verifiedAt: null });
    expect(readyToApprove(gap({}, {}))).toBe(false);
    expect(readyToApprove(gap({}, { response: "accepted" }))).toBe(true);
    expect(readyToApprove(gap({}, { response: "declined" }))).toBe(false);
    expect(readyToApprove(gap({}, { response: "conditional", conditions: [condition("x"), condition(null)] }))).toBe(false);
    expect(readyToApprove(gap({}, { response: "conditional", conditions: [condition("x")] }))).toBe(true);
    expect(readyToApprove(gap({ state: "review" }, { response: "accepted" }))).toBe(false);
  });
});
