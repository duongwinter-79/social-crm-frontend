import type { OrderProgress } from "@social-crm/api";
import { useI18n } from "@/i18n";

/** How many of the wanted workers have passed, and how many are still on the way. */
export function OrderProgressSummary(props: { progress?: OrderProgress; quantity?: number | null }) {
  const { copy } = useI18n();
  const { active = 0, interviewing = 0, passed = 0 } = props.progress ?? {};
  const target = props.quantity && props.quantity > 0 ? props.quantity : null;
  const notes = [
    copy({ en: `${active} in progress`, vi: `${active} hồ sơ đang theo` }),
    interviewing ? copy({ en: `${interviewing} awaiting interview results`, vi: `${interviewing} chờ kết quả phỏng vấn` }) : null
  ].filter(Boolean);

  return (
    <div className="min-w-[150px]">
      <div className="text-slate-900">
        <strong className="font-bold tabular-nums">{target ? `${passed}/${target}` : passed}</strong>{" "}
        {copy({ en: "passed the interview", vi: "đã đậu phỏng vấn" })}
      </div>
      {target ? (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <div
            className={`h-full rounded-full ${passed >= target ? "bg-emerald-500" : "bg-indigo-600"}`}
            style={{ width: `${Math.min(100, (passed / target) * 100)}%` }}
          />
        </div>
      ) : null}
      <div className="mt-1 text-[13px] text-slate-500">{notes.join(" · ")}</div>
    </div>
  );
}
