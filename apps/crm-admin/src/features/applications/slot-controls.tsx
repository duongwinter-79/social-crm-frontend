import { useState } from "react";
import { Badge, Button, Input } from "@social-crm/ui";
import {
  useAssignSlotMutation,
  useOrderProgressQuery,
  useOrdersQuery,
  usePermissions,
  useReleaseSlotMutation,
  useWaitForSlotMutation,
  type OrderSlot,
} from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { orderCode } from "../orders/order-status";
import { slotActions, slotLabel, type SlotAction, type SlotCase } from "./slots";

type Copy = { en: string; vi: string };

const TEXT: Record<SlotAction, { button: Copy; title: Copy; text: Copy; field: Copy }> = {
  assign: {
    button: { en: "Give a slot", vi: "Phân suất" },
    title: { en: "Give this person a slot?", vi: "Phân suất cho ứng viên này?" },
    text: { en: "The contract and visa can be recorded afterwards.", vi: "Sau khi phân suất, bạn có thể ghi nhận hợp đồng và visa." },
    field: { en: "What is this based on?", vi: "Căn cứ phân suất" },
  },
  wait: {
    button: { en: "Put on the waiting list", vi: "Đưa vào danh sách chờ suất" },
    title: { en: "Put this person on the waiting list?", vi: "Đưa ứng viên vào danh sách chờ suất?" },
    text: { en: "The application stays open. No slot is kept, and nobody gets one by themselves later.", vi: "Ứng tuyển vẫn đang được xử lý. Hệ thống không giữ suất và cũng không tự phân suất về sau." },
    field: { en: "Reason", vi: "Lý do" },
  },
  wait_end: {
    button: { en: "Take off the waiting list", vi: "Bỏ khỏi danh sách chờ suất" },
    title: { en: "Take this person off the waiting list?", vi: "Bỏ ứng viên khỏi danh sách chờ suất?" },
    text: { en: "The application stays open and the interview result is kept.", vi: "Ứng tuyển vẫn đang được xử lý và kết quả phỏng vấn được giữ nguyên." },
    field: { en: "Reason", vi: "Lý do" },
  },
  release: {
    button: { en: "Release slot", vi: "Nhả suất" },
    title: { en: "Release this slot?", vi: "Nhả suất này?" },
    text: {
      en: "The slot can then be given to someone else, which is a separate step. The interview result, documents and history stay. If the application is still open, the person waits for a slot again.",
      vi: "Sau khi nhả, suất này có thể được phân cho người khác bằng một thao tác riêng. Kết quả phỏng vấn, giấy tờ và lịch sử được giữ nguyên. Nếu ứng tuyển vẫn đang được xử lý, ứng viên sẽ quay lại trạng thái chờ phân suất.",
    },
    field: { en: "Reason and what it is based on", vi: "Lý do và căn cứ" },
  },
};

/** The slot badge, what it is based on, and what this user may do with it. */
export function SlotControls({ item, orderId, personName }: { item: SlotCase; orderId: string; personName?: string | null }) {
  const { copy } = useI18n();
  const { canAssignSlot, canReleaseSlot } = usePermissions();
  const [action, setAction] = useState<SlotAction | null>(null);
  const badge = slotLabel(item);
  if (!badge) return null;
  const note = item.slot ? item.slot.note : item.waitReason;
  return (
    <div className="space-y-1.5">
      <Badge tone={badge.tone}>{copy(badge.label)}</Badge>
      {note ? <p className="max-w-[36ch] break-words text-[13px] text-slate-600">{note}</p> : null}
      {slotActions(item, { assign: canAssignSlot, release: canReleaseSlot }).length ? (
        <div className="flex flex-wrap gap-2">
          {slotActions(item, { assign: canAssignSlot, release: canReleaseSlot }).map((name) => (
            <Button key={name} size="sm" variant={name === "assign" ? "primary" : "secondary"} onClick={() => setAction(name)}>{copy(TEXT[name].button)}</Button>
          ))}
        </div>
      ) : null}
      {action ? <SlotDialog key={action} action={action} item={item} orderId={orderId} personName={personName} onClose={() => setAction(null)} /> : null}
    </div>
  );
}

function SlotDialog(props: { action: SlotAction; item: SlotCase; orderId: string; personName?: string | null; onClose: () => void }) {
  const { copy } = useI18n();
  const { action, item } = props;
  const order = useOrdersQuery().data?.find((row) => row.id === props.orderId);
  const onOrder = useOrderProgressQuery().data?.find((row) => row.orderId === props.orderId)?.slots ?? 0;
  // The slots of a position are counted on their own.
  const position = order?.positions?.find((row) => row.id === item.positionId);
  const [used, quantity] = position ? [position.slots, position.quantity] : [onOrder, order?.quantity];
  const assign = useAssignSlotMutation();
  const wait = useWaitForSlotMutation();
  const release = useReleaseSlotMutation();
  const running = action === "assign" ? assign : action === "release" ? release : wait;
  const [reason, setReason] = useState("");
  const text = TEXT[action];

  const save = () => {
    const base = { id: item.applicationId, requestId: crypto.randomUUID(), expectedRevision: item.revision };
    const done = { onSuccess: props.onClose };
    if (action === "assign") assign.mutate({ ...base, note: reason.trim() }, done);
    else if (action === "release") release.mutate({ ...base, slotId: item.slot!.id, reason: reason.trim() }, done);
    else wait.mutate({ ...base, waiting: action === "wait", reason: reason.trim() }, done);
  };

  return (
    <ConfirmationDialog
      open
      title={copy(text.title)}
      description={copy(text.text)}
      details={[
        ...(props.personName ? [{ label: copy({ en: "Candidate", vi: "Ứng viên" }), value: props.personName }] : []),
        ...(order ? [
          { label: copy({ en: "Order", vi: "Đơn hàng" }), value: `${orderCode(order)} · ${order.name}` },
          ...(position ? [{ label: copy({ en: "Position", vi: "Vị trí" }), value: position.name }] : []),
          { label: copy({ en: "Slots given out", vi: "Đã phân suất" }), value: quantity ? `${used}/${quantity}` : copy({ en: `${used}, the order has no quantity yet`, vi: `${used}, đơn chưa có số lượng cần tuyển` }) },
        ] : []),
      ]}
      warning={running.isError ? getRequestErrorMessage(running.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
      confirmLabel={copy(text.button)}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      confirmVariant={action === "release" ? "danger" : "primary"}
      confirmDisabled={!reason.trim()}
      isPending={running.isPending}
      onCancel={props.onClose}
      onConfirm={save}
    >
      <div className="mt-4 text-left">
        <Input label={copy(text.field)} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </div>
    </ConfirmationDialog>
  );
}

/** Every slot this application had, the released ones too. */
export function SlotHistory({ slots }: { slots: OrderSlot[] }) {
  const { copy } = useI18n();
  if (!slots.length) return null;
  const day = (value: string) => formatDay(vietnamToday(new Date(value)));
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium text-slate-700">{copy({ en: "Slot history", vi: "Lịch sử phân suất" })}</summary>
      <ul className="mt-2 space-y-1.5">
        {[...slots].sort((a, b) => b.assignedAt.localeCompare(a.assignedAt)).map((slot) => (
          <li key={slot.id} className="break-words text-slate-600">
            {slot.carriedOver
              ? copy({ en: "Carried over from before slots were recorded", vi: "Được ghi nhận khi bắt đầu quản lý suất" })
              : [copy({ en: `Given on ${day(slot.assignedAt)}`, vi: `Phân ngày ${day(slot.assignedAt)}` }), slot.assignedBy, slot.note].filter(Boolean).join(" · ")}
            {slot.releasedAt ? (
              <div className="text-slate-500">
                {[copy({ en: `Released on ${day(slot.releasedAt)}`, vi: `Nhả ngày ${day(slot.releasedAt)}` }), slot.releasedBy, slot.releaseReason].filter(Boolean).join(" · ")}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}
