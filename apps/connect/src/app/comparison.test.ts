import { describe, expect, it } from "vitest";
import type { ComparisonField } from "@social-crm/api/connect";
import { inOrder, showValue } from "./comparison";

const row = (field: string, change: Partial<ComparisonField>): ComparisonField => ({
  field,
  chat: "x",
  confidence: "high",
  file: "x",
  confirmed: true,
  state: "same",
  earlier: [],
  lines: [],
  duplicateLeadId: null,
  ...change
});

describe("showValue", () => {
  it("shows stored codes and units in words", () => {
    expect(showValue("preferredRegions", ["dai_bac", "cao_hung"])).toBe("Taipei, Kaohsiung");
    expect(showValue("heightCm", 165)).toBe("165 cm");
    expect(showValue("fullName", "Nguyễn Văn An")).toBe("Nguyễn Văn An");
    expect(showValue("preferredRegions", [])).toBe("Not filled in");
    expect(showValue("weightKg", null)).toBe("Not filled in");
  });
});

describe("inOrder", () => {
  it("puts what needs checking first and what matches last", () => {
    const rows = [
      row("same", {}),
      row("missing", { state: "missing", file: null }),
      row("different", { state: "different" }),
      row("changed", { earlier: ["y"] }),
      row("phone", { state: "missing", duplicateLeadId: "other" })
    ];
    expect(inOrder(rows).map((item) => item.field)).toEqual(["different", "changed", "phone", "missing", "same"]);
  });
});
