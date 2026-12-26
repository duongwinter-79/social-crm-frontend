import { Link } from "react-router-dom";
import { Badge, DataTable, EmptyState } from "@social-crm/ui";
import type { OrderPerson } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { CLOSING_LABELS, isOpenApplication, toDateInputValue, toneForApplicationStatus } from "../applications/application-logic";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { SlotControls } from "../applications/slot-controls";
import { slotOfPerson } from "../applications/slots";
import { OrderReserves } from "./order-reserves";
import { interviewRows } from "./order-people";

const HEAD = "bg-slate-100/70 text-[13.5px] font-semibold text-slate-600";
const CELL = "px-3.5 py-2.5";

function PersonCell({ person }: { person: OrderPerson }) {
  const { copy } = useI18n();
  return (
    <td className={CELL}>
      <Link to={`/leads/${person.leadId}`} className="font-semibold text-indigo-700 hover:underline">{person.name || copy({ en: "No name yet", vi: "Chưa có tên" })}</Link>
      {person.code ? <div className="text-[13px] text-slate-500">{person.code}</div> : null}
    </td>
  );
}

const recordedDay = (value: string) => formatDay(vietnamToday(new Date(value)));

export function OrderApplicants({ orderId, people, withPositions }: { orderId: string; people: OrderPerson[]; withPositions: boolean }) {
  const { copy, formatApplicationStatus, formatLeadStatus } = useI18n();
  const slot = (person: OrderPerson) => <td className={CELL}><SlotControls item={slotOfPerson(person)} orderId={orderId} personName={person.name} /></td>;
  const active = people.filter(isOpenApplication);
  const ended = people.filter((person) => !isOpenApplication(person));
  if (!people.length) {
    return (
      <div className="space-y-4">
        <EmptyState title={copy({ en: "Nobody has been nominated yet", vi: "Chưa có ứng viên nào được tiến cử" })} description={copy({ en: "Candidates appear here after they are nominated from their own page.", vi: "Ứng viên sẽ xuất hiện ở đây sau khi được tiến cử từ hồ sơ của họ." })} />
        <OrderReserves orderId={orderId} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <section>
        <h2 className="mb-2 text-base font-bold text-slate-900">{copy({ en: `On this order (${active.length})`, vi: `Đang theo đơn này (${active.length})` })}</h2>
        {active.length ? (
          <DataTable>
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className={HEAD}>
                <tr>
                  <th className={CELL}>{copy({ en: "Candidate", vi: "Ứng viên" })}</th>
                  {withPositions ? <th className={CELL}>{copy({ en: "Position", vi: "Vị trí" })}</th> : null}
                  <th className={CELL}>{copy({ en: "Application", vi: "Ứng tuyển" })}</th>
                  <th className={CELL}>{copy({ en: "Slot", vi: "Suất" })}</th>
                  <th className={CELL}>{copy({ en: "File step", vi: "Bước của hồ sơ" })}</th>
                  <th className={CELL}>{copy({ en: "Nominated on", vi: "Ngày tiến cử" })}</th>
                </tr>
              </thead>
              <tbody>
                {active.map((person) => (
                  <tr key={person.applicationId} className="border-t border-slate-200 align-top">
                    <PersonCell person={person} />
                    {withPositions ? <td className={`${CELL} break-words`}>{person.positionPending ? copy({ en: "Waiting for the factory's choice", vi: "Chờ nhà máy xếp vị trí" }) : person.positionName ?? "—"}</td> : null}
                    <td className={CELL}>
                      <Badge tone={toneForApplicationStatus(person.status)}>{formatApplicationStatus(person.status)}</Badge>
                      {person.needsRecheck ? <div className="mt-1 text-[13px] font-medium text-amber-800">{copy({ en: "Criteria changed, check again", vi: "Tiêu chí đã đổi, cần đối chiếu lại" })}</div> : null}
                    </td>
                    {slot(person)}
                    <td className={CELL}>{formatLeadStatus(person.leadStatus)}</td>
                    <td className={`${CELL} tabular-nums`}>{recordedDay(person.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTable>
        ) : <p className="text-sm text-slate-500">{copy({ en: "Nobody is on this order now.", vi: "Hiện không còn ai theo đơn này." })}</p>}
      </section>
      <OrderReserves orderId={orderId} />
      {ended.length ? (
        <section>
          <h2 className="mb-2 text-base font-bold text-slate-900">{copy({ en: `Ended applications (${ended.length})`, vi: `Lần ứng tuyển đã kết thúc (${ended.length})` })}</h2>
          <DataTable>
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className={HEAD}>
                <tr>
                  <th className={CELL}>{copy({ en: "Candidate", vi: "Ứng viên" })}</th>
                  <th className={CELL}>{copy({ en: "How it ended", vi: "Cách kết thúc" })}</th>
                  <th className={CELL}>{copy({ en: "Reason", vi: "Lý do" })}</th>
                  <th className={CELL}>{copy({ en: "Slot", vi: "Suất" })}</th>
                  <th className={CELL}>{copy({ en: "Ended on", vi: "Ngày kết thúc" })}</th>
                </tr>
              </thead>
              <tbody>
                {ended.map((person) => (
                  <tr key={person.applicationId} className="border-t border-slate-200 align-top">
                    <PersonCell person={person} />
                    <td className={CELL}>{person.closedAs ? copy(CLOSING_LABELS[person.closedAs]) : formatApplicationStatus(person.status)}</td>
                    <td className={`${CELL} break-words`}>{person.rejectReason || "—"}</td>
                    {slot(person)}
                    <td className={`${CELL} tabular-nums`}>{person.closedAt ? recordedDay(person.closedAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTable>
        </section>
      ) : null}
    </div>
  );
}

export function OrderInterviews({ people }: { people: OrderPerson[] }) {
  const { copy } = useI18n();
  const rows = interviewRows(people);
  if (!rows.length) {
    return <EmptyState title={copy({ en: "No interview yet", vi: "Chưa có lịch phỏng vấn" })} description={copy({ en: "The date is set on each candidate's application.", vi: "Ngày phỏng vấn được đặt trong phần Ứng tuyển của từng ứng viên." })} />;
  }
  return (
    <DataTable>
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className={HEAD}>
          <tr>
            <th className={CELL}>{copy({ en: "Interview date", vi: "Ngày phỏng vấn" })}</th>
            <th className={CELL}>{copy({ en: "Candidate", vi: "Ứng viên" })}</th>
            <th className={CELL}>{copy({ en: "Result", vi: "Kết quả" })}</th>
            <th className={CELL}>{copy({ en: "Note", vi: "Ghi chú" })}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.applicationId} className="border-t border-slate-200 align-top">
              <td className={`${CELL} tabular-nums`}>{row.interviewDate ? formatDay(toDateInputValue(row.interviewDate)) : "—"}</td>
              <PersonCell person={row} />
              <td className={CELL}><Badge tone={row.tone}>{copy(row.result)}</Badge></td>
              <td className={`${CELL} break-words`}>{(isOpenApplication(row) ? row.situationNote : row.rejectReason) || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DataTable>
  );
}
