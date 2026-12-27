import type { ApplicationRecord } from "@social-crm/api";
import { currentSlot } from "../applications/slots";

const RECRUITMENT = { en: "Recruitment", vi: "Tuyển dụng" };
const DOCUMENTS = { en: "Documents", vi: "Hồ sơ, giấy tờ" };
const ADMIN = { en: "Admin (slots)", vi: "Quản trị (phân suất)" };

/** Who does the next step. Follows the rights: document staff follow the contract, the visa and the flight. */
export function nextStepTeam(status: string, application?: Pick<ApplicationRecord, "status" | "slots" | "positionPending"> | null) {
  if (status === "departed" || status === "disqualified") return null;
  if (application?.status === "interview_passed" && !currentSlot(application)) return application.positionPending ? RECRUITMENT : ADMIN;
  if (status === "interview_passed" || status === "contract_signed" || status === "visa_processing") return DOCUMENTS;
  return RECRUITMENT;
}
