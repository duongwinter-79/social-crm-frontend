import { useState } from "react";
import { Badge, Button, FieldGroup, Input, Panel } from "@social-crm/ui";
import { useOrderPositionMutation, usePermissions, type Order, type OrderPosition } from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { OrderFields } from "./order-fields";
import { criteriaSummary, hasPositions, POSITION_SECTIONS, POSITION_STATES, positionForm, positionPayload, positionProblem } from "./positions";

/** The positions of an order. `blocked` is why the first one cannot be added now. */
export function OrderPositionsPanel({ order, blocked, unsaved }: { order: Order; blocked: string | null; unsaved: boolean }) {
  const { copy } = useI18n();
  const { canManageOrders } = usePermissions();
  const [editing, setEditing] = useState<OrderPosition | "new" | null>(null);
  const [asking, setAsking] = useState<{ position: OrderPosition; action: "stop" | "remove" } | null>(null);
  const change = useOrderPositionMutation(order.id);
  const positions = order.positions ?? [];
  if (!positions.length && !canManageOrders) return null;

  const ask = (position: OrderPosition, action: "stop" | "remove") => {
    change.reset();
    setAsking({ position, action });
  };
  const add = (
    <Button variant={positions.length ? "secondary" : "primary"} size="sm" disabled={editing !== null || unsaved || (!positions.length && Boolean(blocked))} onClick={() => setEditing("new")}>
      {positions.length ? copy({ en: "Add position", vi: "Thêm vị trí" }) : copy({ en: "Divide into positions", vi: "Chia thành nhiều vị trí" })}
    </Button>
  );

  return (
    <Panel
      title={copy({ en: "Positions", vi: "Vị trí tuyển" })}
      subtitle={hasPositions(order)
        ? copy({ en: "Each position has its own criteria and number of people. The order adds them up.", vi: "Mỗi vị trí có tiêu chí và chỉ tiêu riêng. Số lượng của đơn được cộng từ các vị trí." })
        : copy({ en: "This order is one kind of work and uses the criteria above.", vi: "Đơn này chỉ có một loại công việc và dùng các tiêu chí ở trên." })}
      action={canManageOrders ? add : undefined}
    >
      {!positions.length && editing === null ? (
        <p className="text-sm text-slate-600">
          {unsaved ? copy({ en: "Save your changes first.", vi: "Hãy lưu các thay đổi trước." })
            : blocked ?? copy({ en: "If the factory recruits for different kinds of work, divide the order so that each one has its own criteria.", vi: "Nếu nhà máy tuyển cho nhiều công việc khác nhau, hãy chia đơn để mỗi công việc có tiêu chí riêng." })}
        </p>
      ) : null}
      <ul className="divide-y divide-slate-100">
        {positions.map((position) => (
          <li key={position.id} className="py-3 first:pt-0 last:pb-0">
            {editing !== "new" && editing?.id === position.id ? (
              <PositionEditor key={position.criteriaVersion} order={order} position={position} onClose={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="break-words text-[15px] text-slate-900">{position.name}</strong>
                    <Badge tone={POSITION_STATES[position.state].tone}>{copy(POSITION_STATES[position.state].label)}</Badge>
                    <span className="tabular-nums text-slate-600">{copy({ en: `${position.slots}/${position.quantity} slots given out`, vi: `${position.slots}/${position.quantity} suất đã phân` })}</span>
                  </div>
                  <p className="mt-1 break-words text-slate-600">{criteriaSummary(position, copy)}</p>
                  {position.requirements ? <p className="mt-0.5 break-words text-slate-500">{position.requirements}</p> : null}
                </div>
                {canManageOrders ? (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" disabled={editing !== null} onClick={() => setEditing(position)}>{copy({ en: "Edit", vi: "Sửa" })}</Button>
                    {position.status === "open" ? (
                      <Button size="sm" variant="secondary" onClick={() => ask(position, "stop")}>{copy({ en: "Stop recruiting", vi: "Dừng tuyển" })}</Button>
                    ) : (
                      <Button size="sm" variant="secondary" disabled={change.isPending} onClick={() => change.mutate({ positionId: position.id, payload: { status: "open" } })}>{copy({ en: "Continue recruiting", vi: "Tuyển tiếp" })}</Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => ask(position, "remove")}>{copy({ en: "Delete", vi: "Xóa" })}</Button>
                  </div>
                ) : null}
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === "new" ? <div className={positions.length ? "mt-3 border-t border-slate-200 pt-3" : ""}><PositionEditor order={order} onClose={() => setEditing(null)} /></div> : null}

      <ConfirmationDialog
        open={asking !== null}
        title={asking?.action === "remove" ? copy({ en: "Delete this position?", vi: "Xóa vị trí này?" }) : copy({ en: "Stop recruiting for this position?", vi: "Dừng tuyển vị trí này?" })}
        description={asking?.action === "remove"
          ? copy({ en: "Only a position nobody was ever nominated to can be deleted.", vi: "Bạn chỉ có thể xóa vị trí chưa từng có ứng viên được tiến cử." })
          : copy({ en: "Nobody new can be nominated to it. People already on it keep their step, and the other positions go on.", vi: "Vị trí này sẽ không nhận thêm người mới. Ứng viên đang theo vị trí vẫn giữ nguyên bước xử lý, và các vị trí khác vẫn tuyển bình thường." })}
        details={asking ? [{ label: copy({ en: "Position", vi: "Vị trí" }), value: asking.position.name }] : []}
        warning={change.isError ? getRequestErrorMessage(change.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
        confirmLabel={asking?.action === "remove" ? copy({ en: "Delete position", vi: "Xóa vị trí" }) : copy({ en: "Stop recruiting", vi: "Dừng tuyển" })}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
        isPending={change.isPending}
        onCancel={() => setAsking(null)}
        onConfirm={() => asking && change.mutate(
          asking.action === "remove" ? { positionId: asking.position.id, remove: true } : { positionId: asking.position.id, payload: { status: "stopped" } },
          { onSuccess: () => setAsking(null) },
        )}
      />
    </Panel>
  );
}

function PositionEditor({ order, position, onClose }: { order: Order; position?: OrderPosition; onClose: () => void }) {
  const { copy } = useI18n();
  const save = useOrderPositionMutation(order.id);
  // Kept from when the editor was opened: only what is typed here is sent.
  const [saved] = useState(() => positionForm(order, position));
  const [form, setForm] = useState(saved);
  const problem = positionProblem(form);
  const payload = positionPayload(form, position ? saved : undefined);
  const newCriteria = position && Object.keys(payload).some((key) => !["name", "quantity", "requirements"].includes(key));
  const set = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <div className="space-y-4">
      <FieldGroup columns={2}>
        <Input label={copy({ en: "Position name", vi: "Tên vị trí" })} maxLength={120} value={form.name} onChange={(event) => set("name", event.target.value)} />
        <Input label={copy({ en: "People needed", vi: "Chỉ tiêu" })} type="number" min={1} value={form.quantity} onChange={(event) => set("quantity", event.target.value)} />
      </FieldGroup>
      <OrderFields sections={POSITION_SECTIONS} form={form} disabled={false} onChange={set} />
      {newCriteria ? (
        <p className="text-sm text-amber-800">{copy({ en: "People on this position who have not passed the interview will be marked for a new check. Their step does not change.", vi: "Ứng viên đang theo vị trí này và chưa đạt phỏng vấn sẽ được đánh dấu cần đối chiếu lại. Bước xử lý của họ không thay đổi." })}</p>
      ) : null}
      {save.isError ? <p role="alert" className="text-sm text-rose-700">{getRequestErrorMessage(save.error, { en: "The position could not be saved.", vi: "Không lưu được vị trí." })}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={Boolean(problem) || !Object.keys(payload).length || save.isPending}
          onClick={() => save.mutate({ positionId: position?.id, payload }, { onSuccess: onClose })}
        >
          {save.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save position", vi: "Lưu vị trí" })}
        </Button>
        <Button variant="secondary" disabled={save.isPending} onClick={onClose}>{copy({ en: "Cancel", vi: "Hủy" })}</Button>
        {problem ? <span className="text-sm text-slate-500">{copy(problem)}</span> : null}
      </div>
    </div>
  );
}
