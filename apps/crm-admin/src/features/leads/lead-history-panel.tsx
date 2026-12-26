import { useState } from "react";
import { Button, Panel } from "@social-crm/ui";
import { useLeadHistoryQuery } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { useWhen } from "./lead-archive";
import { historyDetails, historyTitle } from "./lead-history";

const STEP = 20;

/** Everything done on this person, by whom and when. */
export function LeadHistoryPanel({ leadId }: { leadId: string }) {
  const { copy, formatEnum, formatDocumentType, formatFieldLabel } = useI18n();
  const when = useWhen();
  const [limit, setLimit] = useState(STEP);
  const query = useLeadHistoryQuery(leadId, limit);
  const entries = query.data?.data ?? [];

  return (
    <Panel title={copy({ en: "History", vi: "Lịch sử xử lý" })}>
      {query.isPending ? <p className="text-sm text-slate-500">{copy({ en: "Loading…", vi: "Đang tải…" })}</p> : null}
      {query.isError ? <p className="text-sm text-rose-700">{copy({ en: "The history could not be loaded.", vi: "Không tải được lịch sử." })}</p> : null}
      {query.isSuccess && !entries.length ? <p className="text-sm text-slate-500">{copy({ en: "Nothing recorded yet.", vi: "Chưa có hoạt động nào được ghi lại." })}</p> : null}
      <ol className="space-y-3">
        {entries.map((entry) => (
          <li key={entry.id} className="border-l-2 border-slate-200 pl-3 text-sm">
            <div className="font-semibold text-slate-900">{copy(historyTitle(entry))}</div>
            {historyDetails(entry, { copy, formatStatus: formatEnum, formatDocumentType, formatFieldLabel }).map((line, index) => (
              <div key={index} className="break-words text-slate-700">{line}</div>
            ))}
            {entry.reason ? <div className="break-words text-slate-700">{copy({ en: "Reason: ", vi: "Lý do: " })}{entry.reason}</div> : null}
            <div className="text-[13px] text-slate-500">{entry.system ? copy({ en: "The CRM", vi: "Hệ thống" }) : entry.actor} · {when(entry.at)}</div>
          </li>
        ))}
      </ol>
      {query.data && query.data.total > entries.length ? (
        <Button variant="secondary" size="sm" className="mt-3" disabled={query.isFetching} onClick={() => setLimit((value) => value + STEP)}>
          {copy({ en: "Show older", vi: "Xem các hoạt động cũ hơn" })}
        </Button>
      ) : null}
    </Panel>
  );
}
