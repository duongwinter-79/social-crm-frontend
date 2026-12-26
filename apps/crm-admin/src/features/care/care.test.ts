import { describe, expect, it } from "vitest";
import { careProblem, careStatus, type CareForm } from "./care";

const form: CareForm = { status: "contacted", ownerUserId: "", nextContactOn: "", issue: "", phone: "", channel: "", contactDetail: "" };
const saved = { nextContactOn: null, lastContactOn: null };
const problem = (patch: Partial<CareForm>, before = {}) => careProblem({ ...saved, ...before }, { ...form, ...patch }, "2026-12-27");

describe("careProblem", () => {
  it("accepts ordinary details", () => {
    expect(problem({ nextContactOn: "2026-12-27", phone: "+886 912-345-678" })).toBeNull();
  });
  it("lets an appointment that has passed stay, but not a new one in the past", () => {
    expect(problem({ nextContactOn: "2026-12-20" }, { nextContactOn: "2026-12-20" })).toBeNull();
    expect(problem({ nextContactOn: "2026-12-20" })?.vi).toContain("từ hôm nay");
  });
  it("refuses details that contradict each other", () => {
    expect(problem({ status: "working", issue: " " })?.vi).toContain("việc cần xử lý");
    expect(problem({ status: "resolved", nextContactOn: "2026-12-28" })?.vi).toContain("xóa ngày hẹn");
    expect(problem({ status: "new" }, { lastContactOn: "2026-12-26" })?.vi).toContain("Chưa liên hệ");
    expect(problem({ phone: "12345" })?.vi).toContain("Số liên hệ");
  });
});

it("shows a status the screen does not know as not contacted", () => {
  expect(careStatus("other" as never).value).toBe("new");
});
