import { isOpenApplication } from "../applications/application-logic";
import type { ApplicationRecord } from "@social-crm/api";

const SELECTED = ["interview_passed", "signing", "ready_to_depart"];

/** Selected for the order: from here a contract and a visa can be recorded. */
export const isSelected = (application: Pick<ApplicationRecord, "status">) => SELECTED.includes(application.status);

/** The application the person is leaving on, or the open one. A closed one keeps its dates in the history. */
export function pickPlacement(applications: ApplicationRecord[]): ApplicationRecord | null {
  return applications.find((a) => a.departedOn) ?? applications.find(isSelected) ?? applications.find(isOpenApplication) ?? null;
}

/** Today in Vietnam as YYYY-MM-DD, whatever the computer's time zone. */
export function vietnamToday(now = new Date()): string {
  return new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

/** 2026-12-26 → 26/12/2026 */
export const formatDay = (day: string) => day.split("-").reverse().join("/");

/** 26/12/2026 08:30 VN578, as far as it is known. */
export const formatFlight = ({ flightDate, flightTime, flightNumber }: Pick<ApplicationRecord, "flightDate" | "flightTime" | "flightNumber">) =>
  [flightDate && formatDay(flightDate), flightTime, flightNumber].filter(Boolean).join(" ");

export interface ContractVisaForm {
  contractDate: string;
  visaStatus: string;
  visaDate: string;
  reason: string;
}

export function removesSavedDate(saved: ApplicationRecord, form: ContractVisaForm): boolean {
  return Boolean((saved.contractDate && !form.contractDate) || (saved.visaDate && !form.visaDate));
}

/** What to correct before saving, or null. The server checks the same rules again. */
export function contractVisaProblem(saved: ApplicationRecord, form: ContractVisaForm, today: string): { en: string; vi: string } | null {
  if (form.contractDate > today || form.visaDate > today) {
    return { en: "The contract and visa dates cannot be in the future.", vi: "Ngày ký hợp đồng và ngày cấp visa không được sau hôm nay." };
  }
  if (form.visaStatus === "received" && !form.visaDate) {
    return { en: "Enter the date the visa was issued.", vi: "Hãy nhập ngày cấp visa." };
  }
  if (form.visaDate && !form.contractDate) {
    return { en: "Enter the contract date before the visa date.", vi: "Hãy nhập ngày ký hợp đồng trước khi nhập ngày cấp visa." };
  }
  if (form.visaDate && form.visaDate < form.contractDate) {
    return { en: "The visa date cannot be before the contract date.", vi: "Ngày cấp visa không được trước ngày ký hợp đồng." };
  }
  if (removesSavedDate(saved, form) && !form.reason.trim()) {
    return { en: "Give a reason for removing the saved date.", vi: "Hãy ghi lý do xóa ngày đã lưu." };
  }
  return null;
}
