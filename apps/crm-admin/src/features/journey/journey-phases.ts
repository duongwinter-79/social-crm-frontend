import type { PipelineRow } from "@social-crm/api";
import { formatDay } from "../milestones/milestones";

/**
 * Journey phase model.
 *
 * The backend `/pipeline` endpoint already aggregates every downstream signal
 * per lead (stage, candidate linkage, application status, document blockers,
 * contract, visa and flight). Costs are never part of it. This module collapses that flat row into the
 * five-phase timeline the Journey UI renders — one horizontal track per
 * candidate. Keeping the derivation pure (PipelineRow → JourneyPhase[]) makes
 * the visual layer dumb and the rules unit-testable in isolation.
 */

export type PhaseKey = "intake" | "dossier" | "application" | "training" | "departure";

/**
 * - complete : phase finished, nothing left to do here
 * - active   : phase is where the case currently lives
 * - blocked  : active phase has an operational blocker (see row.blockers)
 * - failed   : terminal negative outcome (interview failed / rejected / withdrawn)
 * - pending  : not reached yet
 */
export type PhaseState = "complete" | "active" | "blocked" | "failed" | "pending";

export interface JourneyPhase {
  key: PhaseKey;
  labelEn: string;
  labelVi: string;
  state: PhaseState;
  /** 0..1 fill for the segment bar. */
  progress: number;
  /** One-line caption shown under the segment. */
  detailEn: string;
  detailVi: string;
}

const INTAKE_REACHED_STAGES = new Set([
  "qualified",
  "matching",
  "matched",
  "interview_scheduled",
  "interview_passed",
  "interview_failed",
  "contract_signed",
  "signing",
  "visa_processing",
  "ready_to_depart",
  "departed",
]);

const APPLICATION_ORDER = [
  "matching",
  "referred",
  "interview_scheduled",
  "interview_passed",
  "signing",
  "ready_to_depart",
] as const;

const APPLICATION_FAILED = new Set(["interview_failed", "rejected", "withdrawn"]);

const DASH = "—";

function intakePhase(row: PipelineRow): JourneyPhase {
  const reached = INTAKE_REACHED_STAGES.has(row.currentStage) || Boolean(row.candidateId);
  if (reached) {
    return {
      key: "intake",
      labelEn: "Form",
      labelVi: "Form",
      state: "complete",
      progress: 1,
      detailEn: "Form ready",
      detailVi: "Đã có form",
    };
  }
  const contacted = row.currentStage === "contacted";
  return {
    key: "intake",
    labelEn: "Form",
    labelVi: "Form",
    state: "active",
    progress: contacted ? 0.6 : 0.3,
    detailEn: contacted ? "Contacted, form pending" : "New — awaiting form",
    detailVi: contacted ? "Đã liên hệ, chờ form" : "Mới — chờ form",
  };
}

function dossierPhase(row: PipelineRow, intakeDone: boolean): JourneyPhase {
  if (row.candidateId) {
    const missing = row.documents.missingRequired.length;
    return {
      key: "dossier",
      labelEn: "Dossier",
      labelVi: "Hồ sơ",
      state: missing > 0 ? "active" : "complete",
      progress: missing > 0 ? 0.7 : 1,
      detailEn: missing > 0 ? `${missing} document(s) missing` : row.candidateCode || "Dossier ready",
      detailVi: missing > 0 ? `Thiếu ${missing} giấy tờ` : row.candidateCode || "Đã có hồ sơ",
    };
  }
  return {
    key: "dossier",
    labelEn: "Dossier",
    labelVi: "Hồ sơ",
    state: intakeDone ? "active" : "pending",
    progress: 0,
    detailEn: intakeDone ? "Not created" : DASH,
    detailVi: intakeDone ? "Chưa tạo" : DASH,
  };
}

function applicationPhase(row: PipelineRow, dossierDone: boolean): JourneyPhase {
  const status = row.applicationStatus ?? "";
  const base = {
    key: "application" as const,
    labelEn: "Application",
    labelVi: "Ứng tuyển",
  };

  if (!status) {
    return {
      ...base,
      state: dossierDone ? "active" : "pending",
      progress: 0,
      detailEn: dossierDone ? "Ready to create" : DASH,
      detailVi: dossierDone ? "Sẵn sàng tạo" : DASH,
    };
  }

  if (APPLICATION_FAILED.has(status)) {
    return {
      ...base,
      state: "failed",
      progress: 1,
      detailEn: row.applicationOrderName ? `Closed · ${row.applicationOrderName}` : "Closed",
      detailVi: row.applicationOrderName ? `Đã đóng · ${row.applicationOrderName}` : "Đã đóng",
    };
  }

  const index = APPLICATION_ORDER.indexOf(status as (typeof APPLICATION_ORDER)[number]);
  const progress = index >= 0 ? (index + 1) / APPLICATION_ORDER.length : 0.5;
  const done = status === "ready_to_depart";
  return {
    ...base,
    state: done ? "complete" : "active",
    progress,
    detailEn: row.applicationOrderName || "In progress",
    detailVi: row.applicationOrderName || "Đang xử lý",
  };
}

function visaPhase(row: PipelineRow, applicationDone: boolean): JourneyPhase {
  const base = { key: "training" as const, labelEn: PHASE_LABELS.training.en, labelVi: PHASE_LABELS.training.vi };
  const { contractDate, visaDate } = row.milestones ?? {};

  if (visaDate) {
    return { ...base, state: "complete", progress: 1, detailEn: `Visa ${formatDay(visaDate)}`, detailVi: `Visa ngày ${formatDay(visaDate)}` };
  }
  if (contractDate) {
    return { ...base, state: "active", progress: 0.5, detailEn: "Contract signed, visa pending", detailVi: "Đã ký hợp đồng, chờ visa" };
  }
  return {
    ...base,
    state: applicationDone ? "active" : "pending",
    progress: 0,
    detailEn: applicationDone ? "Not started" : DASH,
    detailVi: applicationDone ? "Chưa bắt đầu" : DASH,
  };
}

/** Complete only once the departure is confirmed. A planned flight, even a past one, is not enough. */
function departurePhase(row: PipelineRow): JourneyPhase {
  const base = { key: "departure" as const, labelEn: PHASE_LABELS.departure.en, labelVi: PHASE_LABELS.departure.vi };
  const { visaDate, flightDate, departedOn } = row.milestones ?? {};

  if (departedOn || row.currentStage === "departed") {
    return {
      ...base,
      state: "complete",
      progress: 1,
      detailEn: departedOn ? `Departed ${formatDay(departedOn)}` : "Departed",
      detailVi: departedOn ? `Xuất cảnh ngày ${formatDay(departedOn)}` : "Đã xuất cảnh",
    };
  }
  if (visaDate) {
    return {
      ...base,
      state: "active",
      progress: 0.5,
      detailEn: flightDate ? `Flight planned for ${formatDay(flightDate)}` : "Awaiting a flight",
      detailVi: flightDate ? `Dự kiến bay ngày ${formatDay(flightDate)}` : "Chờ lịch bay",
    };
  }
  return { ...base, state: "pending", progress: 0, detailEn: DASH, detailVi: DASH };
}

/**
 * Collapse one aggregated pipeline row into the five-phase journey track.
 * Blockers are attached to the first non-complete phase so the UI can flag
 * exactly where the case is stuck.
 */
export function derivePhases(row: PipelineRow): JourneyPhase[] {
  const intake = intakePhase(row);
  const dossier = dossierPhase(row, intake.state === "complete");
  const application = applicationPhase(row, dossier.state === "complete");
  const training = visaPhase(row, application.state === "complete");
  const departure = departurePhase(row);

  const phases = [intake, dossier, application, training, departure];

  if (row.blockers.length) {
    const stuck =
      phases.find((phase) => phase.state === "active") ??
      phases.find((phase) => phase.state === "pending");
    if (stuck && stuck.state !== "failed") {
      stuck.state = "blocked";
    }
  }

  return phases;
}

/** The phase the case currently lives in (active/blocked), for filtering. */
export function currentPhaseKey(phases: JourneyPhase[]): PhaseKey | null {
  const here = phases.find((phase) => phase.state === "active" || phase.state === "blocked");
  return here?.key ?? null;
}

export const PHASE_KEYS: PhaseKey[] = ["intake", "dossier", "application", "training", "departure"];

export const PHASE_LABELS: Record<PhaseKey, { en: string; vi: string }> = {
  intake: { en: "Form", vi: "Form" },
  dossier: { en: "Dossier", vi: "Hồ sơ" },
  application: { en: "Application", vi: "Ứng tuyển" },
  training: { en: "Contract & visa", vi: "Hợp đồng & visa" },
  departure: { en: "Departure", vi: "Xuất cảnh" },
};
