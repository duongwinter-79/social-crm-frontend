import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Input } from "@social-crm/ui";
import { usePermissions, useUpdateOrderMutation, type Order, type OrderStatus } from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { orderCode } from "./order-status";

type Move = { to: OrderStatus; label: { en: string; vi: string }; title: { en: string; vi: string }; text: { en: string; vi: string } };

const OPEN: Move = {
  to: "open",
  label: { en: "Open recruitment", vi: "Mở tuyển" },
  title: { en: "Open this order for recruitment?", vi: "Mở tuyển đơn này?" },
  text: { en: "Staff can then nominate candidates until the deadline or until the order is full.", vi: "Sau khi mở, nhân viên có thể tiến cử ứng viên cho đến hết hạn tuyển hoặc khi đủ chỉ tiêu." },
};
const PAUSE: Move = {
  to: "paused",
  label: { en: "Pause", vi: "Tạm dừng" },
  title: { en: "Pause this order?", vi: "Tạm dừng tuyển đơn này?" },
  text: { en: "Nobody new can be nominated until recruitment continues. Current candidates keep their step.", vi: "Không thể tiến cử thêm người mới cho đến khi tuyển tiếp. Ứng viên đang theo đơn vẫn giữ nguyên bước xử lý." },
};
const CLOSE: Move = {
  to: "closed",
  label: { en: "Close order", vi: "Đóng đơn" },
  title: { en: "Close this order?", vi: "Đóng đơn này?" },
  text: {
    en: "The round ends and nobody can be nominated any more. No candidate changes step. To recruit for this factory again, create a new round.",
    vi: "Đợt tuyển kết thúc và không nhận tiến cử nữa. Các ứng viên vẫn giữ nguyên bước xử lý. Khi nhà máy tuyển lại, hãy tạo đợt tuyển mới.",
  },
};
const REOPEN: Move = {
  to: "paused",
  label: { en: "Reopen order", vi: "Mở lại đơn" },
  title: { en: "Reopen an order closed by mistake?", vi: "Mở lại đơn đã đóng nhầm?" },
  text: {
    en: "The order comes back as paused, so that the deadline can be checked before recruiting again. For a new need, create a new round instead.",
    vi: "Đơn sẽ trở về trạng thái Tạm dừng để bạn kiểm tra hạn tuyển trước khi tuyển tiếp. Nếu nhà máy có nhu cầu mới, hãy tạo đợt tuyển mới.",
  },
};

/** Closed orders are reopened by an admin only. The server checks all of this again. */
function movesFor(order: Order, isAdmin: boolean): Move[] {
  if (order.status === "draft") return [OPEN, CLOSE];
  if (order.status === "open") return [PAUSE, CLOSE];
  if (order.status === "paused") return [{ ...OPEN, label: { en: "Continue recruiting", vi: "Tuyển tiếp" } }, CLOSE];
  return isAdmin ? [REOPEN] : [];
}

export function OrderActions(props: { order: Order; unsaved: boolean; activePeople: number }) {
  const { copy } = useI18n();
  const { order } = props;
  const { canManageOrders, isAdmin } = usePermissions();
  const update = useUpdateOrderMutation();
  const [move, setMove] = useState<Move | null>(null);
  const [reason, setReason] = useState("");
  if (!canManageOrders) return null;

  const start = (next: Move | null) => {
    update.reset();
    setReason("");
    setMove(next);
  };
  const warnings = [
    update.isError ? getRequestErrorMessage(update.error, { en: "The status could not be changed.", vi: "Không đổi được trạng thái đơn." }) : null,
    move === CLOSE && props.activePeople
      ? copy({
          en: `${props.activePeople} candidate(s) are still on this order. Close the application of those who were not selected, so they can be matched to another order.`,
          vi: `Còn ${props.activePeople} ứng viên đang theo đơn này. Với người chưa trúng tuyển, hãy đóng ứng tuyển của họ để có thể ghép sang đơn khác.`,
        })
      : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {movesFor(order, isAdmin).map((item) => (
        <Button key={item.label.en} variant={item.to === "open" ? "primary" : "secondary"} size="sm" disabled={props.unsaved} onClick={() => start(item)}>
          {copy(item.label)}
        </Button>
      ))}
      {order.status !== "draft" ? (
        <Link
          to={`/orders/new?from=${order.id}`}
          className="inline-flex min-h-[34px] items-center rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-[13px] font-semibold text-indigo-700 hover:bg-indigo-100 max-md:min-h-[44px]"
        >
          {copy({ en: "New round", vi: "Tạo đợt tuyển mới" })}
        </Link>
      ) : null}
      {props.unsaved ? <span className="text-[13px] text-slate-500">{copy({ en: "Save your changes before changing the status.", vi: "Hãy lưu thay đổi trước khi đổi trạng thái." })}</span> : null}

      <ConfirmationDialog
        open={Boolean(move)}
        title={move ? copy(move.title) : ""}
        description={move ? copy(move.text) : ""}
        details={[{ label: copy({ en: "Order", vi: "Đơn hàng" }), value: `${orderCode(order)} · ${order.name}` }]}
        warning={warnings.join(" ") || undefined}
        confirmLabel={move ? copy(move.label) : ""}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
        confirmVariant={move === CLOSE ? "danger" : "primary"}
        confirmDisabled={move === REOPEN && !reason.trim()}
        isPending={update.isPending}
        onConfirm={() => move && update.mutate({ id: order.id, patch: { status: move.to, ...(reason.trim() ? { reason: reason.trim() } : {}) } }, { onSuccess: () => setMove(null) })}
        onCancel={() => setMove(null)}
      >
        <Input
          label={move === REOPEN ? copy({ en: "Reason", vi: "Lý do" }) : copy({ en: "Reason (optional)", vi: "Lý do (không bắt buộc)" })}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </ConfirmationDialog>
    </div>
  );
}
