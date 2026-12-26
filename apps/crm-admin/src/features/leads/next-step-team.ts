import type { ApplicationRecord } from "@social-crm/api";
import { currentSlot } from "../applications/slots";

const RECRUITMENT = { en: "Recruitment", vi: "Tuyển dụng" };
const DOCUMENTS = { en: "Documents", vi: "Hồ sơ, giấy tờ" };
const ADMIN = { en: "Admin (slots)", vi: "Quản trị (phân suất)" };
const FINANCE = { en: "Finance", vi: "Kế toán" };

/** Who does the next step. Follows the rights: documents record contract and visa, finance the flight. */
export function nextStepTeam(status: string, application?: Pick<ApplicationRecord, "status" | "slots" | "visaStatus" | "positionPending"> | null) {
  if (status === "departed" || status === "disqualified") return null;
  if (application?.status === "interview_passed" && !currentSlot(application)) return application.positionPending ? RECRUITMENT : ADMIN;
  if (status === "interview_passed" || status === "contract_signed") return DOCUMENTS;
  if (status === "visa_processing") return application?.visaStatus === "received" ? FINANCE : DOCUMENTS;
  return RECRUITMENT;
}
