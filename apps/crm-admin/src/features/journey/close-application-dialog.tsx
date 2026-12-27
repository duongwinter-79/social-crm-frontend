import { useState } from "react";
import { Input } from "@social-crm/ui";
import { useCloseApplicationMutation, usePermissions, type ApplicationRecord, type ClosedAs } from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { CLOSING_LABELS, closingsFor } from "../applications/application-logic";
import { currentSlot } from "../applications/slots";
import { formatDay } from "../milestones/milestones";

/** One dialog for every way an application ends: what kind, why, and what follows. */
export function CloseApplicationDialog({ application, onClose }: { application: ApplicationRecord; onClose: () => void }) {
  const { copy } = useI18n();
  const { isAdmin } = usePermissions();
  const close = useCloseApplicationMutation();
  const kinds = closingsFor(application.status, isAdmin);
  const [as, setAs] = useState<ClosedAs | null>(null);
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const recorded = [
    application.contractDate && copy({ en: "contract", vi: "hợp đồng" }),
    application.visaDate && copy({ en: "visa", vi: "visa" }),
    application.flightDate && copy({ en: `flight on ${formatDay(application.flightDate)}`, vi: `lịch bay ngày ${formatDay(application.flightDate)}` })
  ].filter(Boolean);
  const warnings = [
    recorded.length
      ? copy({
          en: `This application already has a ${recorded.join(", ")}. They stay in its history and do not move to another order.`,
          vi: `Lần ứng tuyển này đã có ${recorded.join(", ")}. Các thông tin này được giữ trong lịch sử và không chuyển sang đơn khác.`
        })
      : null,
    currentSlot(application)
      ? copy({ en: "The slot still counts on this order until an admin releases it.", vi: "Suất đã phân vẫn được tính trong đơn này cho đến khi quản trị viên nhả suất." })
      : null
  ].filter(Boolean);

  return (
    <ConfirmationDialog
      open
      title={copy({ en: "Close this application", vi: "Đóng lần ứng tuyển này" })}
      description={copy({
        en: "The candidate returns to matching if the form is complete, otherwise to consulting. The form and documents are kept. The costs stay with this order.",
        vi: "Ứng viên trở về bước Ghép đơn nếu Form đã đủ thông tin, nếu chưa đủ thì trở về bước Tư vấn. Form và giấy tờ được giữ nguyên. Các khoản chi phí ở lại với đơn này."
      })}
      details={[{ label: copy({ en: "Order", vi: "Đơn hàng" }), value: application.order?.name ?? application.order_id }]}
      warning={warnings.join(" ") || undefined}
      confirmLabel={copy({ en: "Close application", vi: "Đóng ứng tuyển" })}
      pendingLabel={copy({ en: "Closing…", vi: "Đang đóng…" })}
      cancelLabel={copy({ en: "Go back", vi: "Quay lại" })}
      confirmDisabled={!as || !reason.trim() || !checked}
      error={close.isError ? getRequestErrorMessage(close.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
      isPending={close.isPending}
      onCancel={onClose}
      onConfirm={() =>
        as &&
        close.mutate(
          { id: application.id, requestId: crypto.randomUUID(), expectedRevision: application.revision, as, reason: reason.trim() },
          { onSuccess: onClose }
        )
      }
    >
      <div className="mt-4 space-y-3 text-left">
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-medium text-slate-700">{copy({ en: "What happened?", vi: "Lý do kết thúc" })}</legend>
          {kinds.map((kind) => (
            <label key={kind} className="flex items-start gap-2 text-sm text-slate-800">
              <input type="radio" name="closed-as" className="mt-0.5 h-4 w-4" checked={as === kind} onChange={() => setAs(kind)} />
              {copy(CLOSING_LABELS[kind])}
            </label>
          ))}
        </fieldset>
        <Input label={copy({ en: "Explanation", vi: "Giải thích cụ thể" })} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          {copy({ en: "I confirm that this application ends here.", vi: "Tôi xác nhận kết thúc lần ứng tuyển này." })}
        </label>
      </div>
    </ConfirmationDialog>
  );
}
