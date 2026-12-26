import { useState } from "react";
import { Button, Select } from "@social-crm/ui";
import { usePermissions, usePositionChoicesQuery, useSavePositionChoiceMutation, type Order, type PositionChoice } from "@social-crm/api";
import { useI18n } from "@/i18n";

/** What the worker would like and what the factory answered. Neither moves an application. */
export function PositionChoices({ leadId, order }: { leadId: string; order: Order }) {
  const choices = usePositionChoicesQuery(leadId, Boolean(order.positions?.length));
  if (!order.positions?.length || !choices.data) return null;
  const choice = choices.data.find((row) => row.order_id === order.id);
  return <ChoicesForm key={`${order.id}-${choice?.updatedAt}`} leadId={leadId} order={order} choice={choice} />;
}

function ChoicesForm({ leadId, order, choice }: { leadId: string; order: Order; choice?: PositionChoice }) {
  const { copy } = useI18n();
  const { canManageRecruitment } = usePermissions();
  const save = useSavePositionChoiceMutation(leadId);
  const saved = { worker: choice?.worker_position_id ?? "", factory: choice?.factory_position_id ?? "" };
  const [form, setForm] = useState(saved);
  const positions = order.positions ?? [];
  const pick = (side: "worker" | "factory", label: string) => (
    <Select label={label} value={form[side]} disabled={!canManageRecruitment} onChange={(event) => setForm({ ...form, [side]: event.target.value })}>
      <option value="">{copy({ en: "Not chosen yet", vi: "Chưa chọn" })}</option>
      {/* A stopped position can stay, not be chosen anew. */}
      {positions.filter((position) => position.status === "open" || position.id === saved[side]).map((position) => (
        <option key={position.id} value={position.id}>{position.name}{position.status === "stopped" ? copy({ en: " (stopped)", vi: " (đã dừng tuyển)" }) : ""}</option>
      ))}
    </Select>
  );
  const changed = { worker: form.worker !== saved.worker, factory: form.factory !== saved.factory };
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        {pick("worker", copy({ en: "The worker's choice", vi: "Người lao động chọn" }))}
        {pick("factory", copy({ en: "The factory's choice", vi: "Nhà máy chọn" }))}
      </div>
      {canManageRecruitment && (changed.worker || changed.factory) ? (
        <Button
          size="sm"
          variant="secondary"
          disabled={save.isPending}
          onClick={() => save.mutate({
            orderId: order.id,
            ...(changed.worker ? { workerPositionId: form.worker || null } : {}),
            ...(changed.factory ? { factoryPositionId: form.factory || null } : {}),
          })}
        >
          {save.isPending ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save choices", vi: "Lưu vị trí được chọn" })}
        </Button>
      ) : null}
    </div>
  );
}
