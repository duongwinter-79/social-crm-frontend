import { useI18n } from "@/i18n";

/**
 * Lead pipeline status line — horizontal numbered stepper that fits its width.
 *
 * Grounded in the REAL backend lead state machine (src/features/leads/
 * lead-state-machine.ts), NOT the 9-step mockup. The happy path is the linear
 * spine below; the two branch states (INTERVIEW_FAILED, DISQUALIFIED) are off
 * the spine and are surfaced as a banner rather than a fake step, because the
 * state machine does not let them flow forward.
 *
 *   NEW → CONTACTED → QUALIFIED → MATCHING → MATCHED → INTERVIEW_SCHEDULED
 *   → INTERVIEW_PASSED → CONTRACT_SIGNED → VISA_PROCESSING → DEPARTED
 */

const SPINE = [
  "new",
  "contacted",
  "qualified",
  "matching",
  "matched",
  "interview_scheduled",
  "interview_passed",
  "contract_signed",
  "visa_processing",
  "departed",
] as const;

type SpineStatus = (typeof SPINE)[number];

/** Where a branch state visually sits on the spine, for the banner copy. */
const BRANCH_ANCHOR: Record<string, SpineStatus> = {
  interview_failed: "interview_scheduled",
  disqualified: "new",
};

function normalize(status: string): string {
  return status.toLowerCase();
}

export function LeadStatusLine(props: { status: string; className?: string }) {
  const { copy, formatLeadStatus } = useI18n();
  const status = normalize(props.status);

  const isBranch = status in BRANCH_ANCHOR;
  // For a branch state, light the spine up to the anchor so the operator still
  // sees how far the case got before it went off-track.
  const activeStatus = isBranch ? BRANCH_ANCHOR[status] : (status as SpineStatus);
  const currentIndex = SPINE.indexOf(activeStatus);
  const isDisqualified = status === "disqualified";

  return (
    <div className={props.className}>
      {/*
        Ten equal columns that always fit the width — no sideways scroll. The
        connector to the next step is drawn from each circle's centre across
        its column. Labels show from `sm`; on a phone ten labels cannot fit
        legibly, so the current step is named once underneath instead.
      */}
      <ol className="grid grid-cols-10 py-1.5">
        {SPINE.map((step, index) => {
          const isCompleted = index <= currentIndex && !isDisqualified;
          const isCurrent = index === currentIndex && !isBranch;
          return (
            <li key={step} className="relative flex min-w-0 flex-col items-center" aria-current={isCurrent ? "step" : undefined}>
              {index < SPINE.length - 1 ? (
                <div
                  aria-hidden="true"
                  className={`absolute left-1/2 top-[11px] h-0.5 w-full ${
                    index < currentIndex && !isDisqualified ? "bg-emerald-300" : "bg-slate-200"
                  }`}
                />
              ) : null}
              <div
                className={[
                  "relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                  isCurrent
                    ? "border-indigo-500 bg-indigo-500 text-white ring-4 ring-indigo-100"
                    : isCompleted
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-slate-200 bg-slate-100 text-slate-500",
                ].join(" ")}
              >
                {isCompleted && !isCurrent ? (
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
                ) : (
                  index + 1
                )}
              </div>
              <span
                className={[
                  "mt-1.5 hidden w-full break-words px-0.5 text-center text-xs leading-tight sm:block",
                  isCurrent ? "font-bold text-indigo-700" : isCompleted ? "font-medium text-slate-700" : "text-slate-500",
                ].join(" ")}
              >
                {formatLeadStatus(step)}
              </span>
            </li>
          );
        })}
      </ol>
      {!isBranch && currentIndex >= 0 ? (
        <p className="pb-2 text-center text-xs font-medium text-indigo-700 sm:hidden">
          {copy({ en: `Step ${currentIndex + 1}/${SPINE.length}`, vi: `Bước ${currentIndex + 1}/${SPINE.length}` })} ·{" "}
          {formatLeadStatus(SPINE[currentIndex])}
        </p>
      ) : null}

      {isBranch ? (
        <div
          className={`mt-1 rounded-xl border px-3 py-2 text-sm font-medium ${
            isDisqualified
              ? "border-slate-800 bg-slate-900 text-white"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {isDisqualified
            ? copy({ en: "Off pipeline — disqualified.", vi: "Ngoài quy trình — đã bị loại." })
            : copy({
                en: "Off pipeline — interview failed. The only allowed move is back to Matching.",
                vi: "Ngoài quy trình — rớt đơn. Chỉ được phép quay lại Đang ghép đơn.",
              })}{" "}
          <span className="font-bold">{formatLeadStatus(status)}</span>
        </div>
      ) : null}
    </div>
  );
}
