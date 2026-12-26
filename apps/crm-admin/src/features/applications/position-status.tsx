import { Button } from "@social-crm/ui";
import { useAssessmentQuery, useConfirmPositionMutation, useOrderDetailQuery, usePermissions, usePositionChoicesQuery, useRecheckApplicationMutation, type ApplicationRecord } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { CriteriaGaps } from "./criteria-gaps";
import { needsRecheck } from "./application-logic";
import { PositionChoices } from "./position-choices";

/** The position of an open application: confirmed, waiting for the factory, or due for a new check. */
export function PositionStatus({ application }: { application: ApplicationRecord }) {
  const { copy } = useI18n();
  const { canManageRecruitment } = usePermissions();
  const { positionPending: pending = false } = application;
  const onPosition = pending || Boolean(application.position);
  const order = useOrderDetailQuery(onPosition ? application.order_id : undefined).data;
  const choices = usePositionChoicesQuery(application.lead_id, onPosition).data;
  const confirm = useConfirmPositionMutation();
  const recheck = useRecheckApplicationMutation();
  const chosen = order?.positions?.find((position) => position.id === choices?.find((row) => row.order_id === order.id)?.factory_position_id);
  // Only to confirm: somebody already on a position is not measured again here.
  const measured = useAssessmentQuery(application.lead_id, pending && chosen ? application.order_id : undefined).data?.find((row) => row.position?.id === chosen?.id);
  const base = () => ({ id: application.id, requestId: crypto.randomUUID(), expectedRevision: application.revision });

  return (
    <>
      {onPosition ? (
        <div className={`space-y-3 rounded-xl border px-3 py-3 text-sm ${pending ? "border-amber-200 bg-amber-50/60" : "border-slate-200"}`}>
          <div className="text-slate-900">
            <span className="text-slate-500">{copy({ en: "Position: ", vi: "Vị trí: " })}</span>
            <strong>{pending ? copy({ en: "waiting for the factory's choice", vi: "Chờ nhà máy xếp vị trí" }) : application.position?.name}</strong>
          </div>
          {pending ? (
            <p className="text-slate-700">{copy({ en: "The interview can go on. A slot can be given after the position is confirmed.", vi: "Bạn vẫn có thể xếp lịch và ghi kết quả phỏng vấn. Sau khi xác nhận vị trí, ứng viên mới có thể được phân suất." })}</p>
          ) : null}
          {order ? <PositionChoices leadId={application.lead_id} order={order} /> : null}
          {pending && measured ? <CriteriaGaps key={measured.position?.id} leadId={application.lead_id} orderId={application.order_id} assessment={measured} /> : null}
          {pending && canManageRecruitment ? (
            chosen ? (
              <Button size="sm" disabled={confirm.isPending || !measured || Boolean(measured.problem)} onClick={() => confirm.mutate({ ...base(), positionId: chosen.id })}>
                {confirm.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: `Confirm position “${chosen.name}”`, vi: `Xác nhận vị trí “${chosen.name}”` })}
              </Button>
            ) : <p className="text-slate-600">{copy({ en: "Save the factory's choice to confirm the position.", vi: "Hãy lưu lựa chọn của nhà máy để xác nhận vị trí." })}</p>
          ) : null}
          {!pending && chosen && chosen.id !== application.position_id ? (
            <p className="text-amber-800">{copy({ en: "The factory has since chosen another position. It is only recorded: the confirmed position does not change.", vi: "Nhà máy đã chọn một vị trí khác sau khi xác nhận. Thông tin này chỉ được ghi lại, vị trí đã xác nhận không thay đổi." })}</p>
          ) : null}
        </div>
      ) : null}
      {needsRecheck(application) ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          <p className="min-w-0 max-w-[62ch]">{copy({ en: "The criteria have changed since this person was checked. Check again before going on. The application stays open whatever the result.", vi: "Tiêu chí tuyển đã thay đổi sau lần đối chiếu gần nhất. Hãy đối chiếu lại trước khi tiếp tục. Dù kết quả thế nào, ứng tuyển vẫn được giữ nguyên." })}</p>
          {canManageRecruitment ? (
            <Button size="sm" disabled={recheck.isPending} onClick={() => recheck.mutate(base())}>
              {recheck.isPending ? copy({ en: "Checking…", vi: "Đang đối chiếu…" }) : copy({ en: "Check again", vi: "Đối chiếu lại" })}
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
