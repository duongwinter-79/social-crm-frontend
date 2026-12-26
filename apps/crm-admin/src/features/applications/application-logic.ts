import type { ApplicationRecord, CandidateRef, ClosedAs, Order } from "@social-crm/api";

/**
 * Application state-machine + draft helpers.
 *
 * Extracted from applications-page so the same transition rules drive both the
 * legacy Applications table and the unified Journey workbench (§3). This is the
 * single source of truth for the candidate-to-order application status flow —
 * do not re-declare the transition map elsewhere.
 */

export const APPLICATION_STATUSES = [
  "",
  "matching",
  "referred",
  "interview_scheduled",
  "interview_passed",
  "interview_failed",
  "signing",
  "ready_to_depart",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatusValue = Exclude<(typeof APPLICATION_STATUSES)[number], "">;

export type ApplicationDraft = {
  status: string;
  interviewDate: string;
};

/** Steps forward only. An application ends through the close dialog. */
export const APPLICATION_STATUS_TRANSITIONS: Partial<Record<ApplicationStatusValue, ApplicationStatusValue[]>> = {
  matching: ["referred"],
  referred: ["interview_scheduled"],
  interview_scheduled: ["interview_passed"],
  interview_passed: ["signing"],
  signing: ["ready_to_depart"],
};

const CLOSED = ["interview_failed", "rejected", "withdrawn"];
export const isOpenApplication = (application: Pick<ApplicationRecord, "status">) => !CLOSED.includes(application.status);

export const CLOSING_LABELS: Record<ClosedAs, { en: string; vi: string }> = {
  failed: { en: "Failed the interview", vi: "Không đạt phỏng vấn" },
  rejected: { en: "Turned down", vi: "Bị từ chối" },
  withdrawn: { en: "The candidate withdrew", vi: "Ứng viên rút ứng tuyển" },
  cancelled: { en: "Application cancelled", vi: "Hủy lần ứng tuyển" },
  transferred: { en: "Moving to another order", vi: "Chuyển sang đơn khác" },
};

/** The ways this one can end. Mirrors the server: cancelling and moving are for admins. */
export function closingsFor(status: string, isAdmin: boolean): ClosedAs[] {
  const kinds: ClosedAs[] = status === "interview_scheduled" ? ["failed", "rejected", "withdrawn"] : ["rejected", "withdrawn"];
  return isAdmin ? [...kinds, "cancelled", "transferred"] : kinds;
}

/** The criteria changed after this person was checked. Mirrors the server: later than the interview it no longer counts. */
export function needsRecheck(application: Pick<ApplicationRecord, "status" | "positionPending" | "criteriaVersion" | "position" | "order">) {
  const current = (application.position ?? application.order)?.criteriaVersion;
  return ["matching", "referred", "interview_scheduled"].includes(application.status) && !application.positionPending && current != null && application.criteriaVersion !== current;
}

/** A full order takes people for the reserve list, an order that recruits takes both. */
export const takesReserves = (order: Pick<Order, "state">) => order.state === "open" || order.state === "full";

/** Only for orders from the order list or the order itself: `state` is missing on an order inside another record. */
export const isRecruiting = (order: Pick<Order, "state">) => order.state === "open";

export function isApplicationStatus(value: string): value is ApplicationStatusValue {
  return value !== "" && APPLICATION_STATUSES.includes(value as (typeof APPLICATION_STATUSES)[number]);
}

export function applicationStatusOptions(currentStatus: string) {
  const options = new Set<string>();
  if (currentStatus) options.add(currentStatus);
  if (isApplicationStatus(currentStatus)) {
    APPLICATION_STATUS_TRANSITIONS[currentStatus]?.forEach((status) => options.add(status));
  }
  return Array.from(options);
}

export function hasApplicationNextStatus(currentStatus: string) {
  return isApplicationStatus(currentStatus) && Boolean(APPLICATION_STATUS_TRANSITIONS[currentStatus]?.length);
}

export function toneForApplicationStatus(status: string) {
  if (["interview_failed", "rejected", "withdrawn"].includes(status)) return "danger" as const;
  if (["interview_passed", "signing", "ready_to_depart"].includes(status)) return "success" as const;
  if (["referred", "interview_scheduled"].includes(status)) return "warning" as const;
  return "accent" as const;
}

export function requiresInterviewDate(status: string) {
  return status === "interview_scheduled";
}

// Mirrors the backend application creation gate: any non-terminal lead status
// at or beyond QUALIFIED may create a replacement application (e.g. re-linking
// after a previous application was deleted or withdrawn at VISA_PROCESSING).
// interview_failed is excluded — the lead must first be moved back to
// matching ("rớt đơn quay về Đang ghép đơn") before a new application can be
// created.
const APPLICATION_CREATE_STAGES = new Set([
  "qualified",
  "matching",
  "matched",
  "interview_scheduled",
  "interview_passed",
  "contract_signed",
  "visa_processing",
]);

export function isCreateStage(status?: string | null) {
  return Boolean(status && APPLICATION_CREATE_STAGES.has(status));
}

export function readCandidateLeadId(candidate?: CandidateRef | null) {
  return candidate?.lead_id ?? candidate?.lead?.id ?? "";
}

export function toDateInputValue(value?: string | null) {
  if (!value) return "";
  return value.slice(0, 10);
}

export function applicationToDraft(application: ApplicationRecord): ApplicationDraft {
  return {
    status: application.status,
    interviewDate: toDateInputValue(application.interviewDate),
  };
}

export function isDraftDirty(application: ApplicationRecord, draft: ApplicationDraft) {
  const saved = applicationToDraft(application);
  return (
    draft.status !== saved.status ||
    draft.interviewDate !== saved.interviewDate
  );
}
