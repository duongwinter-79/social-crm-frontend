import type { ApplicationRecord, OrderPerson, OrderSlot } from "@social-crm/api";
import { isOpenApplication } from "./application-logic";

type Copy = { en: string; vi: string };

/** One person's place on an order, as the order page and the candidate page both show it. */
export interface SlotCase {
  applicationId: string;
  revision: number;
  status: string;
  /** Given out and not released. */
  slot: { id: string; assignedAt: string; carriedOver: boolean; note: string | null } | null;
  waitReason: string | null;
  hasMilestone: boolean;
  /** Only on an order with positions. */
  positionId?: string | null;
  /** The factory still has to choose the position, so there is no slot yet. */
  positionPending?: boolean;
}

export const currentSlot = (application: Pick<ApplicationRecord, "slots">): OrderSlot | null => application.slots?.find((slot) => !slot.releasedAt) ?? null;

export const slotOfApplication = (application: ApplicationRecord): SlotCase => ({
  applicationId: application.id,
  revision: application.revision,
  status: application.status,
  slot: currentSlot(application),
  waitReason: application.slotWaitReason ?? null,
  hasMilestone: Boolean(application.contractDate || application.visaDate || application.flightDate),
  positionId: application.position_id,
  positionPending: application.positionPending,
});

export const slotOfPerson = (person: OrderPerson): SlotCase => ({
  applicationId: person.applicationId,
  revision: person.revision,
  status: person.status,
  slot: person.slotId ? { id: person.slotId, assignedAt: person.slotAssignedAt!, carriedOver: Boolean(person.slotCarriedOver), note: person.slotNote } : null,
  waitReason: person.slotWaitReason,
  hasMilestone: person.hasMilestone,
  positionId: person.positionId,
  positionPending: person.positionPending,
});

/** Also the later steps: a record from before slots existed may be there without one. */
const TAKES_A_SLOT = ["interview_passed", "signing", "ready_to_depart"];

/** Null before the interview is passed, and for an ended application without a slot. */
export function slotLabel(item: SlotCase): { label: Copy; tone: "success" | "warning" | "danger" } | null {
  if (item.slot) {
    return isOpenApplication(item)
      ? { label: { en: "Has a slot", vi: "Đã phân suất" }, tone: "success" }
      : { label: { en: "Slot not released", vi: "Suất chưa nhả" }, tone: "danger" };
  }
  if (!TAKES_A_SLOT.includes(item.status)) return null;
  if (item.status !== "interview_passed") return { label: { en: "No slot yet", vi: "Chưa phân suất" }, tone: "warning" };
  if (item.positionPending) return { label: { en: "Passed, waiting for a position", vi: "Đạt, chờ xếp vị trí" }, tone: "warning" };
  return item.waitReason
    ? { label: { en: "On the waiting list", vi: "Trong danh sách chờ suất" }, tone: "warning" }
    : { label: { en: "Passed, waiting for a slot", vi: "Đạt, chờ phân suất" }, tone: "warning" };
}

export type SlotAction = "assign" | "wait" | "wait_end" | "release";

/** The server checks all of this again, and whether a slot is left. */
export function slotActions(item: SlotCase, may: { assign: boolean; release: boolean }): SlotAction[] {
  if (item.slot) {
    const free = !isOpenApplication(item) || (item.status === "interview_passed" && !item.hasMilestone);
    return may.release && free ? ["release"] : [];
  }
  if (!TAKES_A_SLOT.includes(item.status) || !may.assign) return [];
  if (item.status !== "interview_passed") return item.positionPending ? [] : ["assign"];
  const list = item.waitReason ? "wait_end" : "wait";
  return item.positionPending ? [list] : ["assign", list];
}
