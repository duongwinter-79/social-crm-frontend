import { getRequestErrorMessage } from "@/app/request-notifications";
import { useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Input } from "@social-crm/ui";
import {
  useExportFormStandardMutation,
  useFormStandardReadinessQuery,
  useUpdateLeadDossierMutation,
  useUpdateLeadMutation,
  useUpdateLeadQualificationMutation,
  type Lead,
  type LeadQualificationSnapshot
} from "@social-crm/api";
import { useI18n } from "@/i18n";
import {
  CONTRACT_OPTIONS,
  EDUCATION_OPTIONS,
  EMPTY_WORK_ROW,
  ENGLISH_OPTIONS,
  HAND_OPTIONS,
  HEALTH_FIT_OPTIONS,
  MARITAL_OPTIONS,
  REGION_OPTIONS,
  RISK_HISTORY_OPTIONS,
  TATTOO_STATUS_OPTIONS,
  YES_NO_OPTIONS,
  VACCINATION_OPTIONS,
  VISION_OPTIONS,
  contactChannelLabel,
  parseWholeNumber,
  readEducation,
  readEnglish,
  readHand,
  readMarital,
  readVision,
  readWorkRows,
  visionLegacyDetail,
  exportFileName,
  suggestedExportName,
  CHINESE_OPTIONS,
  parseYear,
  readChinese,
  writeChinese,
  readYesNoText,
  text,
  writeEnglish,
  type WorkRow
} from "./form-chuan-values";
import { vietnamToday } from "../milestones/milestones";
import { ageOn, isUnusual, parseDay, parseMeasurement, showDay } from "./person-data";

/**
 * FORM CHUẨN entry screen — the worker's form, filled on screen in the order of
 * the paper "PHIẾU ĐĂNG KÝ HỒ SƠ VÀ CAM KẾT", then exported as a .docx to print
 * and sign.
 *
 * Every input shows the VERIFIED value only — the same layer the export prints
 * and the QUALIFIED → MATCHING gate reads. An unconfirmed AI value is offered
 * beside the input ("Dùng"), never pre-filled, so nothing reaches the signed
 * form without a person choosing it. Saving writes each field to where it
 * lives: identity → lead, scoring fields → qualification (both stamp them
 * verified), everything else → the dossier. Only changed fields are sent.
 */

type Soft = Record<string, unknown>;

interface Draft {
  fullName: string;
  phone: string;
  /** Lead.region — a plain lead column, not part of the verified layer. */
  region: string;
  birthYear: string;
  gender: string;
  height: string;
  weight: string;
  experienceField: string;
  desiredIndustry: string;
  desiredSalary: string;
  preferredRegion: string[];
  address: string;
  /** Dossier date of birth, ISO yyyy-mm-dd. */
  dateOfBirth: string;
  // Tri-state qualification answers held as "" | "true" | "false" so an
  // unanswered question stays distinguishable from a "no".
  hasPassport: string;
  hasWorkedAbroad: string;
  healthMeetsCriteria: string;
  /** Qualification enum; "" means unknown. See RISK_HISTORY_OPTIONS. */
  hasRiskHistory: string;
  /** Qualification enum; "" means unknown. See TATTOO_STATUS_OPTIONS. */
  tattooStatus: string;
  // Whole-number qualification fields, held as text while being typed.
  experienceYears: string;
  readyToDepartInMonths: string;
  lateCancellationCount: string;
  noShowCount: string;
  unreasonableCancellationCount: string;
  inconsistentInfoCount: string;
  /** Free-text operator note on the qualification record. */
  note: string;
  /** Lead.displayName — the channel handle, a plain lead column. */
  displayName: string;
  soft: Soft;
}

/** Whole-number Draft keys: parsed on save, cleared to null when blank. */
const COUNT_KEYS = [
  "experienceYears",
  "readyToDepartInMonths",
  "lateCancellationCount",
  "noShowCount",
  "unreasonableCancellationCount",
  "inconsistentInfoCount"
] as const;

/** Field names for the save error — never show the operator a code key. */
const COUNT_LABELS: Record<(typeof COUNT_KEYS)[number], { en: string; vi: string }> = {
  experienceYears: { en: "Experience years", vi: "Số năm kinh nghiệm" },
  readyToDepartInMonths: { en: "Ready to depart (months)", vi: "Sẵn sàng xuất cảnh (tháng)" },
  lateCancellationCount: { en: "Late cancellations", vi: "Số lần hủy muộn" },
  noShowCount: { en: "No-shows", vi: "Số lần vắng mặt" },
  unreasonableCancellationCount: { en: "Unreasonable cancellations", vi: "Số lần hủy vô lý" },
  inconsistentInfoCount: { en: "Inconsistent info", vi: "Thông tin không nhất quán" }
};

/** Lead fields on this screen → the keys the verified layer may hold them under. */
const VERIFIED_KEYS: Record<
  Exclude<keyof Draft, "address" | "dateOfBirth" | "region" | "displayName" | "note" | "soft">,
  string[]
> = {
  fullName: ["fullName"],
  phone: ["phone"],
  birthYear: ["birthYear", "age"],
  gender: ["gender"],
  height: ["height", "heightCm"],
  weight: ["weight", "weightKg"],
  experienceField: ["experienceField"],
  desiredIndustry: ["desiredIndustry"],
  desiredSalary: ["desiredSalary"],
  preferredRegion: ["preferredRegion", "preferredRegions"],
  hasPassport: ["hasPassport"],
  hasWorkedAbroad: ["hasWorkedAbroad"],
  healthMeetsCriteria: ["healthMeetsCriteria"],
  hasRiskHistory: ["hasRiskHistory"],
  tattooStatus: ["tattooStatus"],
  experienceYears: ["experienceYears"],
  readyToDepartInMonths: ["readyToDepartInMonths"],
  lateCancellationCount: ["lateCancellationCount"],
  noShowCount: ["noShowCount"],
  unreasonableCancellationCount: ["unreasonableCancellationCount"],
  inconsistentInfoCount: ["inconsistentInfoCount"]
};

/** Verified-layer boolean → the "" | "true" | "false" the tri-state Segs hold. */
function boolText(v: unknown): string {
  if (v === true || v === "true") return "true";
  if (v === false || v === "false") return "false";
  return "";
}

function verifiedValue(lead: Lead, verifiedData: Record<string, unknown>, keys: string[]): unknown {
  const listed = Array.isArray(lead.verifiedKeys) ? lead.verifiedKeys : null;
  for (const k of keys) {
    if (listed ? listed.includes(k) : verifiedData[k] != null) {
      const v = verifiedData[k];
      // `age` is the legacy spelling of a verified birth year.
      if (k === "age" && typeof v === "number") return new Date().getFullYear() - v;
      return v;
    }
  }
  return undefined;
}

function buildBaseline(lead: Lead, snapshot: LeadQualificationSnapshot | undefined, profile: Soft | null): Draft {
  const vd = snapshot?.verifiedData ?? lead.verifiedProfileData ?? {};
  const v = (k: keyof typeof VERIFIED_KEYS) => verifiedValue(lead, vd, VERIFIED_KEYS[k]);
  const regions = v("preferredRegion");
  const soft = profile?.softFields;
  return {
    fullName: text(v("fullName")),
    phone: text(v("phone")),
    region: text(lead.region),
    birthYear: text(v("birthYear")),
    gender: text(v("gender")),
    height: text(v("height")),
    weight: text(v("weight")),
    experienceField: text(v("experienceField")),
    desiredIndustry: text(v("desiredIndustry")),
    desiredSalary: text(v("desiredSalary")),
    preferredRegion: Array.isArray(regions) ? regions.filter((r): r is string => typeof r === "string") : [],
    address: text(profile?.address),
    dateOfBirth: showDay(text(profile?.dateOfBirth).slice(0, 10)),
    hasPassport: boolText(v("hasPassport")),
    hasWorkedAbroad: boolText(v("hasWorkedAbroad")),
    healthMeetsCriteria: boolText(v("healthMeetsCriteria")),
    hasRiskHistory: text(v("hasRiskHistory")),
    tattooStatus: text(v("tattooStatus")),
    experienceYears: text(v("experienceYears")),
    readyToDepartInMonths: text(v("readyToDepartInMonths")),
    lateCancellationCount: text(v("lateCancellationCount")),
    noShowCount: text(v("noShowCount")),
    unreasonableCancellationCount: text(v("unreasonableCancellationCount")),
    inconsistentInfoCount: text(v("inconsistentInfoCount")),
    // The qualification note is tucked inside the verified bag's meta, not a
    // column of its own — mirrors readQualificationNote in lead-workbench-page.
    note: text((vd._qualificationMeta as Record<string, unknown> | undefined)?.note),
    displayName: text(lead.displayName),
    soft: soft && typeof soft === "object" && !Array.isArray(soft) ? { ...(soft as Soft) } : {}
  };
}

/** Unverified values the operator may adopt: lead merged layer (AI / typed), then the dossier. */
function buildSuggestions(lead: Lead, snapshot: LeadQualificationSnapshot | undefined, profile: Soft | null) {
  const m = snapshot?.mergedData ?? {};
  const p = profile ?? {};
  const pick = (...vals: unknown[]) => vals.map(text).find((x) => x.trim() !== "") ?? "";
  return {
    fullName: pick(lead.fullName, p.fullName),
    phone: pick(lead.phone),
    dateOfBirth: showDay(pick(lead.dateOfBirth)),
    address: pick(lead.importDetails?.address),
    birthYear: pick(m.birthYear, lead.birthYear, p.birthYear),
    gender: pick(m.gender, lead.gender, p.gender),
    height: pick(m.height, m.heightCm, lead.heightCm, p.heightCm),
    weight: pick(m.weight, m.weightKg, lead.weightKg, p.weightKg),
    experienceField: pick(m.experienceField, p.experienceField),
    desiredIndustry: pick(m.desiredIndustry, p.desiredIndustry),
    desiredSalary: pick(m.desiredSalary, p.desiredSalary)
  } as Record<string, string>;
}

const MEASUREMENT_PROBLEM = {
  height: { en: "Height: enter a number of centimetres, such as 165 or 165.5.", vi: "Chiều cao: hãy nhập số cm, ví dụ 165 hoặc 165,5." },
  weight: { en: "Weight: enter a number of kilograms, such as 52 or 52.5.", vi: "Cân nặng: hãy nhập số kg, ví dụ 52 hoặc 52,5." }
};

/** What to correct in the birth date or year, or null. */
function birthProblem(draft: Pick<Draft, "dateOfBirth" | "birthYear">): { en: string; vi: string } | null {
  const [day, year] = [parseDay(draft.dateOfBirth), parseYear(draft.birthYear)];
  if (day === undefined) return { en: "Date of birth: enter a real day as DD/MM/YYYY, not after today.", vi: "Ngày sinh: hãy nhập một ngày có thật theo dạng ngày/tháng/năm, không sau hôm nay." };
  if (year === undefined) return { en: "Birth year: enter 4 digits.", vi: "Năm sinh: hãy nhập đủ 4 chữ số." };
  if (day && year && Number(day.slice(0, 4)) !== year) return { en: "The birth year does not match the date of birth.", vi: "Năm sinh không khớp với ngày sinh." };
  return null;
}

/** Family birth years: typed as text, sent as a 4-digit year. */
const YEAR_KEYS: ReadonlySet<string> = new Set(["fatherBirthYear", "motherBirthYear", "spouseBirthYear"]);

/**
 * Row layouts that size to the form pane, not the window. The pane sits beside
 * the app sidebar and the section menu, so at a 1280px window it is ~580px
 * wide; `sm:`/`xl:` column counts, which read the window, put five 250px
 * fields in it and the form scrolled sideways. These fit as many columns of at
 * least the given width as the pane has room for, down to one.
 */
const ROW_WIDE = "grid gap-5 grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]";
const ROW = "grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]";
const ROW_NARROW = "grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))]";
/** Short answers (numbers, two-option choices): pairs up even on a phone. */
const ROW_SHORT = "grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))]";
const ROW_TINY = "grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))]";

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function blankToNull(v: unknown): unknown {
  if (typeof v === "string" && v.trim() === "") return null;
  if (Array.isArray(v) && v.length === 0) return null;
  return v ?? null;
}

// ── small controls ──────────────────────────────────────────────────────

function Seg<T extends string>(props: {
  label: string;
  options: ReadonlyArray<T | { value: T; label: string }>;
  value: T | null;
  onChange: (v: T) => void;
  disabled?: boolean;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <span className="font-medium text-slate-600">
        {props.label}
        {props.required ? <span className="ml-0.5 text-amber-700">*</span> : null}
      </span>
      <div role="group" aria-label={props.label} className="flex flex-wrap gap-1.5">
        {props.options.map((o) => {
          const value = typeof o === "string" ? o : o.value;
          const label = typeof o === "string" ? o : o.label;
          const on = props.value === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              disabled={props.disabled}
              onClick={() => props.onChange(value)}
              className={`min-h-[40px] rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                on
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** "AI gợi ý" line under a lead field whose shown value is not verified yet. */
function Unverified(props: { value: string; current: string; onUse: () => void; disabled?: boolean }) {
  const { copy } = useI18n();
  if (!props.value || props.value === props.current) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <span>
        {copy({ en: "Unverified:", vi: "Chưa xác minh:" })} <span className="font-medium text-slate-700">{props.value}</span>
      </span>
      <button
        type="button"
        disabled={props.disabled}
        onClick={props.onUse}
        className="font-semibold text-indigo-600 underline-offset-2 hover:underline disabled:opacity-50"
      >
        {copy({ en: "Use", vi: "Dùng" })}
      </button>
    </div>
  );
}

function Section(props: { id: string; num: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section id={props.id} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h3 className="text-base font-bold text-slate-900">
        {props.num} · {props.title}
      </h3>
      {props.hint ? <p className="mt-1 text-sm text-slate-500">{props.hint}</p> : null}
      <div className="mt-4 space-y-4">{props.children}</div>
    </section>
  );
}

/** Asks for the exported file's name; Enter keeps the suggestion. */
function ExportNameDialog(props: {
  value: string;
  fallback: string;
  /** Unsaved edits get saved before the export — say so on the button. */
  willSave: boolean;
  onChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: (filename: string) => void;
}) {
  const { copy } = useI18n();
  const titleId = "fc-export-name-title";
  const filename = exportFileName(props.value, props.fallback);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4"
      onKeyDown={(e) => e.key === "Escape" && props.onCancel()}
      onClick={(e) => e.target === e.currentTarget && props.onCancel()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          props.onConfirm(filename);
        }}
      >
        <h2 id={titleId} className="text-base font-bold text-slate-900">
          {copy({ en: "Export FORM CHUẨN", vi: "Xuất FORM CHUẨN" })}
        </h2>
        <Input
          label={copy({ en: "File name", vi: "Tên tệp" })}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          spellCheck={false}
        />
        <p className="break-all text-xs text-slate-500">
          {copy({ en: "Saved as", vi: "Tệp sẽ lưu là" })} <span className="font-semibold text-slate-700">{filename}</span>
          <span className="block break-normal pt-1">
            {copy({
              en: "Vietnamese marks and symbols are dropped so every browser keeps the name.",
              vi: "Dấu tiếng Việt và ký tự đặc biệt được bỏ để mọi trình duyệt giữ đúng tên tệp."
            })}
          </span>
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={props.onCancel}>
            {copy({ en: "Cancel", vi: "Hủy" })}
          </Button>
          <Button type="submit">
            {props.willSave ? copy({ en: "Save & export", vi: "Lưu & xuất" }) : copy({ en: "Export", vi: "Xuất" })}
          </Button>
        </div>
      </form>
    </div>
  );
}

// ── the panel ───────────────────────────────────────────────────────────

export function FormChuanEntryPanel(props: {
  leadId: string;
  lead: Lead;
  qualification: LeadQualificationSnapshot | undefined;
  /** CandidateProfile row (null until the lead has a dossier). */
  profile: Soft | null;
  canEdit: boolean;
  canViewPii: boolean;
}) {
  const { copy } = useI18n();
  const { leadId, lead, qualification, profile, canEdit, canViewPii } = props;
  const queryClient = useQueryClient();
  const readiness = useFormStandardReadinessQuery(leadId);
  const updateLead = useUpdateLeadMutation();
  const updateQualification = useUpdateLeadQualificationMutation(leadId);
  const updateDossier = useUpdateLeadDossierMutation(leadId);
  const exportForm = useExportFormStandardMutation(leadId);

  const baseline = useMemo(() => buildBaseline(lead, qualification, profile), [lead, qualification, profile]);
  const suggestions = useMemo(() => buildSuggestions(lead, qualification, profile), [lead, qualification, profile]);
  // Unsaved edits, layered over the server values. Holding only the edits (not
  // a copy of everything) means a background refetch never fights the
  // operator's typing, and a save simply clears them once the refreshed server
  // values are in.
  const [edits, setEdits] = useState<Partial<Omit<Draft, "soft">> & { soft?: Soft }>({});
  const draft: Draft = useMemo(
    () => ({ ...baseline, ...edits, soft: { ...baseline.soft, ...(edits.soft ?? {}) } }),
    [baseline, edits]
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  // Hình xăm keeps its answer and detail in one text field (tattooNote), so a
  // detail being typed ("K…") could read back as "Không" and hide its own box.
  // The clicked answer is held here until the next save.
  const [tattooAnswer, setTattooAnswer] = useState<"yes" | "no" | null>(null);

  const set = <K extends keyof Omit<Draft, "soft">>(k: K, v: Draft[K]) => setEdits((e) => ({ ...e, [k]: v }));
  const soft = draft.soft;
  /** A complete birth date also says the birth year. */
  const setBirthDate = (typed: string) => {
    const day = parseDay(typed);
    setEdits((e) => ({ ...e, dateOfBirth: typed, ...(day ? { birthYear: day.slice(0, 4) } : {}) }));
  };
  const age = ageOn(vietnamToday(), parseDay(draft.dateOfBirth), parseYear(draft.birthYear));
  const unusual = (k: "height" | "weight") =>
    isUnusual(k, draft[k]) ? copy({ en: "This is unusual. Please check it.", vi: "Số này khác thường. Bạn hãy kiểm tra lại." }) : undefined;
  const setSoft = (patch: Soft) => setEdits((e) => ({ ...e, soft: { ...(e.soft ?? {}), ...patch } }));
  const dirty = !sameJson(draft, baseline);
  const disabled = !canEdit;

  const saving = updateLead.isPending || updateQualification.isPending || updateDossier.isPending;

  async function save(): Promise<boolean> {
    setSaveError(null);
    const changed = (k: keyof Draft) => !sameJson(draft[k], baseline[k]);
    // Read the printed tattoo answer the same way the form does, from the
    // draft rather than the saved soft fields, so an unsaved flip counts.
    const tattooAnswerNow = tattooAnswer ?? readYesNoText(draft.soft.tattooNote).answer;
    try {
      const identity: Record<string, unknown> = {};
      if (changed("fullName")) identity.fullName = draft.fullName.trim();
      // A caller who only sees a masked phone must never send it back.
      if (canViewPii && changed("phone")) identity.phone = draft.phone.trim();
      if (changed("region")) identity.region = draft.region.trim() || null;
      if (changed("displayName")) identity.displayName = draft.displayName.trim() || null;

      const q: Record<string, unknown> = {};
      if (changed("dateOfBirth") || changed("birthYear")) {
        const problem = birthProblem(draft);
        if (problem) throw new Error(copy(problem));
      }
      if (changed("birthYear")) q.birthYear = parseYear(draft.birthYear);
      for (const k of ["height", "weight"] as const) {
        if (!changed(k)) continue;
        const n = parseMeasurement(draft[k]);
        if (n === undefined) throw new Error(copy(MEASUREMENT_PROBLEM[k]));
        q[k] = n;
      }
      if (changed("gender")) q.gender = draft.gender || null;
      for (const k of ["experienceField", "desiredIndustry", "desiredSalary"] as const) {
        if (changed(k)) q[k] = draft[k].trim() || null;
      }
      if (changed("preferredRegion")) q.preferredRegion = draft.preferredRegion;
      // Tri-state: "" clears the answer rather than sending a false.
      for (const k of ["hasPassport", "hasWorkedAbroad", "healthMeetsCriteria"] as const) {
        if (changed(k)) q[k] = draft[k] === "" ? null : draft[k] === "true";
      }
      if (changed("hasRiskHistory")) q.hasRiskHistory = draft.hasRiskHistory || null;
      // "No tattoo" means there is no risk grade to carry. Derive it from the
      // printed answer instead of trusting the draft: the grade's control is
      // hidden once the answer is "Không", so a value set before the answer
      // was corrected would otherwise be saved — and, worse, could never be
      // cleared again from this screen. tattooStatus feeds order matching.
      if (tattooAnswerNow === "no") {
        if (baseline.tattooStatus !== "") q.tattooStatus = null;
      } else if (changed("tattooStatus")) {
        q.tattooStatus = draft.tattooStatus || null;
      }
      if (changed("note")) q.note = draft.note.trim() || null;
      for (const k of COUNT_KEYS) {
        if (!changed(k)) continue;
        const raw = draft[k].trim();
        if (raw === "") {
          q[k] = null;
          continue;
        }
        const n = parseWholeNumber(raw);
        if (n === undefined) {
          const label = copy(COUNT_LABELS[k]);
          throw new Error(
            copy({
              en: `${label}: enter a whole number from 0 to 999`,
              vi: `${label}: nhập số nguyên từ 0 đến 999`
            })
          );
        }
        q[k] = n;
      }

      const softPatch: Soft = {};
      for (const k of new Set([...Object.keys(draft.soft), ...Object.keys(baseline.soft)])) {
        if (sameJson(draft.soft[k], baseline.soft[k])) continue;
        let v = blankToNull(draft.soft[k]);
        // Year inputs hold the text being typed; send it as a year, or stop.
        if (YEAR_KEYS.has(k) && typeof v === "string") {
          const y = parseYear(v);
          if (y === undefined) throw new Error(copy({ en: `${k}: enter a 4-digit year`, vi: `Năm sinh phải gồm 4 chữ số (${v})` }));
          v = y;
        }
        softPatch[k] = v;
      }
      const typedPatch: Record<string, string | null> = {};
      if (changed("address")) typedPatch.address = draft.address.trim() || null;
      if (changed("dateOfBirth")) typedPatch.dateOfBirth = parseDay(draft.dateOfBirth) ?? null;
      const typed = Object.keys(typedPatch).length ? typedPatch : undefined;

      // One after another, never in parallel: the identity and qualification
      // writes both extend the lead's verifiedKeys, and concurrent writes would
      // drop one side's keys.
      if (Object.keys(identity).length) await updateLead.mutateAsync({ id: leadId, patch: identity });
      if (Object.keys(q).length) await updateQualification.mutateAsync(q);
      if (typed || Object.keys(softPatch).length) {
        await updateDossier.mutateAsync({ ...(typed ? { typed } : {}), ...(Object.keys(softPatch).length ? { softFields: softPatch } : {}) });
      }
      await Promise.all([
        queryClient.refetchQueries({ queryKey: ["lead", leadId] }),
        queryClient.refetchQueries({ queryKey: ["candidate", "by-lead", leadId] }),
        readiness.refetch()
      ]);
      setEdits({});
      setTattooAnswer(null);
      return true;
    } catch (err) {
      // What this screen found itself, or the server's answer.
      const ownProblem = err instanceof Error && !("isAxiosError" in err) ? err.message : null;
      setSaveError(ownProblem ?? getRequestErrorMessage(err, { en: "The form could not be saved.", vi: "Chưa lưu được Form." }));
      return false;
    }
  }

  // The export asks for a file name first, pre-filled with the usual pattern;
  // `null` = dialog closed.
  const [exportName, setExportName] = useState<string | null>(null);
  const defaultExportName = suggestedExportName(draft.fullName || lead.fullName || "", leadId);

  async function saveAndExport(filename: string) {
    if (dirty && !(await save())) return;
    exportForm.mutate(filename);
  }

  // ── derived view state ────────────────────────────────────────────────
  const tattooRead = readYesNoText(soft.tattooNote);
  const tattoo = { answer: tattooAnswer ?? tattooRead.answer, detail: tattooRead.detail };
  const surgery = readYesNoText(soft.surgery);
  const defect = readYesNoText(soft.birthDefect);
  const vision = readVision(soft.vision);
  const marital = readMarital(soft.maritalStatus);
  const workRows = readWorkRows(soft.workExperience);
  const shownRows = workRows.length ? workRows : [EMPTY_WORK_ROW];
  const [excelRow] = readWorkRows(lead.importDetails?.work ? [lead.importDetails.work] : []);
  const beenToTaiwan = soft.hasBeenToTaiwan === true ? "Đã từng" : soft.hasBeenToTaiwan === false ? "Chưa" : null;

  const missing = readiness.data?.requiredMissing ?? [];
  const exportedAt = readiness.data?.formExportedAt;
  const awaitingSignature = readiness.data?.awaitingSignature ?? false;

  const setWorkRows = (rows: WorkRow[]) => setSoft({ workExperience: rows });
  const yesNoDetail = (
    label: string,
    answer: "yes" | "no" | null,
    onAnswer: (yes: boolean) => void,
    detail: string,
    onDetail: (v: string) => void,
    placeholder: string
  ) => (
    <div className="flex flex-col gap-2">
      <Seg label={label} options={["Không", "Có"] as const} value={answer === "yes" ? "Có" : answer === "no" ? "Không" : null} onChange={(v) => onAnswer(v === "Có")} disabled={disabled} />
      {answer === "yes" ? (
        <Input label={copy({ en: "Detail", vi: "Chi tiết" })} value={detail} placeholder={placeholder} onChange={(e) => onDetail(e.target.value)} disabled={disabled} />
      ) : null}
    </div>
  );

  const sectionNav = [
    { id: "fc-s1", label: copy({ en: "Personal", vi: "Cá nhân" }) },
    { id: "fc-s2", label: copy({ en: "Family", vi: "Gia đình" }) },
    { id: "fc-s3", label: copy({ en: "Education", vi: "Học vấn" }) },
    { id: "fc-s4", label: copy({ en: "Experience", vi: "Kinh nghiệm" }) },
    { id: "fc-s5", label: copy({ en: "Wishes", vi: "Nguyện vọng" }) },
    { id: "fc-s6", label: copy({ en: "Confirmation", vi: "Xác nhận" }) }
  ];

  const exportButton = (
    <Button onClick={() => setExportName(defaultExportName)} disabled={exportForm.isPending || saving || (dirty && !canEdit)}>
      {exportForm.isPending
        ? copy({ en: "Exporting…", vi: "Đang xuất…" })
        : dirty
          ? copy({ en: "Save & export FORM CHUẨN", vi: "Lưu & xuất FORM CHUẨN" })
          : copy({ en: "Export FORM CHUẨN (.docx)", vi: "Xuất FORM CHUẨN (.docx)" })}
    </Button>
  );

  return (
    <div className="space-y-5">
      {exportName !== null ? (
        <ExportNameDialog
          value={exportName}
          fallback={defaultExportName}
          willSave={dirty}
          onChange={setExportName}
          onCancel={() => setExportName(null)}
          onConfirm={(filename) => {
            setExportName(null);
            void saveAndExport(filename);
          }}
        />
      ) : null}
      {/* Header: what is still missing, export state, the primary action. */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-900">{copy({ en: "Standard form", vi: "Hồ sơ lao động — FORM CHUẨN" })}</span>
            {awaitingSignature ? <Badge tone="warning">Đã xuất form · chờ ký</Badge> : null}
            {readiness.data?.signedFormDocumentId ? <Badge tone="success">{copy({ en: "Signed form on file", vi: "Đã có form đã ký" })}</Badge> : null}
          </div>
          <div className="text-sm text-slate-600">
            {readiness.isLoading
              ? copy({ en: "Checking required fields…", vi: "Đang kiểm tra trường bắt buộc…" })
              : missing.length === 0
                ? copy({ en: "All required fields are verified.", vi: "Đã đủ các trường bắt buộc (đã xác minh)." })
                : `${copy({ en: "Required, not verified yet:", vi: "Bắt buộc còn thiếu:" })} ${missing.map((m) => m.labelVi).join(", ")}`}
          </div>
          {exportedAt ? (
            <div className="text-xs text-slate-500">
              {copy({ en: "Last exported", vi: "Xuất lần cuối" })}: {new Date(exportedAt).toLocaleString("vi-VN")}
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {canEdit ? (
            <Button variant="secondary" onClick={() => void save()} disabled={!dirty || saving}>
              {saving ? copy({ en: "Saving…", vi: "Đang lưu…" }) : copy({ en: "Save", vi: "Lưu" })}
            </Button>
          ) : null}
          {canViewPii ? exportButton : null}
        </div>
      </div>

      {saveError ? (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {saveError}
        </div>
      ) : null}

      <nav aria-label={copy({ en: "Form sections", vi: "Các mục của form" })} className="flex flex-wrap gap-2">
        {sectionNav.map((s, i) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700">
            {i + 1} · {s.label}
          </a>
        ))}
      </nav>

      <p className="text-xs text-slate-500">
        {copy({
          en: "Only verified values print. An unverified AI value appears under its field — press Use to adopt it, then Save.",
          vi: "Bản xuất chỉ in giá trị đã xác minh. Giá trị AI chưa xác minh hiện dưới ô — bấm Dùng để chọn, rồi Lưu."
        })}
      </p>

      <Section id="fc-s1" num={1} title={copy({ en: "Personal information", vi: "Thông tin cá nhân" })}>
        <div className={ROW}>
          <div>
            <Input label={`${copy({ en: "Full name", vi: "Họ tên" })} *`} value={draft.fullName} onChange={(e) => set("fullName", e.target.value)} disabled={disabled} />
            <Unverified value={suggestions.fullName} current={draft.fullName} onUse={() => set("fullName", suggestions.fullName)} disabled={disabled} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-4">
            <div>
              <Input label={`${copy({ en: "Birth year", vi: "Năm sinh" })} *`} inputMode="numeric" value={draft.birthYear} onChange={(e) => set("birthYear", e.target.value)} disabled={disabled} />
              <Unverified value={suggestions.birthYear} current={draft.birthYear} onUse={() => set("birthYear", suggestions.birthYear)} disabled={disabled} />
            </div>
            <Input label={copy({ en: "Age", vi: "Tuổi" })} value={age === null ? "" : String(age)} disabled readOnly />
          </div>
        </div>
        <div className="max-w-xs">
          <Input
            label={copy({ en: "Date of birth", vi: "Ngày sinh" })}
            inputMode="numeric"
            placeholder="15/05/1998"
            hint={birthProblem(draft) ? copy(birthProblem(draft)!) : copy({ en: "Day/month/year. Leave it empty if only the year is known.", vi: "Ngày/tháng/năm. Hãy để trống nếu chỉ biết năm sinh." })}
            value={draft.dateOfBirth}
            onChange={(e) => setBirthDate(e.target.value)}
            disabled={disabled}
          />
          <Unverified value={suggestions.dateOfBirth} current={draft.dateOfBirth} onUse={() => setBirthDate(suggestions.dateOfBirth)} disabled={disabled} />
        </div>
        <div className={ROW_SHORT}>
          <div>
            <Seg label={copy({ en: "Gender", vi: "Giới tính" })} required options={[{ value: "female", label: "Nữ" }, { value: "male", label: "Nam" }]} value={(draft.gender || null) as "male" | "female" | null} onChange={(v) => set("gender", v)} disabled={disabled} />
            <Unverified value={suggestions.gender === "male" ? "Nam" : suggestions.gender === "female" ? "Nữ" : ""} current={draft.gender === "male" ? "Nam" : draft.gender === "female" ? "Nữ" : ""} onUse={() => set("gender", suggestions.gender)} disabled={disabled} />
          </div>
          <div>
            <Input label={`${copy({ en: "Height (cm)", vi: "Chiều cao (cm)" })} *`} inputMode="decimal" hint={unusual("height")} value={draft.height} onChange={(e) => set("height", e.target.value)} disabled={disabled} />
            <Unverified value={suggestions.height} current={draft.height} onUse={() => set("height", suggestions.height)} disabled={disabled} />
          </div>
          <div>
            <Input label={`${copy({ en: "Weight (kg)", vi: "Cân nặng (kg)" })} *`} inputMode="decimal" hint={unusual("weight")} value={draft.weight} onChange={(e) => set("weight", e.target.value)} disabled={disabled} />
            <Unverified value={suggestions.weight} current={draft.weight} onUse={() => set("weight", suggestions.weight)} disabled={disabled} />
          </div>
        </div>
        <div className={ROW_SHORT}>
          <Seg label={copy({ en: "Drinks alcohol", vi: "Uống rượu" })} options={["Không", "Có"] as const} value={soft.alcohol === true ? "Có" : soft.alcohol === false ? "Không" : null} onChange={(v) => setSoft({ alcohol: v === "Có" })} disabled={disabled} />
          <Seg label={copy({ en: "Smokes", vi: "Hút thuốc" })} options={["Không", "Có"] as const} value={soft.smoking === true ? "Có" : soft.smoking === false ? "Không" : null} onChange={(v) => setSoft({ smoking: v === "Có" })} disabled={disabled} />
          <Seg label={copy({ en: "Handedness", vi: "Thuận tay" })} options={HAND_OPTIONS} value={readHand(soft.handedness)} onChange={(v) => setSoft({ handedness: v })} disabled={disabled} />
        </div>
        <div className={ROW}>
          <div>
            <Input label={copy({ en: "Address", vi: "Địa chỉ" })} value={draft.address} onChange={(e) => set("address", e.target.value)} disabled={disabled} />
            <Unverified value={suggestions.address} current={draft.address} onUse={() => set("address", suggestions.address)} disabled={disabled} />
          </div>
          <Input label={copy({ en: "Region", vi: "Khu vực" })} value={draft.region} onChange={(e) => set("region", e.target.value)} disabled={disabled} />
        </div>
        <div className="max-w-sm">
          {canViewPii ? (
            <>
              <Input label={`${copy({ en: "Phone", vi: "Số điện thoại" })} *`} inputMode="tel" value={draft.phone} onChange={(e) => set("phone", e.target.value)} disabled={disabled} />
              <Unverified value={suggestions.phone} current={draft.phone} onUse={() => set("phone", suggestions.phone)} disabled={disabled} />
            </>
          ) : (
            <Input label={copy({ en: "Phone", vi: "Số điện thoại" })} value={lead.phone ?? ""} disabled readOnly />
          )}
        </div>

        <div className="h-px bg-slate-100" />

        <div className={ROW_WIDE}>
          <div className="flex flex-col gap-2">
            <Seg label={copy({ en: "Marital status", vi: "Tình trạng hôn nhân" })} options={MARITAL_OPTIONS} value={marital} onChange={(v) => setSoft({ maritalStatus: v })} disabled={disabled} />
            {marital === "Kết hôn" ? (
              <Input type="date" label={copy({ en: "Marriage registered on", vi: "Ngày đăng ký kết hôn" })} value={text(soft.marriageRegisteredAt)} onChange={(e) => setSoft({ marriageRegisteredAt: e.target.value })} disabled={disabled} className="max-w-[220px]" />
            ) : null}
          </div>
          {yesNoDetail(
            copy({ en: "Tattoo", vi: "Hình xăm" }),
            tattoo.answer,
            (yes) => {
              setTattooAnswer(yes ? "yes" : "no");
              setSoft({ tattooNote: yes ? tattoo.detail || "Có" : "Không" });
              // Drop the risk grade with the answer, the way Thị lực drops
              // visionNote — otherwise it stays in the draft behind a hidden
              // control. save() also derives this, so a grade stored before
              // the answer was corrected gets cleared too.
              if (!yes) set("tattooStatus", "");
            },
            tattoo.detail,
            (v) => setSoft({ tattooNote: v.trim() ? v : "Có" }),
            copy({ en: "Where, how big", vi: "Vị trí, kích thước" })
          )}
          {/* The scoring enum, distinct from the printed yes/no above: an
              operator can answer "Có" and still need to say how visible it
              is, which is what matching reads. */}
          {tattoo.answer === "yes" ? (
            <Seg
              label={copy({ en: "Tattoo risk (for matching)", vi: "Mức độ hình xăm (để ghép đơn)" })}
              options={TATTOO_STATUS_OPTIONS}
              value={draft.tattooStatus || null}
              onChange={(v) => set("tattooStatus", v)}
              disabled={disabled}
            />
          ) : null}
          <div className="flex flex-col gap-2">
            <Seg label={copy({ en: "Vision", vi: "Thị lực" })} options={VISION_OPTIONS} value={vision} onChange={(v) => setSoft({ vision: v, ...(v === "Bình thường" ? { visionNote: null } : {}) })} disabled={disabled} />
            {vision && vision !== "Bình thường" ? (
              <Input label={copy({ en: "Detail", vi: "Chi tiết" })} value={text(soft.visionNote) || visionLegacyDetail(soft.vision)} placeholder={copy({ en: "Strength, which eye", vi: "Độ, mắt nào" })} onChange={(e) => setSoft({ visionNote: e.target.value })} disabled={disabled} />
            ) : null}
          </div>
          {yesNoDetail(
            copy({ en: "Surgery", vi: "Phẫu thuật" }),
            surgery.answer,
            (yes) => setSoft({ surgery: yes ? "Có" : "Không", ...(yes ? { surgeryNote: text(soft.surgeryNote) || surgery.detail } : { surgeryNote: null }) }),
            text(soft.surgeryNote) || surgery.detail,
            (v) => setSoft({ surgeryNote: v }),
            copy({ en: "Type, year", vi: "Loại, năm" })
          )}
          {yesNoDetail(
            copy({ en: "Law violation", vi: "Vi phạm pháp luật" }),
            soft.legalViolation === true ? "yes" : soft.legalViolation === false ? "no" : null,
            (yes) => setSoft({ legalViolation: yes, ...(yes ? {} : { legalViolationNote: null }) }),
            text(soft.legalViolationNote),
            (v) => setSoft({ legalViolationNote: v }),
            copy({ en: "What, when", vi: "Nội dung, năm" })
          )}
          {yesNoDetail(
            copy({ en: "Birth defect", vi: "Dị tật" }),
            defect.answer,
            (yes) => setSoft({ birthDefect: yes ? "Có" : "Không", ...(yes ? { birthDefectNote: text(soft.birthDefectNote) || defect.detail } : { birthDefectNote: null }) }),
            text(soft.birthDefectNote) || defect.detail,
            (v) => setSoft({ birthDefectNote: v }),
            copy({ en: "Describe", vi: "Mô tả" })
          )}
        </div>
      </Section>

      <Section id="fc-s2" num={2} title={copy({ en: "Family", vi: "Thông tin gia đình" })} hint={copy({ en: "One row per person, as on paper.", vi: "Mỗi người một dòng, đúng như bản giấy." })}>
        {(() => {
          const softText = (key: string, label: string, extra: { numeric?: boolean; year?: boolean; placeholder?: string } = {}) => (
            <Input
              label={label}
              inputMode={extra.numeric || extra.year ? "numeric" : undefined}
              placeholder={extra.placeholder}
              value={text(soft[key])}
              disabled={disabled}
              onChange={(e) => {
                const raw = e.target.value;
                // Years stay text while typed; save() turns them into numbers.
                if (!extra.numeric) return setSoft({ [key]: raw });
                const n = parseWholeNumber(raw);
                if (n !== undefined) setSoft({ [key]: n });
              }}
            />
          );
          const legacyAge = (key: string) =>
            text(soft[key]) ? (
              <span className="text-xs text-slate-500">
                {copy({ en: `Age on record: ${text(soft[key])} — prints if no year is given`, vi: `Đã lưu tuổi: ${text(soft[key])} — in ra nếu chưa có năm sinh` })}
              </span>
            ) : null;
          return (
            <>
              {([
                ["Bố", "father"],
                ["Mẹ", "mother"],
                ["Vợ / chồng", "spouse"]
              ] as const).map(([who, k]) => (
                <div key={k} className="rounded-xl border border-slate-100 p-3">
                  <div className="mb-2 text-sm font-bold text-slate-800">{who}</div>
                  <div className={ROW_NARROW}>
                    {softText(`${k}Name`, "Họ tên")}
                    <div className="flex min-w-0 flex-col gap-1">
                      {softText(`${k}BirthYear`, "Năm sinh", { year: true, placeholder: "1968" })}
                      {text(soft[`${k}BirthYear`]) ? null : legacyAge(`${k}Age`)}
                    </div>
                    {softText(`${k}Occupation`, "Nghề nghiệp")}
                  </div>
                </div>
              ))}
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                <Seg
                  label={copy({ en: "Relative in Taiwan", vi: "Người thân ở Đài Loan" })}
                  options={["Không", "Có"] as const}
                  value={soft.relativeInTaiwan === true ? "Có" : soft.relativeInTaiwan === false ? "Không" : null}
                  onChange={(v) =>
                    setSoft(v === "Có" ? { relativeInTaiwan: true } : { relativeInTaiwan: false, relativeInTaiwanRelation: null, relativeInTaiwanWorkplace: null })
                  }
                  disabled={disabled}
                />
                {soft.relativeInTaiwan === true ? (
                  <div className={ROW}>
                    {softText("relativeInTaiwanRelation", "Quan hệ")}
                    {softText("relativeInTaiwanWorkplace", "Nơi làm việc")}
                  </div>
                ) : null}
              </div>
              <div className={`${ROW_SHORT} rounded-xl border border-slate-100 p-3`}>
                {softText("childrenCount", "Số con", { numeric: true })}
                {softText("sonsAges", "Con trai — tuổi", { placeholder: "5, 8" })}
                {softText("daughtersAges", "Con gái — tuổi", { placeholder: "3" })}
                {text(soft.childrenAges) && !text(soft.sonsAges) && !text(soft.daughtersAges) ? (
                  <span className="col-span-full text-xs text-slate-500">
                    {copy({ en: `Children's ages on record: ${text(soft.childrenAges)}`, vi: `Đã lưu tuổi các con: ${text(soft.childrenAges)}` })}
                  </span>
                ) : null}
              </div>
              <div className={`${ROW_TINY} rounded-xl border border-slate-100 p-3`}>
                {softText("olderBrothers", "Anh trai", { numeric: true })}
                {softText("olderSisters", "Chị gái", { numeric: true })}
                {softText("youngerBrothers", "Em trai", { numeric: true })}
                {softText("youngerSisters", "Em gái", { numeric: true })}
                {softText("birthOrder", "Đứng thứ")}
              </div>
            </>
          );
        })()}
      </Section>

      <Section id="fc-s3" num={3} title={copy({ en: "Education & papers", vi: "Học vấn & giấy tờ" })}>
        <Seg label={copy({ en: "Highest education", vi: "Trình độ văn hóa cao nhất" })} options={EDUCATION_OPTIONS} value={readEducation(soft.education)} onChange={(v) => setSoft({ education: v })} disabled={disabled} />
        <div className={ROW}>
          <Input label={copy({ en: "Field of study", vi: "Chuyên ngành" })} value={text(soft.educationMajor)} onChange={(e) => setSoft({ educationMajor: e.target.value })} disabled={disabled} />
          <Input label={copy({ en: "Study period", vi: "Thời gian" })} placeholder="2015 – 2018" value={text(soft.educationPeriod)} onChange={(e) => setSoft({ educationPeriod: e.target.value })} disabled={disabled} />
        </div>
        <Seg label={copy({ en: "Chinese", vi: "Tiếng Trung" })} options={CHINESE_OPTIONS} value={readChinese(soft.languages)} onChange={(v) => setSoft({ languages: writeChinese(soft.languages, v) })} disabled={disabled} />
        <Seg label={copy({ en: "English", vi: "Tiếng Anh" })} options={ENGLISH_OPTIONS} value={readEnglish(soft.languages)} onChange={(v) => setSoft({ languages: writeEnglish(soft.languages, v) })} disabled={disabled} />
        <div className={ROW}>
          <Seg label={copy({ en: "Vaccination", vi: "Tiêm chủng" })} options={VACCINATION_OPTIONS} value={(text(soft.vaccinationStatus) || null) as "have" | "in_progress" | "none" | null} onChange={(v) => setSoft({ vaccinationStatus: v })} disabled={disabled} />
          <Input type="date" label={copy({ en: "Vaccinated on", vi: "Thời gian tiêm" })} value={text(soft.vaccinationDate)} onChange={(e) => setSoft({ vaccinationDate: e.target.value })} disabled={disabled} />
        </div>
        <div className="h-px bg-slate-100" />

        {/* Verification answers, NOT document status. The printed
            Hộ chiếu / Tư pháp / Sức khỏe boxes are driven by uploaded
            Document rows and their status/expiry
            (form-standard-export.service.ts:115-117), and never read these
            fields. They live here because they are part of the profile the
            operator verifies — they were previously editable only on
            "Thông tin cơ bản". Keep the two ideas apart in the labels. */}
        <p className="text-[13px] font-semibold text-slate-400">
          {copy({ en: "Verification answers", vi: "Thông tin xác minh" })}
        </p>
        <div className={ROW}>
          <Seg
            label={copy({ en: "Owns a passport", vi: "Đã có hộ chiếu" })}
            options={YES_NO_OPTIONS}
            value={draft.hasPassport || null}
            onChange={(v) => set("hasPassport", v)}
            disabled={disabled}
          />
          <Seg
            label={copy({ en: "Mandatory health fit", vi: "Sức khỏe đạt yêu cầu" })}
            options={HEALTH_FIT_OPTIONS}
            value={draft.healthMeetsCriteria || null}
            onChange={(v) => set("healthMeetsCriteria", v)}
            disabled={disabled}
          />
        </div>
        <Seg
          label={copy({ en: "Risk history", vi: "Lịch sử rủi ro" })}
          options={RISK_HISTORY_OPTIONS}
          value={draft.hasRiskHistory || null}
          onChange={(v) => set("hasRiskHistory", v)}
          disabled={disabled}
        />
        {/* Scoring counters. They print nowhere, but this was their only
            editor in the whole app before "Thông tin cơ bản" was removed. */}
        <div className={ROW_NARROW}>
          <Input label={copy({ en: "Late cancellations", vi: "Số lần hủy muộn" })} inputMode="numeric" value={draft.lateCancellationCount} onChange={(e) => set("lateCancellationCount", e.target.value)} disabled={disabled} />
          <Input label={copy({ en: "No-shows", vi: "Số lần vắng mặt" })} inputMode="numeric" value={draft.noShowCount} onChange={(e) => set("noShowCount", e.target.value)} disabled={disabled} />
          <Input label={copy({ en: "Unreasonable cancellations", vi: "Số lần hủy vô lý" })} inputMode="numeric" value={draft.unreasonableCancellationCount} onChange={(e) => set("unreasonableCancellationCount", e.target.value)} disabled={disabled} />
          <Input label={copy({ en: "Inconsistent info", vi: "Thông tin không nhất quán" })} inputMode="numeric" value={draft.inconsistentInfoCount} onChange={(e) => set("inconsistentInfoCount", e.target.value)} disabled={disabled} />
        </div>

        <p className="text-xs text-slate-500">
          {copy({
            en: "The printed Passport / Criminal record / Health check boxes follow the uploaded documents in the Form & documents section, not the answers above.",
            vi: "Các ô Hộ chiếu / Tư pháp / Sức khỏe trên bản in theo tài liệu đã tải lên ở mục Hồ sơ & Form, không theo các câu trả lời ở trên."
          })}
        </p>
      </Section>

      <Section id="fc-s4" num={4} title={copy({ en: "Work experience", vi: "Kinh nghiệm làm việc / chuyên môn" })} hint={copy({ en: "One row per job — the export prints three more blank rows.", vi: "Mỗi công việc một dòng — bản xuất in thêm 3 dòng trống." })}>
        <div className={ROW}>
          <div>
            <Input label={`${copy({ en: "Experience field", vi: "Lĩnh vực kinh nghiệm" })} *`} value={draft.experienceField} onChange={(e) => set("experienceField", e.target.value)} disabled={disabled} />
            <Unverified value={suggestions.experienceField} current={draft.experienceField} onUse={() => set("experienceField", suggestions.experienceField)} disabled={disabled} />
          </div>
          <Input label={copy({ en: "Experience years", vi: "Số năm kinh nghiệm" })} inputMode="numeric" value={draft.experienceYears} onChange={(e) => set("experienceYears", e.target.value)} disabled={disabled} />
        </div>
        <ol className="space-y-3">
          {shownRows.map((row, i) => (
            <li key={i} className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-slate-500">
                  {copy({ en: `Job ${i + 1}`, vi: `Công việc ${i + 1}` })}
                </span>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => setWorkRows(shownRows.filter((_, j) => j !== i))}
                    className="min-h-[40px] rounded-lg px-3 text-sm font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                  >
                    {copy({ en: "Remove", vi: "Xóa dòng" })}
                  </button>
                ) : null}
              </div>
              <div className={ROW_NARROW}>
                {(
                  [
                    ["occupation", "Nghề nghiệp"],
                    ["location", "Địa điểm / Quốc gia"],
                    ["company", "Công ty"],
                    ["description", "Mô tả công việc"],
                    ["period", "Thời gian"]
                  ] as const
                ).map(([col, label]) => (
                  <Input
                    key={col}
                    label={label}
                    value={row[col]}
                    disabled={disabled}
                    onChange={(e) => setWorkRows(shownRows.map((r, j) => (j === i ? { ...r, [col]: e.target.value } : r)))}
                  />
                ))}
              </div>
            </li>
          ))}
        </ol>
        {excelRow && !workRows.length ? (
          <Unverified value={Object.values(excelRow).filter(Boolean).join(" · ")} current="" onUse={() => setWorkRows([excelRow])} disabled={disabled} />
        ) : null}
        {canEdit ? (
          <Button variant="secondary" size="sm" onClick={() => setWorkRows([...shownRows, { ...EMPTY_WORK_ROW }])}>
            {copy({ en: "+ Add a job", vi: "+ Thêm dòng kinh nghiệm" })}
          </Button>
        ) : null}
      </Section>

      <Section id="fc-s5" num={5} title={copy({ en: "Wishes & previous contract", vi: "Nguyện vọng & tình trạng hợp đồng" })}>
        <div className={ROW}>
          <div>
            <Input label={copy({ en: "Desired industry", vi: "Ngành mong muốn" })} value={draft.desiredIndustry} onChange={(e) => set("desiredIndustry", e.target.value)} disabled={disabled} />
            <Unverified value={suggestions.desiredIndustry} current={draft.desiredIndustry} onUse={() => set("desiredIndustry", suggestions.desiredIndustry)} disabled={disabled} />
          </div>
          <div>
            <Input label={copy({ en: "Desired salary / overtime", vi: "Mong muốn lương / tăng ca" })} value={draft.desiredSalary} onChange={(e) => set("desiredSalary", e.target.value)} disabled={disabled} />
            <Unverified value={suggestions.desiredSalary} current={draft.desiredSalary} onUse={() => set("desiredSalary", suggestions.desiredSalary)} disabled={disabled} />
          </div>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span className="font-medium text-slate-600">{copy({ en: "Preferred regions", vi: "Khu vực ưu tiên" })}</span>
          <div role="group" aria-label={copy({ en: "Preferred regions", vi: "Khu vực ưu tiên" })} className="flex flex-wrap gap-1.5">
            {REGION_OPTIONS.map((r) => {
              const on = draft.preferredRegion.includes(r.value);
              return (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={on}
                  disabled={disabled}
                  onClick={() => set("preferredRegion", on ? draft.preferredRegion.filter((x) => x !== r.value) : [...draft.preferredRegion, r.value])}
                  className={`min-h-[40px] rounded-lg border px-3 py-2 font-semibold ${on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-700"} disabled:opacity-60`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className={ROW}>
          <Seg
            label={copy({ en: "Worked abroad before", vi: "Từng đi làm việc nước ngoài" })}
            options={YES_NO_OPTIONS}
            value={draft.hasWorkedAbroad || null}
            onChange={(v) => set("hasWorkedAbroad", v)}
            disabled={disabled}
          />
          <Input
            label={copy({ en: "Ready to depart (months)", vi: "Sẵn sàng xuất cảnh (tháng)" })}
            inputMode="numeric"
            value={draft.readyToDepartInMonths}
            onChange={(e) => set("readyToDepartInMonths", e.target.value)}
            disabled={disabled}
            className="max-w-[220px]"
          />
        </div>
        <Seg label={copy({ en: "Been to Taiwan before", vi: "Đã từng đi Đài Loan" })} options={["Chưa", "Đã từng"] as const} value={beenToTaiwan} onChange={(v) => setSoft({ hasBeenToTaiwan: v === "Đã từng", ...(v === "Chưa" ? { contractCompletion: null, contractIncompleteReason: null } : {}) })} disabled={disabled} />
        {beenToTaiwan === "Đã từng" ? (
          <div className="space-y-3 border-l-4 border-indigo-100 pl-4">
            <Seg label={copy({ en: "Previous contract", vi: "Tình trạng hợp đồng" })} options={CONTRACT_OPTIONS} value={(text(soft.contractCompletion) || null) as "completed" | "not_completed" | null} onChange={(v) => setSoft({ contractCompletion: v, ...(v === "completed" ? { contractIncompleteReason: null } : {}) })} disabled={disabled} />
            {soft.contractCompletion === "not_completed" ? (
              <Input label={copy({ en: "Why the contract was not completed", vi: "Lý do không hết hợp đồng" })} value={text(soft.contractIncompleteReason)} onChange={(e) => setSoft({ contractIncompleteReason: e.target.value })} disabled={disabled} />
            ) : null}
          </div>
        ) : null}
      </Section>

      <Section id="fc-s6" num={6} title={copy({ en: "Confirmation", vi: "Xác nhận thông tin" })}>
        <div className={ROW}>
          <Input label={copy({ en: "Contact channel", vi: "Phương thức liên hệ đăng ký" })} value={contactChannelLabel((lead as Lead & { leadSource?: string }).leadSource ?? lead.source)} disabled readOnly />
          <Input label={copy({ en: "Referrer", vi: "Người giới thiệu" })} value={text(soft.referrer)} placeholder={copy({ en: "Name / CTV code", vi: "Họ tên / mã CTV" })} onChange={(e) => setSoft({ referrer: e.target.value })} disabled={disabled} />
        </div>
        {/* Channel handle and the operator's own note. Neither prints; they
            sit here because this step is already the "about the record
            rather than the worker" step. */}
        <div className={ROW}>
          <Input label={copy({ en: "Display name (channel)", vi: "Tên hiển thị (kênh)" })} value={draft.displayName} onChange={(e) => set("displayName", e.target.value)} disabled={disabled} />
          <Input label={copy({ en: "Verification note", vi: "Ghi chú xác minh" })} value={draft.note} onChange={(e) => set("note", e.target.value)} disabled={disabled} />
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          {copy({
            en: "The commitment and the signature / fingerprint boxes are not filled on screen. They print blank for the worker to sign by hand; upload the signed copy to the lead afterwards.",
            vi: "Phần lời cam kết và ô ký tên, điểm chỉ không nhập trên màn hình. Bản xuất để người lao động ký tay; sau đó tải bản đã ký lên hồ sơ."
          })}
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 max-lg:bottom-[calc(58px+env(safe-area-inset-bottom))] flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur">
        <span className="min-w-0 flex-1 basis-64 text-sm text-slate-600">
          {awaitingSignature
            ? copy({
                en: "Exported. When the worker has signed, upload the signed form and move the lead on — nothing waits on it.",
                vi: "Đã xuất form. Sau khi người lao động ký, tải bản đã ký lên và tự chuyển trạng thái hồ sơ — hệ thống không chặn bước tiếp theo."
              })
            : missing.length > 0
              ? copy({
                  en: `${missing.length} required field(s) not verified — they print blank.`,
                  vi: `Còn ${missing.length} trường bắt buộc chưa xác minh — bản xuất sẽ để trống những ô này.`
                })
              : dirty
                ? copy({ en: "You have unsaved changes.", vi: "Có thay đổi chưa lưu." })
                : copy({ en: "Ready to export.", vi: "Sẵn sàng xuất form." })}
        </span>
        <div className="flex flex-wrap gap-2">
          {canEdit ? (
            <Button variant="secondary" onClick={() => void save()} disabled={!dirty || saving}>
              {copy({ en: "Save", vi: "Lưu" })}
            </Button>
          ) : null}
          {canViewPii ? exportButton : null}
        </div>
      </div>
    </div>
  );
}
