import type { OrderProgress } from "@social-crm/api";
import { useI18n } from "@/i18n";

/** How many of the wanted slots are given out, and how many people are still on the way. */
export function OrderProgressSummary(props: { progress?: OrderProgress; quantity?: number | null }) {
  const { copy } = useI18n();
  const { active = 0, interviewing = 0, waiting = 0, slots = 0 } = props.progress ?? {};
  const target = props.quantity && props.quantity > 0 ? props.quantity : null;
  const notes = [
    copy({ en: `${active} in progress`, vi: `${active} hồ sơ đang theo` }),
    interviewing ? copy({ en: `${interviewing} awaiting interview results`, vi: `${interviewing} chờ kết quả phỏng vấn` }) : null,
    waiting ? copy({ en: `${waiting} passed, waiting for a slot`, vi: `${waiting} đạt, chờ phân suất` }) : null
  ].filter(Boolean);

  return (
    <div className="min-w-[150px]">
      <div className="text-slate-900">
        <strong className="font-bold tabular-nums">{target ? `${slots}/${target}` : slots}</strong>{" "}
        {copy({ en: "slots given out", vi: "suất đã phân" })}
      </div>
      {target ? (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
          <div
            className={`h-full rounded-full ${slots >= target ? "bg-emerald-500" : "bg-indigo-600"}`}
            style={{ width: `${Math.min(100, (slots / target) * 100)}%` }}
          />
        </div>
      ) : null}
      {target && slots > target ? <div className="mt-1 text-[13px] font-semibold text-amber-700">{copy({ en: `${slots - target} above the quantity`, vi: `Vượt chỉ tiêu ${slots - target} suất` })}</div> : null}
      <div className="mt-1 text-[13px] text-slate-500">{notes.join(" · ")}</div>
    </div>
  );
}
