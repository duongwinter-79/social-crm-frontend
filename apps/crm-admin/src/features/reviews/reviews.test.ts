import { describe, expect, it } from "vitest";
import type { LeadReview } from "@social-crm/api";
import { reviewForm, reviewFormProblem, reviewStatus, reviewTopic } from "./reviews";

const TODAY = "2026-12-27";
const saved: LeadReview = {
  topic: "order", status: "unchecked", outdated: false, evidence: false, reason: null, assigneeUserId: null,
  assignee: null, dueOn: null, revision: 0, updatedBy: null, updatedAt: null
};
const problem = (review: Partial<LeadReview>, form: object) => reviewFormProblem({ ...saved, ...review }, { ...reviewForm(saved), ...form }, TODAY)?.vi ?? null;

describe("checks of a file", () => {
  it("needs evidence for ok, and a reason and a person for an issue", () => {
    expect(problem({}, { status: "ok" })).toMatch(/ứng tuyển còn hiệu lực/);
    expect(problem({ evidence: true }, { status: "ok" })).toBeNull();
    expect(problem({}, { status: "unchecked" })).toBeNull();
    expect(problem({}, { status: "issue", assigneeUserId: "u" })).toMatch(/vướng mắc là gì/);
    expect(problem({}, { status: "issue", reason: "Thiếu ảnh" })).toMatch(/người phụ trách/);
    expect(problem({}, { status: "issue", reason: "Thiếu ảnh", assigneeUserId: "u" })).toBeNull();
  });

  it("refuses a new due date in the past, but keeps one that has passed", () => {
    const issue = { status: "issue", reason: "Thiếu ảnh", assigneeUserId: "u", dueOn: "2026-12-26" };
    expect(problem({}, issue)).toMatch(/trước hôm nay/);
    expect(problem({ dueOn: "2026-12-26" }, issue)).toBeNull();
  });

  it("shows a value it does not know", () => {
    expect(reviewTopic("cost").vi).toBe("Chi phí");
    expect(reviewTopic("other").vi).toBe("other");
    expect(reviewStatus("other").value).toBe("unchecked");
  });
});
