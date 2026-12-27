import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@social-crm/ui";
import { useOrderReservesQuery, usePermissions, useSetReserveMutation, type OrderReserve } from "@social-crm/api";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { JourneyWorkbenchModal } from "../journey/journey-workbench-modal";
import { formatDay, vietnamToday } from "../milestones/milestones";

/** Registered for the order, not nominated. They never count as candidates or slots. */
export function OrderReserves({ orderId }: { orderId: string }) {
  const { copy, formatLeadStatus } = useI18n();
  const { canManageRecruitment } = usePermissions();
  const query = useOrderReservesQuery(orderId);
  const setReserve = useSetReserveMutation();
  const [checking, setChecking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<OrderReserve | null>(null);
  const reserves = query.data ?? [];
  if (query.isError) return <p className="text-sm text-rose-700">{copy({ en: "The reserve list could not be loaded.", vi: "Không tải được danh sách dự bị." })}</p>;
  // Stays open after the nomination, which takes the person off this list.
  const nominating = checking ? <JourneyWorkbenchModal leadId={checking} orderId={orderId} onClose={() => setChecking(null)} /> : null;
  if (!reserves.length) return nominating;
  return (
    <>
    {nominating}
    <section>
      <h2 className="text-base font-bold text-slate-900">{copy({ en: `Reserve, waiting for confirmation (${reserves.length})`, vi: `Dự bị · Chờ xác nhận (${reserves.length})` })}</h2>
      <p className="mb-2 text-sm text-slate-500">{copy({ en: "These people are not nominated and hold no slot.", vi: "Những người này chưa được tiến cử và không giữ suất." })}</p>
      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {reserves.map((reserve) => (
          <li key={reserve.id} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
            <div className="min-w-0">
              <Link to={`/leads/${reserve.leadId}`} className="font-semibold text-indigo-700 hover:underline">{reserve.name || copy({ en: "No name yet", vi: "Chưa có tên" })}</Link>
              <div className="text-[13px] text-slate-500">
                {[reserve.code, formatLeadStatus(reserve.leadStatus), copy({ en: `registered on ${formatDay(vietnamToday(new Date(reserve.registeredAt)))} by ${reserve.registeredBy}`, vi: `${reserve.registeredBy} đăng ký ngày ${formatDay(vietnamToday(new Date(reserve.registeredAt)))}` })].filter(Boolean).join(" · ")}
              </div>
              {reserve.onOtherOrder ? <div className="text-[13px] text-amber-800">{copy({ en: "Has an open application now.", vi: "Hiện đang có một ứng tuyển chính thức." })}</div> : null}
            </div>
            {canManageRecruitment ? (
              <div className="flex flex-wrap items-center gap-2">
                {reserve.onOtherOrder ? null : (
                  <Button size="sm" onClick={() => setChecking(reserve.leadId)}>{copy({ en: "Check and nominate", vi: "Kiểm tra để tiến cử" })}</Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => setRemoving(reserve)}>{copy({ en: "Remove from reserve", vi: "Bỏ đăng ký dự bị" })}</Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <ConfirmationDialog
        open={removing !== null}
        title={copy({ en: "Remove from the reserve list?", vi: "Bỏ đăng ký dự bị?" })}
        description={copy({ en: "The person's record and other applications do not change. The history keeps this.", vi: "Hồ sơ và các lần ứng tuyển của người này không thay đổi. Thao tác được lưu trong lịch sử." })}
        details={removing ? [{ label: copy({ en: "Candidate", vi: "Ứng viên" }), value: removing.name ?? "—" }] : []}
        confirmLabel={copy({ en: "Remove", vi: "Bỏ đăng ký" })}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
        confirmVariant="primary"
        isPending={setReserve.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && setReserve.mutate({ leadId: removing.leadId, orderId, registered: false }, { onSettled: () => setRemoving(null) })}
      />
    </section>
    </>
  );
}
