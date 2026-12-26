import { useState } from "react";
import { Link } from "react-router-dom";
import { Panel, SectionHeader, Select } from "@social-crm/ui";
import { useDashboardIntakeQuery, usePermissions } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { useLiveInbox } from "../conversations/live-inbox";
import { UiText } from "@/ui-text/ui-text";
import { formatDay } from "../milestones/milestones";
import { startingPoints } from "./starting-points";

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
);

/** People received in the last 7 or 30 days. Every number opens the list it counts. */
export function DashboardIntakeSection() {
  const { copy, formatChannel } = useI18n();
  const [days, setDays] = useState(7);
  const { data, isError } = useDashboardIntakeQuery(days);
  const { unread } = useLiveInbox();
  const list = (more = "") => `/leads?hideUnnamed=0&from=${data?.from ?? ""}${more}`;
  const cards = [
    { label: copy({ en: "People received", vi: "Ứng viên tiếp nhận" }), value: data?.received, to: list(), tone: "accent" },
    { label: copy({ en: "Hot candidates", vi: "Ứng viên nóng" }), value: data?.hot, to: list("&level=HOT"), tone: "danger" },
    { label: copy({ en: "Waiting for an interview", vi: "Chờ phỏng vấn" }), value: data?.awaitingInterview, to: list("&condition=awaiting_interview"), tone: "warning" },
    { label: copy({ en: "Unread chats", vi: "Hội thoại chưa đọc" }), value: unread, to: "/conversations?unread=1", tone: "violet", caption: copy({ en: "At this moment", vi: "Tính đến lúc này" }) }
  ];
  const mostPerDay = Math.max(1, ...(data?.perDay ?? []).map((day) => day.count));
  const mostPerSource = Math.max(1, ...(data?.bySource ?? []).map((source) => source.count));

  return (
    <>
      <SectionHeader
        title={<UiText id="dashboard.work-queue.title" />}
        action={
          <Select aria-label={copy({ en: "Period", vi: "Khoảng thời gian" })} value={days} onChange={(event) => setDays(Number(event.target.value))}>
            {[7, 30].map((n) => <option key={n} value={n}>{copy({ en: `Last ${n} days`, vi: `${n} ngày qua` })}</option>)}
          </Select>
        }
      />
      {isError ? <p role="alert" className="text-sm text-rose-700">{copy({ en: "The numbers could not be loaded.", vi: "Chưa tải được số liệu. Bạn hãy thử tải lại trang." })}</p> : null}
      <div className="dashboard-metric-grid">
        {cards.map((card) => (
          <Link key={card.label} to={card.to} className={`dashboard-attention-card tone-${card.tone}`}>
            <span className="dashboard-attention-label">{card.label}</span>
            <span className="dashboard-attention-value"><strong>{card.value ?? "–"}</strong><Arrow /></span>
            <span className="dashboard-attention-caption">{card.caption ?? copy({ en: `Received in the last ${days} days`, vi: `Trong số hồ sơ tiếp nhận ${days} ngày qua` })}</span>
          </Link>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel className="dashboard-module" title={copy({ en: "Received per day", vi: "Tiếp nhận theo ngày" })}>
          <div className="dashboard-days">
            {(data?.perDay ?? []).map(({ day, count }, i, all) => {
              // Thirty dates do not fit side by side: every fifth one, counted back from today.
              const labelled = all.length <= 7 || (all.length - 1 - i) % 5 === 0;
              return (
                <Link key={day} to={`/leads?hideUnnamed=0&from=${day}&to=${day}`} className="dashboard-day" aria-label={copy({ en: `${formatDay(day)}: ${count} people`, vi: `${formatDay(day)}: ${count} hồ sơ` })}>
                  <span className="dashboard-day-tip">{formatDay(day)} · <b>{count}</b></span>
                  <span className="dashboard-day-plot">
                    {all.length <= 7 && count ? <small>{count}</small> : null}
                    <i style={{ height: `${(count / mostPerDay) * 78}%` }} />
                  </span>
                  <span className="dashboard-day-label">{labelled ? formatDay(day).slice(0, 5) : ""}</span>
                </Link>
              );
            })}
          </div>
        </Panel>
        <Panel className="dashboard-module" title={copy({ en: "Where people came from", vi: "Nguồn tiếp nhận" })}>
          {(data?.bySource ?? []).map(({ source, count }) => (
            <Link key={source} to={list(`&source=${source}`)} className="dashboard-source">
              <span className="dashboard-status-item" data-stage-tone="blue">
                <span>{source === "zalo" ? "Zalo OA" : formatChannel(source)}</span>
                <strong>{count}</strong>
                <i aria-hidden="true"><b style={{ width: `${(count / mostPerSource) * 100}%` }} /></i>
              </span>
            </Link>
          ))}
        </Panel>
      </div>
    </>
  );
}

/** The screens a role usually opens first. */
export function StartingPoints() {
  const { copy } = useI18n();
  const { user } = usePermissions();
  return (
    <Panel className="dashboard-module" title={<UiText id="dashboard.start.title" />}>
      {startingPoints(user?.roles?.[0]).map((point) => (
        <Link key={point.to} to={point.to} className="dashboard-role-item hover:bg-slate-50">
          <span>
            <span className="dashboard-role-label block">{copy(point.title)}</span>
            <span className="dashboard-role-caption block">{copy(point.why)}</span>
          </span>
          <span className="h-4 w-4 shrink-0 text-slate-400"><Arrow /></span>
        </Link>
      ))}
    </Panel>
  );
}
