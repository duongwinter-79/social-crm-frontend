import type { CSSProperties, ReactNode } from "react";
import { useI18n } from "@/i18n";
import "./lead-visuals.css";

/** Stage colours: each step of the lead pipeline keeps one tone on every screen. */
const STAGE_TONES: Record<string, string> = {
  new: "slate",
  contacted: "blue",
  qualified: "green",
  matching: "violet",
  matched: "violet",
  interview_scheduled: "amber",
  interview_passed: "teal",
  contract_signed: "indigo",
  visa_processing: "indigo",
  departed: "green",
  interview_failed: "red",
  disqualified: "red"
};

export function stageTone(status: string) {
  return STAGE_TONES[status.toLowerCase()] ?? "slate";
}

export function StageTag(props: { status: string; children?: ReactNode }) {
  const { formatLeadStatus } = useI18n();
  return (
    <span className="stage-tag" data-crm-component="stage-tag" data-stage-tone={stageTone(props.status)}>
      {props.children ?? formatLeadStatus(props.status)}
    </span>
  );
}

const AVATAR_TONES = ["blue", "violet", "amber", "teal", "indigo"];

// The last two words: in a Vietnamese name they hold the given name.
function initialsOf(name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  return words.slice(-2).map((word) => word.charAt(0).toUpperCase()).join("") || "?";
}

export function InitialsAvatar(props: { name: string; size?: "md" | "lg" }) {
  const seed = [...props.name].reduce((sum, char) => sum + (char.codePointAt(0) ?? 0), 0);
  return (
    <span className={`initials-avatar ${props.size === "lg" ? "is-large" : ""}`} data-stage-tone={AVATAR_TONES[seed % AVATAR_TONES.length]} aria-hidden="true">
      {initialsOf(props.name)}
    </span>
  );
}

function scoreTone(score: number | null) {
  if (score === null) return "slate";
  if (score >= 80) return "red";
  if (score >= 60) return "amber";
  return "blue";
}

export function ScoreRing(props: { score?: number | null; label?: ReactNode; caption?: ReactNode; size?: "md" | "lg" }) {
  const { copy } = useI18n();
  const score = props.score ?? null;
  const percent = Math.max(0, Math.min(100, score ?? 0));
  return (
    <span className={`score-ring ${props.size === "lg" ? "is-large" : ""}`} data-stage-tone={scoreTone(score)}>
      <span
        className="score-ring-dial"
        style={{ "--score": `${percent}%` } as CSSProperties}
        role="img"
        aria-label={score === null ? copy({ en: "No score yet", vi: "Chưa có điểm" }) : copy({ en: `Score ${score} out of 100`, vi: `Điểm ${score} trên 100` })}
      >
        {score ?? "–"}
      </span>
      {props.label || props.caption ? (
        <span className="score-ring-copy">
          {props.label ? <b>{props.label}</b> : null}
          {props.caption ? <small>{props.caption}</small> : null}
        </span>
      ) : null}
    </span>
  );
}
