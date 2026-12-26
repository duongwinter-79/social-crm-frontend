import { useState } from "react";
import { Button, Panel } from "@social-crm/ui";
import { useOrderHistoryQuery } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { useWhen } from "../leads/lead-archive";
import { orderHistoryLines, orderHistoryTitle } from "./order-history";

const STEP = 20;

/** Every change of the order, with the old and the new value. */
export function OrderHistoryPanel({ orderId }: { orderId: string }) {
  const { copy } = useI18n();
  const when = useWhen();
  const [limit, setLimit] = useState(STEP);
  const query = useOrderHistoryQuery(orderId, limit);
  const entries = query.data?.data ?? [];

  return (
    <Panel title={copy({ en: "Change history", vi: "Lịch sử thay đổi" })}>
      {query.isPending ? <p className="text-sm text-slate-500">{copy({ en: "Loading…", vi: "Đang tải…" })}</p> : null}
      {query.isError ? <p className="text-sm text-rose-700">{copy({ en: "The history could not be loaded.", vi: "Không tải được lịch sử." })}</p> : null}
      {query.isSuccess && !entries.length ? <p className="text-sm text-slate-500">{copy({ en: "Nothing recorded yet.", vi: "Chưa có thay đổi nào được ghi lại." })}</p> : null}
      <ol className="space-y-3">
        {entries.map((entry) => (
          <li key={entry.id} className="border-l-2 border-slate-200 pl-3 text-sm">
            <div className="font-semibold text-slate-900">{copy(orderHistoryTitle(entry))}</div>
            {orderHistoryLines(entry, copy).map((line, index) => <div key={index} className="break-words text-slate-700">{line}</div>)}
            {entry.reason ? <div className="break-words text-slate-700">{copy({ en: "Reason: ", vi: "Lý do: " })}{entry.reason}</div> : null}
            <div className="text-[13px] text-slate-500">{entry.actor} · {when(entry.at)}</div>
          </li>
        ))}
      </ol>
      {query.data && query.data.total > entries.length ? (
        <Button variant="secondary" size="sm" className="mt-3" disabled={query.isFetching} onClick={() => setLimit((value) => value + STEP)}>
          {copy({ en: "Show older", vi: "Xem các thay đổi cũ hơn" })}
        </Button>
      ) : null}
    </Panel>
  );
}
