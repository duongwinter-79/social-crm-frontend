import { describe, expect, it } from "vitest";
import { columnLetters, excelRemark, mappingProblem } from "./excel-import";

describe("Excel import", () => {
  it("names columns as Excel does", () => {
    expect([1, 26, 27, 52, 256].map(columnLetters)).toEqual(["A", "Z", "AA", "AZ", "IV"]);
  });

  it("needs a name and a phone, each from its own column", () => {
    expect(mappingProblem({ fullName: 1 })?.vi).toMatch(/số điện thoại/);
    expect(mappingProblem({ fullName: 1, phone: 1 })?.vi).toMatch(/một thông tin/);
    expect(mappingProblem({ fullName: 1, phone: 2 })).toBeNull();
  });

  it("explains a problem in a sentence, also one it does not know", () => {
    expect(excelRemark({ field: "phone", code: "duplicate_in_crm" }).vi).toBe("Số điện thoại đã có hồ sơ trong CRM.");
    expect(excelRemark({ field: "new", code: "new" }).vi).toBe("new cần được kiểm tra lại.");
  });
});
