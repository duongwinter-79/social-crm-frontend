import { Badge, Button, Select } from "@social-crm/ui";
import { useCandidateMatchQuery, useCreateApplicationMutation, useOrdersQuery, usePermissions, type CandidateRef } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { isCreateStage, isRecruiting } from "../applications/application-logic";
import { matchReason } from "../applications/match-reason";
import { ORDER_STATES, orderCode } from "../orders/order-status";

/** Check the person against an order, then nominate. A poor match warns, the server decides the rest. */
export function NominatePanel(props: {
  leadStatus: string;
  candidate: CandidateRef | null;
  orderId: string;
  onOrderChange: (orderId: string) => void;
  /** Order-first flow: the order is chosen already. */
  locked: boolean;
}) {
  const { copy, formatEnum, formatLeadStatus } = useI18n();
  const { canManageRecruitment } = usePermissions();
  const orders = useOrdersQuery().data ?? [];
  const nominate = useCreateApplicationMutation();
  const candidateId = props.candidate?.id;
  const order = orders.find((item) => item.id === props.orderId);
  const match = useCandidateMatchQuery(candidateId, order?.id);
  const result = match.data?.matching;

  const problem = !candidateId
    ? copy({ en: "This lead has no candidate profile yet.", vi: "Người này chưa có hồ sơ ứng viên." })
    : props.leadStatus === "interview_failed"
      ? copy({ en: "Move the lead back to matching first.", vi: "Hãy chuyển hồ sơ về bước Đang ghép đơn trước." })
      : !isCreateStage(props.leadStatus)
        ? copy({ en: `The lead is at "${formatLeadStatus(props.leadStatus)}". It must have a complete form first.`, vi: `Hồ sơ đang ở bước "${formatLeadStatus(props.leadStatus)}". Hồ sơ cần có form đầy đủ trước khi tiến cử.` })
        : order && !isRecruiting(order)
          ? copy({ en: "This order is not recruiting now.", vi: "Đơn hàng này hiện không nhận tiến cử." })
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
          <option key={item.id} value={item.id} disabled={!isRecruiting(item)}>
            {orderCode(item)} · {item.name}
            {isRecruiting(item) ? "" : ` (${copy(ORDER_STATES[item.state ?? item.status].label)})`}
          </option>
        ))}
      </Select>

      {problem ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{problem}</p> : null}

      {!problem && order ? (
        match.isPending ? (
          <p className="text-sm text-slate-500">{copy({ en: "Checking…", vi: "Đang kiểm tra…" })}</p>
        ) : match.isError || !result ? (
          <p className="text-sm text-rose-700">{copy({ en: "The check failed. Try again.", vi: "Không kiểm tra được. Hãy thử lại." })}</p>
        ) : (
          <div role="status" className={`rounded-xl border px-3 py-2 text-sm ${result.isEligible ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}>
            <div className="flex flex-wrap items-center gap-2 font-medium">
              {result.isEligible
                ? copy({ en: "Meets the order's requirements", vi: "Đáp ứng yêu cầu của đơn" })
                : copy({ en: "Does not meet the order's requirements", vi: "Chưa đáp ứng yêu cầu của đơn" })}
              {result.isEligible ? <Badge tone="success">{formatEnum(result.conclusion)} · {result.totalScore} {copy({ en: "pts", vi: "điểm" })}</Badge> : null}
            </div>
            {!result.isEligible ? (
              <p className="mt-1">
                {result.rejectReason ? `${copy(matchReason(result.rejectReason))} ` : ""}
                {copy({ en: "You can still nominate. The result is saved with the application.", vi: "Bạn vẫn có thể tiến cử. Kết quả này được lưu cùng lần ứng tuyển." })}
              </p>
            ) : result.requiresManagerApproval ? (
              <p className="mt-1">{copy({ en: "The profile is close to the limits. Check with the manager.", vi: "Hồ sơ sát mức yêu cầu. Hãy trao đổi với quản lý trước." })}</p>
            ) : null}
          </div>
        )
      ) : null}

      {canManageRecruitment ? (
        <Button
          disabled={Boolean(problem) || !order || !result || nominate.isPending}
          onClick={() => candidateId && nominate.mutate({ candidateId, orderId: props.orderId })}
        >
          {nominate.isPending ? copy({ en: "Nominating…", vi: "Đang tiến cử…" }) : copy({ en: "Nominate to this order", vi: "Tiến cử vào đơn này" })}
        </Button>
      ) : (
        <p className="text-xs text-slate-500">{copy({ en: "Only recruitment staff can nominate.", vi: "Chỉ nhân viên tuyển dụng được tiến cử ứng viên." })}</p>
      )}
    </div>
  );
}
