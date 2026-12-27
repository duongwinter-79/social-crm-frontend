import type { Lead } from "@social-crm/api";
import { formatDay, vietnamToday } from "../milestones/milestones";

/**
 * Birth date, age, height and weight on screen. The same rules as the server
 * (person-data.util.ts), which checks everything again.
 */

const isRealDay = (day: string) => {
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
};

/** DD/MM/YYYY as staff type it, or a saved YYYY-MM-DD. `undefined` unless it is a real day up to today; blank is null. */
export function parseDay(typed: string, today = vietnamToday()): string | null | undefined {
  const value = typed.trim();
  if (!value) return null;
  const dmy = value.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const day = dmy ? `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}` : value;
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && isRealDay(day) && day >= "1900-01-01" && day <= today ? day : undefined;
}

/** A saved day as DD/MM/YYYY; anything else as it is. */
export const showDay = (day: string) => (/^\d{4}-\d{2}-\d{2}$/.test(day) ? formatDay(day) : day);

/** Full years today. The birth date counts only when it agrees with the birth year. */
export function ageOn(day: string, birthDate: string | null | undefined, birthYear?: number | null): number | null {
  const year = Number(day.slice(0, 4));
  if (birthDate && (birthYear == null || Number(birthDate.slice(0, 4)) === birthYear)) {
    return year - Number(birthDate.slice(0, 4)) - (day.slice(5) < birthDate.slice(5) ? 1 : 0);
  }
  return typeof birthYear === "number" && birthYear > 1900 ? year - birthYear : null;
}

/** The age of a person in a list: verified details first, then what was read from the chat. */
export function leadAge(lead: Lead, today = vietnamToday()): number | null {
  const verified = (lead.verifiedProfileData ?? {}) as Record<string, unknown>;
  const read = (lead.aiExtractedData ?? {}) as Record<string, unknown>;
  const number = (value: unknown) => (typeof value === "number" && value > 0 ? value : null);
  const birthYear = number(verified.birthYear) ?? number(lead.birthYear) ?? number(read.birthYear);
  const birthDate = lead.dateOfBirth ?? (typeof read.dateOfBirth === "string" ? parseDay(read.dateOfBirth, today) : null);
  return ageOn(today, birthDate, birthYear) ?? number(verified.age) ?? number(read.age);
}

/** 165, 165.5 or 165,25. Blank is null; `undefined` when it is not a measurement, zero included. */
export function parseMeasurement(typed: string): number | null | undefined {
  const value = typed.trim();
  if (!value) return null;
  const number = /^\d{1,3}([.,]\d{1,2})?$/.test(value) ? Number(value.replace(",", ".")) : 0;
  return number > 0 ? number : undefined;
}

const USUAL = { height: [120, 230], weight: [25, 250] } as const;

/** A value to check once more. It can still be saved. */
export function isUnusual(field: keyof typeof USUAL, typed: string): boolean {
  const value = parseMeasurement(typed);
  return typeof value === "number" && (value < USUAL[field][0] || value > USUAL[field][1]);
}

/** Six months after the issue date, or the last day of that month. */
export function sixMonthsLater(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + 6, 0));
  last.setUTCDate(Math.min(date, last.getUTCDate()));
  return last.toISOString().slice(0, 10);
}
