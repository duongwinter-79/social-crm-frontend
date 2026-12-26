import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Badge, EmptyState, Panel, SectionHeader } from "@social-crm/ui";
import { useDashboardStatsQuery, usePipelineQuery } from "@social-crm/api";
import type { PipelineRow } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { StageTag, stageTone } from "@/components/lead-visuals";
import { UiText } from "@/ui-text/ui-text";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import "./dashboard-page.css";

const ACTIVE_APPLICATION_STATUSES = ["matching", "referred", "interview_scheduled", "interview_passed", "signing"];

function count(bucket: Record<string, number> | undefined, key: string) {
  return bucket?.[key] ?? bucket?.[key.toUpperCase()] ?? 0;
}

function normalizeStatus(value: string | null | undefined) {
  return String(value ?? "").toLowerCase();
}

function sum(bucket: Record<string, number> | undefined, keys: string[]) {
  return keys.reduce((total, key) => total + count(bucket, key), 0);
}

function workflowValue(stats: Record<string, number> | undefined, key: string) {
  return Number(stats?.[key] ?? 0);
}

function toneForApplicationStatus(status: string) {
  const value = normalizeStatus(status);
  if (["interview_failed", "rejected", "withdrawn"].includes(value)) return "danger" as const;
  if (["interview_passed", "signing", "ready_to_depart"].includes(value)) return "success" as const;
  if (["referred", "interview_scheduled"].includes(value)) return "warning" as const;
  return "accent" as const;
}

function toneForDocumentStatus(status: string) {
  const value = normalizeStatus(status);
  if (["rejected", "expired"].includes(value)) return "red";
  if (value === "verified") return "green";
  if (value === "submitted") return "amber";
  return "slate";
}

function maxCount(bucket: Record<string, number>) {
  return Math.max(1, ...Object.values(bucket));
}

function rowHasDocumentWork(row: PipelineRow) {
  return row.documents.missingRequired.length > 0 || row.documents.expired.length > 0;
}

function rowHasFinanceWork(row: PipelineRow) {
  const action = row.nextAction.toLowerCase();
  return Boolean(
    action.includes("training") ||
    action.includes("finance") ||
    action.includes("visa") ||
    action.includes("departure") ||
    (row.trainingFinance && (!row.trainingFinance.visaDate || !row.trainingFinance.departureDate))
  );
}

function rowHasRecruitmentWork(row: PipelineRow) {
  const status = normalizeStatus(row.applicationStatus);
  return !row.candidateId || !row.applicationStatus || ["matching", "referred", "interview_scheduled", "interview_passed", "signing"].includes(status);
}

function linkForRow(row: PipelineRow) {
  // Every operational next-step now lives in the lead workbench.
  return `/leads/${row.leadId}`;
}

function translateNextAction(action: string, copy: (value: { en: string; vi: string }) => string) {
  const actions: Record<string, { en: string; vi: string }> = {
    "Promote lead to candidate": { en: "Promote lead to candidate", vi: "Tạo hồ sơ ứng viên" },
    "Create application": { en: "Create application", vi: "Tạo ứng tuyển" },
    "Complete required documents": { en: "Complete required documents", vi: "Hoàn tất hồ sơ bắt buộc" },
    "Create training-finance record": { en: "Create training-finance record", vi: "Tạo bản ghi đào tạo/tài chính" },
    "Advance visa readiness": { en: "Advance visa readiness", vi: "Cập nhật trạng thái sẵn sàng visa" },
    "Schedule departure": { en: "Schedule departure", vi: "Lên lịch xuất cảnh" },
    "Monitor departure completion": { en: "Monitor departure completion", vi: "Theo dõi xuất cảnh" },
    "Continue qualification": { en: "Continue qualification", vi: "Tiếp tục đánh giá" },
  };
  return actions[action] ? copy(actions[action]) : action;
}

function translateBlocker(
  blocker: string,
  copy: (value: { en: string; vi: string }) => string,
  formatDocumentType: (value: string) => string,
  formatApplicationStatus: (value: string) => string,
) {
  if (blocker === "Candidate record missing") {
    return copy({ en: "Candidate record missing", vi: "Chưa có hồ sơ ứng viên" });
  }
  if (blocker.startsWith("Missing docs: ")) {
    const docs = blocker.replace("Missing docs: ", "").split(", ").map(formatDocumentType).join(", ");
    return copy({ en: `Missing docs: ${docs}`, vi: `Thiếu hồ sơ: ${docs}` });
  }
  if (blocker.startsWith("Expired docs: ")) {
    const docs = blocker.replace("Expired docs: ", "").split(", ").map(formatDocumentType).join(", ");
    return copy({ en: `Expired docs: ${docs}`, vi: `Hồ sơ hết hạn: ${docs}` });
  }
  if (blocker.startsWith("Application outcome: ")) {
    const status = blocker.replace("Application outcome: ", "");
    return copy({ en: `Application outcome: ${formatApplicationStatus(status)}`, vi: `Kết quả ứng tuyển: ${formatApplicationStatus(status)}` });
  }
  return blocker;
}

export function DashboardPage() {
  const { copy, formatLeadStatus, formatApplicationStatus, formatDocumentStatus, formatDocumentType, formatPipelineStage, formatChannel } = useI18n();
  const stats = useDashboardStatsQuery();
  const pipeline = usePipelineQuery({ offset: 0, limit: 12 });

  const dashboardStats = stats.data;
  const pipelineRows = pipeline.data?.data ?? [];
  const leadStatus = dashboardStats?.leadsByStatus;
  const applicationStatus = dashboardStats?.applicationsByStatus;
  const documentStatus = dashboardStats?.documentsByStatus;
  const workflowSummary = dashboardStats?.workflowSummary;

  const intakeNeedsContact = sum(leadStatus, ["new", "contacted"]);
  const formReady = sum(leadStatus, ["qualified"]);
  const activeApplications = sum(applicationStatus, ACTIVE_APPLICATION_STATUSES);
  const readyToDepart = count(applicationStatus, "ready_to_depart");
  const rejectedDocuments = count(documentStatus, "rejected");
  const expiredDocuments = count(documentStatus, "expired");
  const missingCoreDocuments = workflowValue(workflowSummary, "leadsMissingCoreDocuments");
  const documentIssues = rejectedDocuments + expiredDocuments + missingCoreDocuments;
  const visaInFlight = workflowValue(workflowSummary, "visaInFlight");
  const departuresScheduled = workflowValue(workflowSummary, "departuresScheduled");
  const departurePending = Math.max(visaInFlight - departuresScheduled, 0);

  const workflowCards = [
    {
      label: copy({ en: "Needs first action", vi: "Cần xử lý đầu tiên" }),
      value: intakeNeedsContact,
      caption: copy({ en: "New or contacted leads", vi: "Lead mới hoặc đã liên hệ" }),
      href: "/leads",
      tone: "accent",
    },
    {
      label: copy({ en: "Qualified — ready to match", vi: "Đủ điều kiện — sẵn sàng ghép" }),
      value: formReady,
      caption: copy({ en: "Form done; not yet matched to an order", vi: "Đã có form; chưa ghép đơn hàng" }),
      href: "/leads?status=qualified",
      tone: "teal",
    },
    {
      label: copy({ en: "Application follow-up", vi: "Cần theo ứng tuyển" }),
      value: activeApplications,
      caption: copy({ en: "Active application records", vi: "Ứng tuyển đang xử lý" }),
      href: "/leads?status=matching",
      tone: "warning",
    },
    {
      label: copy({ en: "Document blockers", vi: "Vướng hồ sơ" }),
      value: documentIssues,
      caption: copy({ en: "Missing, rejected, or expired", vi: "Thiếu, bị từ chối hoặc hết hạn" }),
      href: "/leads",
      tone: "danger",
    },
    {
      label: copy({ en: "Departure pending", vi: "Chờ xuất cảnh" }),
      value: departurePending,
      caption: copy({ en: "Visa in flight without departure", vi: "Đã đóng visa, chưa có ngày xuất cảnh" }),
      href: "/leads?status=visa_processing",
      tone: "violet",
    },
  ];

  const roleQueues = [
    {
      label: copy({ en: "Recruitment", vi: "Tuyển dụng" }),
      value: pipelineRows.filter(rowHasRecruitmentWork).length,
      caption: copy({ en: "Candidate, order, or interview action", vi: "Ứng viên, đơn hàng hoặc phỏng vấn" }),
    },
    {
      label: copy({ en: "Documents", vi: "Hồ sơ" }),
      value: pipelineRows.filter(rowHasDocumentWork).length,
      caption: copy({ en: "Missing or expired paperwork", vi: "Thiếu hoặc hết hạn giấy tờ" }),
    },
    {
      label: copy({ en: "Training & finance", vi: "Đào tạo & tài chính" }),
      value: pipelineRows.filter(rowHasFinanceWork).length,
      caption: copy({ en: "Training, visa, or departure milestone", vi: "Đào tạo, visa hoặc xuất cảnh" }),
    },
  ];

  const applicationChart = useMemo(() => {
    const rows = [
      { name: copy({ en: "Active", vi: "Đang xử lý" }), value: activeApplications, color: "rgb(var(--crm-indigo-500))" },
      { name: copy({ en: "Ready", vi: "Sẵn sàng" }), value: readyToDepart, color: "rgb(var(--crm-emerald-500))" },
      { name: copy({ en: "Closed", vi: "Đã đóng" }), value: sum(applicationStatus, ["interview_failed", "rejected", "withdrawn"]), color: "rgb(var(--crm-slate-300))" },
    ];
    return rows.filter((row) => row.value > 0);
  }, [activeApplications, applicationStatus, copy, readyToDepart]);

  const actionRows = useMemo(() => {
    return [...pipelineRows]
      .filter((row) => row.blockers.length > 0 || row.nextAction !== "Monitor departure completion")
      .sort((a, b) => {
        const bScore = b.blockers.length * 10 + (b.nextAction ? 1 : 0);
        const aScore = a.blockers.length * 10 + (a.nextAction ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 8);
  }, [pipelineRows]);

  return (
    <div className="dashboard-page">
      <SectionHeader
        title={<UiText id="dashboard.work-queue.title" />}
      />

      <div className="dashboard-attention-grid">
        {workflowCards.map((card) => (
          <Link key={card.label} to={card.href} className={`dashboard-attention-card tone-${card.tone}`}>
            <span className="dashboard-attention-label">{card.label}</span>
            <span className="dashboard-attention-value">
              <strong>{card.value}</strong>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
            </span>
            <span className="dashboard-attention-caption">{card.caption}</span>
          </Link>
        ))}
      </div>

      <section className="dashboard-summary">
        <SummaryMetric label={copy({ en: "Leads", vi: "Lead" })} value={dashboardStats?.totalLeads ?? 0} />
        <SummaryMetric label={copy({ en: "Candidates", vi: "Ứng viên" })} value={dashboardStats?.totalCandidates ?? 0} />
        <SummaryMetric label={copy({ en: "Applications", vi: "Ứng tuyển" })} value={dashboardStats?.totalApplications ?? 0} />
        <SummaryMetric label={copy({ en: "Documents", vi: "Hồ sơ" })} value={dashboardStats?.totalDocuments ?? 0} />
        <SummaryMetric label={copy({ en: "Threads", vi: "Hội thoại" })} value={dashboardStats?.totalThreads ?? 0} />
      </section>

      <div className="dashboard-grid">
        <Panel
          className="dashboard-module"
          title={<UiText id="dashboard.role-queues.title" />}
          subtitle={copy({ en: "Based on the visible pipeline rows and their blockers.", vi: "Dựa trên các hồ sơ pipeline đang hiển thị và điểm nghẽn của chúng." })}
        >
          <div className="dashboard-role-list">
            {roleQueues.map((queue) => (
              <div key={queue.label} className="dashboard-role-item">
                <div>
                  <div className="dashboard-role-label">{queue.label}</div>
                  <div className="dashboard-role-caption">{queue.caption}</div>
                </div>
                <strong>{queue.value}</strong>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          className="dashboard-module"
          title={<UiText id="dashboard.application-health.title" />}
          subtitle={copy({ en: "Global application status grouped into active, ready, and closed work.", vi: "Trạng thái ứng tuyển toàn hệ thống được gom theo đang xử lý, sẵn sàng và đã đóng." })}
        >
          {applicationChart.length ? (
            <div className="dashboard-chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={applicationChart} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} isAnimationActive={false}>
                    {applicationChart.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="dashboard-chart-legend">
                {applicationChart.map((entry) => (
                  <div key={entry.name} className="dashboard-chart-legend-item">
                    <span className="dashboard-chart-swatch" style={{ background: entry.color }} />
                    <span>{entry.name}</span>
                    <strong>{entry.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState title={copy({ en: "No application records yet", vi: "Chưa có ứng tuyển" })} description={copy({ en: "Applications will appear here after verified forms are matched to orders.", vi: "Ứng tuyển sẽ xuất hiện sau khi form đã xác minh được ghép với đơn hàng." })} />
          )}
        </Panel>
      </div>

      <div className="dashboard-lower-grid">
        <Panel
          className="dashboard-module"
          title={<UiText id="dashboard.pipeline-distribution.title" />}
          subtitle={copy({ en: "Global lead statuses from the backend aggregate.", vi: "Trạng thái lead toàn hệ thống từ thống kê backend." })}
        >
          {leadStatus && Object.keys(leadStatus).length ? (
            <div className="dashboard-status-list">
              {Object.entries(leadStatus)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 8)
                .map(([status, value]) => (
                  <StatusBar key={status} label={formatLeadStatus(status)} value={value} max={maxCount(leadStatus)} tone={stageTone(status)} />
                ))}
            </div>
          ) : (
            <EmptyState title={copy({ en: "No lead statuses loaded", vi: "Chưa tải được trạng thái lead" })} description={copy({ en: "The dashboard aggregate did not return lead status counts.", vi: "Thống kê dashboard chưa trả về số lượng theo trạng thái lead." })} />
          )}
        </Panel>

        <Panel
          className="dashboard-module"
          title={<UiText id="dashboard.document-status.title" />}
          subtitle={copy({ en: "Global document status counts, including computed expired documents.", vi: "Số lượng hồ sơ toàn hệ thống, bao gồm hồ sơ hết hạn được tính tự động." })}
        >
          {documentStatus && Object.keys(documentStatus).length ? (
            <div className="dashboard-status-list">
              {Object.entries(documentStatus)
                .sort((a, b) => b[1] - a[1])
                .map(([status, value]) => (
                  <StatusBar key={status} label={formatDocumentStatus(status)} value={value} max={maxCount(documentStatus)} tone={toneForDocumentStatus(status)} />
                ))}
            </div>
          ) : (
            <EmptyState title={copy({ en: "No document data", vi: "Chưa có dữ liệu hồ sơ" })} description={copy({ en: "Document status counts will appear after documents are created.", vi: "Số lượng theo trạng thái sẽ xuất hiện sau khi có hồ sơ." })} />
          )}
        </Panel>
      </div>

      <Panel
        className="dashboard-module"
        title={copy({ en: "Priority action queue", vi: "Hàng đợi cần xử lý" })}
        subtitle={copy({ en: "Pipeline rows with blockers or a concrete next action. Open the suggested workspace directly from each row.", vi: "Các hồ sơ có điểm nghẽn hoặc hành động tiếp theo rõ ràng. Mở thẳng màn hình xử lý từ từng dòng." })}
      >
        {actionRows.length ? (
          <div className="dashboard-action-table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>{copy({ en: "Lead", vi: "Lead" })}</th>
                  <th>{copy({ en: "Stage", vi: "Giai đoạn" })}</th>
                  <th>{copy({ en: "Application", vi: "Ứng tuyển" })}</th>
                  <th>{copy({ en: "Blocker", vi: "Điểm nghẽn" })}</th>
                  <th>{copy({ en: "Next", vi: "Tiếp theo" })}</th>
                </tr>
              </thead>
              <tbody>
                {actionRows.map((row) => (
                  <tr key={row.leadId}>
                    <td>
                      <Link className="dashboard-row-link" to={`/leads/${row.leadId}`}>
                        {row.leadName || row.phone || row.leadId}
                      </Link>
                      <div className="dashboard-cell-sub">{row.phone || copy({ en: "No phone", vi: "Chưa có số điện thoại" })} · {formatChannel(row.source)}</div>
                    </td>
                    <td>
                      <StageTag status={row.currentStage}>{formatPipelineStage(row.currentStage)}</StageTag>
                    </td>
                    <td>
                      {row.applicationStatus ? (
                        <Badge tone={toneForApplicationStatus(row.applicationStatus)}>{formatApplicationStatus(row.applicationStatus)}</Badge>
                      ) : (
                        <span className="dashboard-muted">{copy({ en: "None", vi: "Chưa có" })}</span>
                      )}
                    </td>
                    <td>
                      {row.blockers.length
                        ? translateBlocker(row.blockers[0], copy, formatDocumentType, formatApplicationStatus)
                        : copy({ en: "No blocker", vi: "Không có điểm nghẽn" })}
                    </td>
                    <td>
                      <Link className="dashboard-row-action" to={linkForRow(row)}>
                        {row.nextAction ? translateNextAction(row.nextAction, copy) : copy({ en: "Open workspace", vi: "Mở màn hình xử lý" })}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={copy({ en: "No pipeline work loaded", vi: "Chưa có hồ sơ cần xử lý" })} description={copy({ en: "The visible pipeline query did not return any rows.", vi: "Truy vấn pipeline hiện tại chưa trả về hồ sơ nào." })} />
        )}
      </Panel>
    </div>
  );
}

/** One labelled horizontal bar; the count is always printed next to it. */
function StatusBar(props: { label: string; value: number; max: number; tone: string }) {
  return (
    <div className="dashboard-status-item" data-stage-tone={props.tone}>
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      <i aria-hidden="true"><b style={{ width: `${(props.value / props.max) * 100}%` }} /></i>
    </div>
  );
}

function SummaryMetric(props: { label: string; value: number }) {
  return (
    <div className="dashboard-summary-metric">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
    </div>
  );
}
