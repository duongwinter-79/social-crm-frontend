import { describe, expect, it } from "vitest";
import type { Lead } from "@social-crm/api";
import { ageOn, isUnusual, leadAge, parseDay, parseMeasurement, showDay, sixMonthsLater } from "./person-data";

const TODAY = "2026-12-27";

describe("person data", () => {
  it("reads a birth date as staff type it, and only real days up to today", () => {
    expect(parseDay("5/3/1998", TODAY)).toBe("1998-03-05");
    expect(parseDay("05-03-1998", TODAY)).toBe("1998-03-05");
    expect(parseDay("1998-03-05", TODAY)).toBe("1998-03-05");
    expect(parseDay("29/02/2000", TODAY)).toBe("2000-02-29");
    expect(parseDay(" ", TODAY)).toBeNull();
    for (const wrong of ["31/02/1998", "1998", "28/12/2026", "05/03/98", "01/01/1899"]) expect(parseDay(wrong, TODAY)).toBeUndefined();
    expect(showDay("1998-03-05")).toBe("05/03/1998");
    expect(showDay("5/3/19")).toBe("5/3/19");
  });

  it("counts a year only from the birthday on", () => {
    expect(ageOn(TODAY, "2008-12-28")).toBe(17);
    expect(ageOn(TODAY, "2008-12-27")).toBe(18);
    expect(ageOn(TODAY, "2008-12-28", 2005)).toBe(21);
    expect(ageOn(TODAY, null, 1998)).toBe(28);
    expect(ageOn(TODAY, null, null)).toBeNull();
  });

  it("does not show an age that was stored years ago", () => {
    const age = (lead: object) => leadAge(lead as Lead, TODAY);
    expect(age({ birthYear: 1998, dateOfBirth: "1998-12-28", aiExtractedData: { age: 25 } })).toBe(27);
    expect(age({ verifiedProfileData: { birthYear: 1998 }, aiExtractedData: { dateOfBirth: "28/12/1990" } })).toBe(28);
    expect(age({ aiExtractedData: { age: 25 } })).toBe(25);
    expect(age({})).toBeNull();
  });

  it("takes decimals with a comma or a dot and never zero", () => {
    expect(parseMeasurement("165,5")).toBe(165.5);
    expect(parseMeasurement("52.25")).toBe(52.25);
    expect(parseMeasurement("")).toBeNull();
    for (const wrong of ["0", "1m65", "165.555", "-5", "1650"]) expect(parseMeasurement(wrong)).toBeUndefined();
    expect(isUnusual("height", "16,5")).toBe(true);
    expect(isUnusual("height", "165")).toBe(false);
    expect(isUnusual("weight", "24.9")).toBe(true);
    expect(isUnusual("weight", "")).toBe(false);
  });

  it("gives judicial record no. 2 six months", () => {
    expect(sixMonthsLater("2026-08-31")).toBe("2027-02-28");
    expect(sixMonthsLater("2026-06-15")).toBe("2026-12-15");
  });
});
