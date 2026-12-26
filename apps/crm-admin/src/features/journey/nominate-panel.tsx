import { useState } from "react";
import { Badge, Button, Select } from "@social-crm/ui";
import {
  useAssessmentQuery,
  useCreateApplicationMutation,
  useOrdersQuery,
  usePermissions,
  useRequestedOrdersQuery,
  useReservesQuery,
  useSetReserveMutation,
  type Assessment,
  type CandidateRef,
} from "@social-crm/api";
import { useI18n } from "@/i18n";
import { isCreateStage, isRecruiting, takesReserves } from "../applications/application-logic";
import { CRITERIA } from "../applications/criteria";
import { CriteriaGaps } from "../applications/criteria-gaps";
import { matchReason } from "../applications/match-reason";
import { PositionChoices } from "../applications/position-choices";
import { ORDER_STATES, orderCode } from "../orders/order-status";
import { POSITION_STATES } from "../orders/positions";

/** The factory chooses the position after the interview. */
const LATER = "later";

/** Check the person against an order, then nominate. Every criterion missed needs an approved exception first. */
export function NominatePanel(props: {
  leadId: string;
  leadStatus: string;
  candidate: CandidateRef | null;
  orderId: string;
  onOrderChange: (orderId: string) => void;
  /** Order-first flow: the order is chosen already. */
  locked: boolean;
}) {
  const { copy, formatLeadStatus } = useI18n();
  const { canManageRecruitment } = usePermissions();
  const orders = useOrdersQuery().data ?? [];
  const nominate = useCreateApplicationMutation();
  const reserves = useReservesQuery(props.leadId);
  const setReserve = useSetReserveMutation();
  const [picked, setPicked] = useState({ orderId: "", position: "" });
  const candidateId = props.candidate?.id;
  const order = orders.find((item) => item.id === props.orderId);
  const requested = useRequestedOrdersQuery(props.leadId).data ?? [];
  const assessment = useAssessmentQuery(props.leadId, candidateId ? order?.id : undefined);
  const rows = assessment.data ?? [];
  const positions = rows.flatMap((row) => (row.position ? [{ ...row, position: row.position }] : []));
  const fits = positions.some((row) => row.position.state === "open" && !row.problem);
  // A choice belongs to the order it was made for, and only while it is still possible.
  const chosen = picked.orderId === props.orderId ? picked.position : "";
  const choice = chosen === LATER ? (fits ? LATER : "") : (positions.find((row) => row.position.id === chosen && row.position.state === "open")
    // Somebody who comes to answer or decide a request finds it open.
    ?? (chosen ? undefined : positions.find((row) => row.position.state === "open" && row.gaps.some((gap) => gap.exception))))?.position.id ?? "";
  const target = positions.length ? positions.find((row) => row.position.id === choice) : rows[0];
  const registered = reserves.data?.some((row) => row.order_id === props.orderId) ?? false;
  const canReserve = Boolean(order && takesReserves(order) && ["qualified", "matching"].includes(props.leadStatus));

  const problem = !candidateId
    ? copy({ en: "This lead has no candidate profile yet.", vi: "Người này chưa có hồ sơ ứng viên." })
    : props.leadStatus === "interview_failed"
      ? copy({ en: "Move the lead back to matching first.", vi: "Hãy chuyển hồ sơ về bước Đang ghép đơn trước." })
      : !isCreateStage(props.leadStatus)
        ? copy({ en: `The lead is at "${formatLeadStatus(props.leadStatus)}". It must have a complete form first.`, vi: `Hồ sơ đang ở bước "${formatLeadStatus(props.leadStatus)}". Hồ sơ cần có form đầy đủ trước khi tiến cử.` })
        : order && !isRecruiting(order)
          ? canReserve
            ? copy({ en: "This order is full. The person can still be registered as a reserve.", vi: "Đơn hàng này đã đủ chỉ tiêu. Bạn vẫn có thể đăng ký dự bị cho ứng viên." })
            : copy({ en: "This order is not recruiting now.", vi: "Đơn hàng này hiện không nhận tiến cử." })
          : null;

  return (
    <div className="space-y-3">
      <Select
        label={copy({ en: "Order to check", vi: "Đơn hàng cần kiểm tra" })}
        value={props.orderId}
        onChange={(e) => props.onOrderChange(e.target.value)}
        disabled={props.locked}
      >
        <option value="">{copy({ en: "Choose an order", vi: "Chọn đơn hàng" })}</option>
        {orders.map((item) => (
          <option key={item.id} value={item.id} disabled={!takesReserves(item)}>
            {orderCode(item)} · {item.name}
            {isRecruiting(item) ? "" : ` (${copy(ORDER_STATES[item.state ?? item.status].label)})`}
            {requested.includes(item.id) ? copy({ en: " · exception requested", vi: " · có đề xuất ngoại lệ" }) : ""}
          </option>
        ))}
      </Select>

      {problem ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{problem}</p> : null}

      {!problem && order ? (
        assessment.isPending ? (
          <p className="text-sm text-slate-500">{copy({ en: "Checking…", vi: "Đang kiểm tra…" })}</p>
        ) : assessment.isError || !rows.length ? (
          <p className="text-sm text-rose-700">{copy({ en: "The check failed. Try again.", vi: "Không kiểm tra được. Hãy thử lại." })}</p>
        ) : positions.length ? (
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium text-slate-700">{copy({ en: "Which position?", vi: "Tiến cử vào vị trí nào?" })}</legend>
            {positions.map(({ position, ...row }) => (
              <label key={position.id} className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${choice === position.id ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200"} ${position.state === "open" ? "cursor-pointer" : "opacity-70"}`}>
                <input type="radio" name="position" className="mt-0.5 h-4 w-4 shrink-0" disabled={position.state !== "open"} checked={choice === position.id} onChange={() => setPicked({ orderId: props.orderId, position: position.id })} />
                <span className="min-w-0 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <strong className="break-words text-slate-900">{position.name}</strong>
                    {position.state === "open" ? null : <Badge tone={POSITION_STATES[position.state].tone}>{copy(POSITION_STATES[position.state].label)}</Badge>}
                  </span>
                  <MatchText row={row} />
                </span>
              </label>
            ))}
            <label className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${choice === LATER ? "border-indigo-400 bg-indigo-50/50" : "border-slate-200"} ${fits ? "cursor-pointer" : "opacity-70"}`}>
              <input type="radio" name="position" className="mt-0.5 h-4 w-4 shrink-0" disabled={!fits} checked={choice === LATER} onChange={() => setPicked({ orderId: props.orderId, position: LATER })} />
              <span className="min-w-0">
                <strong className="text-slate-900">{copy({ en: "The factory chooses later", vi: "Để nhà máy xếp vị trí sau" })}</strong>
                <span className="block text-slate-600">
                  {fits
                    ? copy({ en: "The interview can go on. No slot is given before the position is confirmed.", vi: "Ứng viên vẫn được phỏng vấn. Suất chỉ được phân sau khi đã xác nhận vị trí." })
                    : copy({ en: "Not possible: no recruiting position fits this person.", vi: "Chưa thể chọn vì ứng viên không đáp ứng vị trí nào đang tuyển." })}
                </span>
              </span>
            </label>
          </fieldset>
        ) : (
          <div role="status" className={`rounded-xl border px-3 py-2 text-sm ${rows[0].problem ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
            <MatchText row={rows[0]} />
          </div>
        )
      ) : null}
      {!problem && order && target ? <CriteriaGaps key={target.position?.id} leadId={props.leadId} orderId={order.id} assessment={target} /> : null}
      {order?.positions?.length && candidateId ? <PositionChoices leadId={props.leadId} order={order} /> : null}

      {canManageRecruitment ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={Boolean(problem) || !order || (choice !== LATER && (!target || Boolean(target.problem))) || nominate.isPending}
            onClick={() => candidateId && nominate.mutate({ candidateId, orderId: props.orderId, ...(choice && choice !== LATER ? { positionId: choice } : {}) })}
          >
            {nominate.isPending ? copy({ en: "Nominating…", vi: "Đang tiến cử…" }) : copy({ en: "Nominate to this order", vi: "Tiến cử vào đơn này" })}
          </Button>
          {registered || canReserve ? (
            <Button variant="secondary" disabled={!reserves.isSuccess || setReserve.isPending} onClick={() => setReserve.mutate({ leadId: props.leadId, orderId: props.orderId, registered: !registered })}>
              {registered ? copy({ en: "Remove from reserve", vi: "Bỏ đăng ký dự bị" }) : copy({ en: "Register as a reserve", vi: "Đăng ký dự bị" })}
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-slate-500">{copy({ en: "Only recruitment staff can nominate.", vi: "Chỉ nhân viên tuyển dụng được tiến cử ứng viên." })}</p>
      )}
      {registered ? <p className="text-sm text-slate-600">{copy({ en: "Registered as a reserve for this order. This keeps no slot. The registration ends when the person is nominated here.", vi: "Ứng viên đã đăng ký dự bị cho đơn này. Đăng ký dự bị không giữ suất và sẽ kết thúc khi ứng viên được tiến cử vào đơn." })}</p> : null}
    </div>
  );
}

function MatchText({ row: { matching, gaps, problem } }: { row: Pick<Assessment, "matching" | "gaps" | "problem"> }) {
  const { copy, formatEnum } = useI18n();
  const missed = gaps.map((gap) => copy(CRITERIA[gap.criterion])).join(", ");
  return (
    <span className="block">
      <span className="flex flex-wrap items-center gap-2 font-medium">
        {matching.isEligible
          ? copy({ en: "Meets the requirements", vi: "Đáp ứng yêu cầu tuyển" })
          : problem
            ? copy({ en: "Does not meet the requirements", vi: "Chưa đáp ứng yêu cầu tuyển" })
            : copy({ en: "Can be nominated with approved exceptions", vi: "Được tiến cử theo ngoại lệ đã duyệt" })}
        {matching.isEligible ? <Badge tone="success">{formatEnum(matching.conclusion)} · {matching.totalScore} {copy({ en: "pts", vi: "điểm" })}</Badge> : null}
      </span>
      {matching.isEligible ? null : <span className="mt-1 block">{missed || (matching.rejectReason ? copy(matchReason(matching.rejectReason)) : null)}</span>}
      {matching.isEligible && matching.requiresManagerApproval ? (
        <span className="mt-1 block">{copy({ en: "The profile is close to the limits. Check with the manager.", vi: "Hồ sơ sát mức yêu cầu. Hãy trao đổi với quản lý trước." })}</span>
      ) : null}
    </span>
  );
}
