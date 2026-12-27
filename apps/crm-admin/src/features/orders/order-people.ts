import type { OrderPerson } from "@social-crm/api";
import { CLOSING_LABELS, isOpenApplication, toDateInputValue } from "../applications/application-logic";
import { vietnamToday } from "../milestones/milestones";

type Copy = { en: string; vi: string };
export type InterviewRow = OrderPerson & { result: Copy; tone: "neutral" | "success" | "warning" | "danger" };

/** Everyone with an interview day, or still waiting for one. Soonest first, then the past ones, then those without a day. */
export function interviewRows(people: OrderPerson[], today = vietnamToday()): InterviewRow[] {
  const day = (person: OrderPerson) => toDateInputValue(person.interviewDate);
  const waiting = (person: OrderPerson) => person.status === "interview_scheduled";
  const result = (person: OrderPerson): Pick<InterviewRow, "result" | "tone"> => {
    if (["interview_passed", "signing", "ready_to_depart"].includes(person.status)) return { result: { en: "Passed", vi: "Đạt" }, tone: "success" };
    if (person.status === "interview_failed") return { result: { en: "Not passed", vi: "Không đạt" }, tone: "danger" };
    if (!isOpenApplication(person)) return { result: person.closedAs ? CLOSING_LABELS[person.closedAs] : { en: "Ended", vi: "Đã kết thúc" }, tone: "neutral" };
    if (!waiting(person) || !day(person)) return { result: { en: "No date yet", vi: "Chưa có lịch" }, tone: "neutral" };
    if (person.situation === "no_show") return { result: { en: "Did not come", vi: "Vắng phỏng vấn" }, tone: "warning" };
    if (person.situation) return { result: { en: "Postponed", vi: "Hoãn phỏng vấn" }, tone: "warning" };
    return day(person) < today
      ? { result: { en: "Result missing", vi: "Chưa ghi kết quả" }, tone: "danger" }
      : { result: { en: "Waiting", vi: "Chờ phỏng vấn" }, tone: "warning" };
  };
  const rank = (person: OrderPerson) => (!day(person) ? 2 : waiting(person) && day(person) >= today ? 0 : 1);
  return people
    .filter((person) => day(person) || isOpenApplication(person))
    .map((person) => ({ ...person, ...result(person) }))
    .sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? day(b).localeCompare(day(a)) : day(a).localeCompare(day(b))));
}
