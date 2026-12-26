import { Link } from "react-router-dom";
import { Badge, Button, Panel } from "@social-crm/ui";
import { useLeadOrderSuggestionsQuery, useOrdersQuery, usePermissions, useReservesQuery, useSaveOrderMutation, useSavedOrdersQuery, useSetReserveMutation } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { matchReason } from "../applications/match-reason";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { ORDER_STATES } from "../orders/order-status";

/** Orders this person is interested in, and the ones that fit best. Neither nominates anyone. */
export function LeadOrdersPanel({ leadId }: { leadId: string }) {
  const { copy, formatEnum } = useI18n();
  const { canManageRecruitment } = usePermissions();
  const saved = useSavedOrdersQuery(leadId);
  const suggestions = useLeadOrderSuggestionsQuery(leadId, 5);
  const save = useSaveOrderMutation(leadId);
  const reserves = useReservesQuery(leadId);
  const setReserve = useSetReserveMutation();
  const states = new Map(useOrdersQuery().data?.map((order) => [order.id, order.state ?? order.status]));
  const savedIds = new Set(saved.data?.map((row) => row.order_id));

  const toggle = (orderId: string) =>
    canManageRecruitment ? (
      <Button variant="secondary" size="sm" disabled={save.isPending || !saved.isSuccess} onClick={() => save.mutate({ orderId, saved: !savedIds.has(orderId) })}>
        {savedIds.has(orderId) ? copy({ en: "Remove", vi: "Bỏ khỏi đơn quan tâm" }) : copy({ en: "Save order", vi: "Lưu đơn" })}
      </Button>
    ) : null;

  return (
    <Panel
      title={copy({ en: "Orders of interest and suggestions", vi: "Đơn quan tâm và đơn gợi ý" })}
      subtitle={copy({ en: "Saving an order does not nominate the candidate.", vi: "Lưu đơn chỉ để theo dõi, chưa phải là tiến cử." })}
    >
      <h3 className="text-sm font-semibold text-slate-900">{copy({ en: "Orders of interest", vi: "Đơn quan tâm" })}</h3>
      {saved.isError ? <p className="mt-1 text-sm text-rose-700">{copy({ en: "Could not be loaded.", vi: "Không tải được danh sách." })}</p> : null}
      {saved.isSuccess && !saved.data.length ? <p className="mt-1 text-sm text-slate-500">{copy({ en: "None saved yet.", vi: "Chưa lưu đơn nào." })}</p> : null}
      <ul className="divide-y divide-slate-100">
        {saved.data?.map((row) => {
          const state = states.get(row.order_id);
          return <li key={row.order_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="flex flex-wrap items-center gap-2">
              <Link to={`/orders/${row.order_id}`} className="font-semibold text-indigo-700 hover:underline">{row.order?.name}</Link>
              {state && state !== "open" ? <Badge tone={ORDER_STATES[state].tone}>{copy(ORDER_STATES[state].label)}</Badge> : null}
            </span>
            {toggle(row.order_id)}
          </li>;
        })}
      </ul>

      {reserves.isError ? <p className="mt-4 text-sm text-rose-700">{copy({ en: "The reserve registrations could not be loaded.", vi: "Không tải được danh sách đăng ký dự bị." })}</p> : null}
      {reserves.data?.length ? (
        <>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">{copy({ en: "Reserve, waiting for confirmation", vi: "Dự bị · Chờ xác nhận" })}</h3>
          <ul className="divide-y divide-slate-100">
            {reserves.data.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <Link to={`/orders/${row.order_id}?tab=people`} className="font-semibold text-indigo-700 hover:underline">{row.order?.name}</Link>
                  <span className="text-slate-500"> · {copy({ en: "registered on", vi: "đăng ký ngày" })} {formatDay(vietnamToday(new Date(row.registeredAt)))}</span>
                </span>
                {canManageRecruitment ? (
                  <Button variant="secondary" size="sm" disabled={setReserve.isPending} onClick={() => setReserve.mutate({ leadId, orderId: row.order_id, registered: false })}>{copy({ en: "Remove from reserve", vi: "Bỏ đăng ký dự bị" })}</Button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h3 className="mt-4 text-sm font-semibold text-slate-900">{copy({ en: "Suggested orders", vi: "Đơn gợi ý" })}</h3>
      {suggestions.isPending ? <p className="mt-1 text-sm text-slate-500">{copy({ en: "Comparing with the open orders…", vi: "Đang đối chiếu với các đơn đang tuyển…" })}</p> : null}
      {suggestions.isError ? <p className="mt-1 text-sm text-rose-700">{copy({ en: "Could not be loaded.", vi: "Không tải được danh sách." })}</p> : null}
      {suggestions.isSuccess && !suggestions.data.length ? <p className="mt-1 text-sm text-slate-500">{copy({ en: "No order is recruiting now.", vi: "Hiện không có đơn nào đang tuyển." })}</p> : null}
      <ul className="divide-y divide-slate-100">
        {suggestions.data?.map((order) => (
          <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <div className="min-w-0">
              <span className="flex flex-wrap items-center gap-2">
                <Link to={`/orders/${order.id}`} className="font-semibold text-indigo-700 hover:underline">{order.name}</Link>
                {order.isEligible ? (
                  <Badge tone="success">{formatEnum(order.conclusion)} · {order.matchScore} {copy({ en: "pts", vi: "điểm" })}</Badge>
                ) : (
                  <Badge tone="neutral">{copy({ en: "Does not meet the requirements", vi: "Chưa đáp ứng yêu cầu" })}</Badge>
                )}
              </span>
              <span className="text-slate-500">
                {!order.isEligible && order.rejectReason ? copy(matchReason(order.rejectReason)) : [order.position && copy({ en: `Position ${order.position.name}`, vi: `Vị trí ${order.position.name}` }), order.region, order.salaryRange].filter(Boolean).join(" · ")}
              </span>
            </div>
            {toggle(order.id)}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
