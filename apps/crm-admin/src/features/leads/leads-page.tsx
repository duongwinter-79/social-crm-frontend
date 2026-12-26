import { leadAge } from "./person-data";
import { startTransition, useDeferredValue, useMemo, useState, type MouseEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Badge, Button, DataTable, Input, PaginationFooter, SectionHeader, Select } from "@social-crm/ui";
import { apiClient, triggerBlobDownload, useDashboardStatsQuery, useLeadsQuery, usePermissions, type Lead } from "@social-crm/api";
import { FormIntakeModal } from "@/features/journey/form-intake-modal";
import { createReturnState, saveRouteScroll, useRestoreRouteScroll } from "@/app/navigation-state";
import { applySearchParamUpdates, readNumberOption, readPageIndex, readStringOption, type SearchParamValue } from "@/app/search-params";
import { useI18n } from "@/i18n";
import { UiText } from "@/ui-text/ui-text";
import { getLeadDisplayName, getLeadFullNameLabel } from "@/lib/lead-display";
import { InitialsAvatar, ScoreRing, StageTag, stageTone } from "@/components/lead-visuals";
import { RefreshButton } from "@/components/refresh-button";
import { QuickAddLeadDialog } from "./lead-work-dialogs";
import { ArchivedLeadsPage, LeadViewTabs } from "./archived-leads-page";
import "./leads-page.css";

const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

/**
 * Resolve a profile field by checking verified data first, then AI-extracted
 * data, then the typed column on the lead itself if applicable. Mirrors the
 * backend's profile-data util at a much smaller scope — we only need it for
 * a couple of display fields here.
 */
function resolveProfileField(lead: Lead, key: string): unknown {
  const verified = (lead.verifiedProfileData as Record<string, unknown> | null | undefined)?.[key];
  if (verified !== null && verified !== undefined && verified !== "") return verified;
  const typed = (lead as unknown as Record<string, unknown>)[key];
  if (typed !== null && typed !== undefined && typed !== "") return typed;
  const ai = (lead.aiExtractedData as Record<string, unknown> | null | undefined)?.[key];
  if (ai !== null && ai !== undefined && ai !== "") return ai;
  return null;
}

function readPreferredRegions(lead: Lead): string[] {
  const raw =
    resolveProfileField(lead, "preferredRegion") ??
    resolveProfileField(lead, "preferredRegions");
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === "string" && v.length > 0);
  if (typeof raw === "string" && raw.length > 0) return [raw];
  return [];
}

const LEAD_STATUS_OPTIONS = [
  "new",
  "contacted",
  "qualified",
  "matching",
  "matched",
  "interview_scheduled",
  "interview_passed",
  "interview_failed",
  "contract_signed",
  "visa_processing",
  "departed",
  "disqualified"
] as const;

const LEAD_SOURCE_OPTIONS = ["zalo", "facebook", "tiktok", "direct", "excel", "website", "gioi_thieu"] as const;
const LEAD_LEVEL_OPTIONS = ["HOT", "WARM", "COLD", "NONE"] as const;
const LEAD_CONDITIONS = {
  awaiting_interview: { en: "Waiting for an interview", vi: "Chờ phỏng vấn" },
  no_flight: { en: "No flight yet", vi: "Chưa có lịch bay" },
  issue: { en: "Has an issue", vi: "Có vướng mắc" },
  departure_due: { en: "Departure to confirm", vi: "Đến hạn xác nhận xuất cảnh" },
  priority: { en: "Priority handling", vi: "Ưu tiên xử lý riêng" },
  paused: { en: "Paused", vi: "Đang tạm dừng" }
};
const LEAD_CONDITION_OPTIONS = ["awaiting_interview", "no_flight", "departure_due", "issue", "priority", "paused"] as const;
const LEAD_SORT_OPTIONS = ["newest", "oldest", "score"] as const;
const LEAD_PARAM_DEFAULTS = {
  page: 1,
  pageSize: 20,
  q: "",
  status: "",
  source: "",
  from: "",
  to: ""
};

export function LeadsPage() {
  const { isAdmin } = usePermissions();
  const [searchParams] = useSearchParams();
  return isAdmin && searchParams.get("view") === "archived" ? <ArchivedLeadsPage /> : <WorkingLeadsPage />;
}

function WorkingLeadsPage() {
  const { copy, formatLeadStatus, formatEnum, formatChannel, lang } = useI18n();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("q") ?? "";
  const status = readStringOption(searchParams, "status", LEAD_STATUS_OPTIONS);
  const source = readStringOption(searchParams, "source", LEAD_SOURCE_OPTIONS);
  const level = readStringOption(searchParams, "level", LEAD_LEVEL_OPTIONS);
  const condition = readStringOption(searchParams, "condition", LEAD_CONDITION_OPTIONS);
  const sort = readStringOption(searchParams, "sort", LEAD_SORT_OPTIONS);
  const page = readPageIndex(searchParams);
  const pageSize = readNumberOption(searchParams, "pageSize", PAGE_SIZE_OPTIONS, 20) as PageSize;
  const dateFrom = searchParams.get("from") ?? "";
  const dateTo = searchParams.get("to") ?? "";
  // Default ON: unidentified Zalo intake rows (placeholder name, no phone/
  // fullName) are hidden unless the operator opts in via ?hideUnnamed=0.
  const hideUnnamed = searchParams.get("hideUnnamed") !== "0";
  // "Đã xuất form · chờ ký": FORM CHUẨN exported, signed copy not uploaded yet.
  // The pipeline no longer waits for the signature, so this is where the gap shows.
  const awaitingSignature = searchParams.get("form") === "awaiting";
  const [isExporting, setIsExporting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  // Create-from-form: the Journey "new" mode now lives here as a modal.
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  // Phones only: the secondary filters stay folded until asked for.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const navigate = useNavigate();
  const { canEditLeads, canManageDocuments, canExportData, isAdmin } = usePermissions();
  const deferredSearch = useDeferredValue(search);
  const leadReturnState = createReturnState(location, copy({ en: "Leads", vi: "Danh sách ứng viên" }));

  const resetPageUpdate = { page: null };
  const updateLeadParams = (
    updates: Record<string, SearchParamValue>,
    options: { replace?: boolean } = {}
  ) => {
    setSearchParams(
      (current) => applySearchParamUpdates(current, updates, LEAD_PARAM_DEFAULTS),
      { replace: options.replace }
    );
  };

  const query = useLeadsQuery({
    offset: page * pageSize,
    limit: pageSize,
    search: deferredSearch || undefined,
    status: status || undefined,
    source: source || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    hidePlaceholderNames: hideUnnamed || undefined,
    awaitingSignature: awaitingSignature || undefined,
    level: level || undefined,
    condition: condition || undefined,
    sort: sort || undefined
  });

  // System-wide totals per stage. They ignore the filters below, and the page says so.
  const statsQuery = useDashboardStatsQuery();
  const stageCounts = statsQuery.data?.leadsByStatus;
  const stageCount = (value: string) => (stageCounts ? stageCounts[value] ?? stageCounts[value.toUpperCase()] ?? 0 : null);
  const selectStage = (value: string) => updateLeadParams({ status: value || null, ...resetPageUpdate });

  const leads = query.data?.data ?? [];
  const total = query.data?.total ?? 0;
  useRestoreRouteScroll(location, !query.isLoading);
  const currentStart = total === 0 ? 0 : page * pageSize + 1;
  const currentEnd = Math.min((page + 1) * pageSize, total);

  const exportCsv = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { blob, filename } = await apiClient.exportLeadsCsv({
        search: deferredSearch || undefined,
        status: status || undefined,
        source: source || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        hidePlaceholderNames: hideUnnamed || undefined,
        awaitingSignature: awaitingSignature || undefined,
        level: level || undefined,
        condition: condition || undefined,
        sort: sort || undefined,
        lang
      });
      triggerBlobDownload(blob, filename);
    } finally {
      setIsExporting(false);
    }
  };

  const pageLeadIds = leads.map((lead) => lead.id);
  const allSelectedOnPage = pageLeadIds.length > 0 && pageLeadIds.every((id) => selectedIds.has(id));
  const someSelectedOnPage = !allSelectedOnPage && pageLeadIds.some((id) => selectedIds.has(id));
  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelectedOnPage) {
        pageLeadIds.forEach((id) => next.delete(id));
      } else {
        pageLeadIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };
  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const stats = useMemo(() => {
    return {
      stale: leads.filter((lead) => !lead.updatedAt || lead.updatedAt === lead.createdAt).length,
      hot: leads.filter((lead) => (lead.leadScore ?? 0) >= 80).length
    };
  }, [leads]);

  // The whole row opens the lead; its own controls and a text selection keep working.
  const openRow = (event: MouseEvent, leadId: string) => {
    if ((event.target as HTMLElement).closest("a, button, input, label")) return;
    if (window.getSelection()?.toString()) return;
    saveRouteScroll(location);
    navigate(`/leads/${leadId}`, { state: leadReturnState });
  };

  const moreFilters = `${filtersOpen ? "" : "max-md:hidden"}`;
  const checkboxClass = "h-4 w-4 cursor-pointer rounded border-slate-300 accent-indigo-600";

  return (
    <div className="space-y-3">
      <SectionHeader
        title={<UiText id="leads.inbox.title" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canEditLeads ? (
              <Button onClick={() => setQuickAddOpen(true)}>{copy({ en: "+ Add candidate", vi: "+ Thêm ứng viên" })}</Button>
            ) : null}
            {canEditLeads ? (
              <Button variant="secondary" onClick={() => navigate("/leads/excel")}>{copy({ en: "Import Excel", vi: "Nhập Excel" })}</Button>
            ) : null}
            {canManageDocuments ? (
              <Button variant="secondary" onClick={() => setCreateFormOpen(true)}>
                {copy({ en: "+ Create from form", vi: "+ Tạo từ form" })}
              </Button>
            ) : null}
            {canExportData ? (
              <Button variant="secondary" onClick={exportCsv} disabled={isExporting}>
                {isExporting
                  ? copy({ en: "Exporting...", vi: "Đang xuất..." })
                  : copy({ en: "Export CSV", vi: "Xuất CSV" })}
              </Button>
            ) : null}
          </div>
        }
      />

      {isAdmin ? <LeadViewTabs archived={false} /> : null}

      <div>
        <div className="max-lg:hidden">
        <div className="stage-filter" role="group" aria-label={copy({ en: "Filter by status", vi: "Lọc theo trạng thái" })}>
          <button type="button" className="stage-filter-item" aria-pressed={!status} onClick={() => selectStage("")}>
            {copy({ en: "All", vi: "Tất cả" })}
            {statsQuery.data ? <span className="stage-filter-count">{statsQuery.data.totalLeads}</span> : null}
          </button>
          {LEAD_STATUS_OPTIONS.map((value) => (
            <button key={value} type="button" className="stage-filter-item" data-stage-tone={stageTone(value)} aria-pressed={status === value} onClick={() => selectStage(value)}>
              <span>{formatLeadStatus(value)}</span>
              {stageCount(value) !== null ? <span className="stage-filter-count">{stageCount(value)}</span> : null}
            </button>
          ))}
        </div>
        </div>
        <div className="lg:hidden">
          <Select
            label={copy({ en: "Status", vi: "Trạng thái" })}
            value={status}
            onChange={(event) => selectStage(event.target.value)}
          >
            <option value="">
              {copy({ en: "All statuses", vi: "Tất cả trạng thái" })}
              {statsQuery.data ? ` · ${statsQuery.data.totalLeads}` : ""}
            </option>
            {LEAD_STATUS_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {formatLeadStatus(value)}
                {stageCount(value) !== null ? ` · ${stageCount(value)}` : ""}
              </option>
            ))}
          </Select>
        </div>
        {stageCounts ? (
          <p className="mt-1 text-xs text-slate-500">
            {copy({
              en: "Status counts cover every record in the system, including unidentified Zalo accounts.",
              vi: "Số lượng theo trạng thái tính trên toàn hệ thống, gồm cả các tài khoản Zalo chưa định danh."
            })}
          </p>
        ) : null}
      </div>

      <DataTable>
        <div className="grid gap-2.5 p-2.5 md:px-3.5 md:py-3">
          <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-[1.3fr_1fr_1fr_1.35fr]">
            <Input
              aria-label={copy({ en: "Name or phone", vi: "Tên hoặc số điện thoại ứng viên" })}
              value={search}
              onChange={(event) => {
                const value = event.target.value;
                startTransition(() => {
                  updateLeadParams({ q: value, ...resetPageUpdate }, { replace: true });
                });
              }}
              placeholder={copy({ en: "Name or phone number", vi: "Tên hoặc số điện thoại" })}
            />
            <div className="md:hidden">
              <Button variant="secondary" className="w-full" onClick={() => setFiltersOpen((open) => !open)}>
                {filtersOpen ? copy({ en: "Hide filters", vi: "Ẩn bộ lọc" }) : copy({ en: "Filters", vi: "Bộ lọc" })}
              </Button>
            </div>
            <div className={moreFilters}>
              <Select
                aria-label={copy({ en: "Source", vi: "Nguồn" })}
                value={source}
                onChange={(event) => {
                  updateLeadParams({ source: event.target.value, ...resetPageUpdate });
                }}
              >
                <option value="">{copy({ en: "All sources", vi: "Tất cả nguồn" })}</option>
                {LEAD_SOURCE_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {formatChannel(value)}
                  </option>
                ))}
              </Select>
            </div>
            <div className={moreFilters}>
              <Select
                aria-label={copy({ en: "Standard form", vi: "FORM CHUẨN" })}
                value={awaitingSignature ? "awaiting" : ""}
                onChange={(event) => {
                  updateLeadParams({ form: event.target.value || null, ...resetPageUpdate });
                }}
              >
                <option value="">{copy({ en: "Any standard form state", vi: "Mọi tình trạng FORM CHUẨN" })}</option>
                <option value="awaiting">{copy({ en: "Exported · awaiting signature", vi: "Đã xuất form · chờ ký" })}</option>
              </Select>
            </div>
            <div className={moreFilters}>
              <Select
                aria-label={copy({ en: "Unidentified Zalo accounts", vi: "Tài khoản Zalo chưa định danh" })}
                value={hideUnnamed ? "hide" : "show"}
                onChange={(event) => {
                  updateLeadParams({
                    hideUnnamed: event.target.value === "hide" ? null : "0",
                    ...resetPageUpdate
                  });
                }}
              >
                <option value="hide">{copy({ en: "Hide unidentified Zalo accounts", vi: "Ẩn tài khoản Zalo chưa định danh" })}</option>
                <option value="show">{copy({ en: "Show unidentified Zalo accounts", vi: "Hiện tài khoản Zalo chưa định danh" })}</option>
              </Select>
            </div>
            <div className={moreFilters}>
              <Select
                aria-label={copy({ en: "Lead score level", vi: "Mức tiềm năng" })}
                value={level}
                onChange={(event) => updateLeadParams({ level: event.target.value, ...resetPageUpdate })}
              >
                <option value="">{copy({ en: "Any score level", vi: "Mọi mức tiềm năng" })}</option>
                {LEAD_LEVEL_OPTIONS.map((value) => (
                  <option key={value} value={value}>
                    {value === "NONE" ? copy({ en: "Not scored yet", vi: "Chưa phân loại" }) : formatEnum(value)}
                  </option>
                ))}
              </Select>
            </div>
            <div className={moreFilters}>
              <Select
                aria-label={copy({ en: "To work on", vi: "Tình trạng xử lý" })}
                value={condition}
                onChange={(event) => updateLeadParams({ condition: event.target.value, ...resetPageUpdate })}
              >
                <option value="">{copy({ en: "Any work state", vi: "Mọi tình trạng xử lý" })}</option>
                {LEAD_CONDITION_OPTIONS.map((value) => (
                  <option key={value} value={value}>{copy(LEAD_CONDITIONS[value])}</option>
                ))}
              </Select>
            </div>
            <div className={moreFilters}>
              <Select
                aria-label={copy({ en: "Sort by", vi: "Sắp xếp theo" })}
                value={sort}
                onChange={(event) => updateLeadParams({ sort: event.target.value, ...resetPageUpdate })}
              >
                <option value="">{copy({ en: "Default order", vi: "Sắp xếp mặc định" })}</option>
                <option value="newest">{copy({ en: "Newest first", vi: "Mới nhất trước" })}</option>
                <option value="oldest">{copy({ en: "Oldest first", vi: "Cũ nhất trước" })}</option>
                <option value="score">{copy({ en: "Highest score first", vi: "Điểm cao nhất trước" })}</option>
              </Select>
            </div>
          </div>

          <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13px] text-slate-600 ${moreFilters}`}>
            <span>{copy({ en: "Created from", vi: "Ngày tạo từ" })}</span>
            <Input
              type="date"
              aria-label={copy({ en: "Created from", vi: "Tạo từ ngày" })}
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                updateLeadParams({ from: event.target.value, ...resetPageUpdate });
              }}
            />
            <span>{copy({ en: "to", vi: "đến" })}</span>
            <Input
              type="date"
              aria-label={copy({ en: "Created to", vi: "Tạo đến ngày" })}
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                updateLeadParams({ to: event.target.value, ...resetPageUpdate });
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                updateLeadParams({
                  q: null,
                  status: null,
                  source: null,
                  from: null,
                  to: null,
                  page: null,
                  pageSize: null,
                  hideUnnamed: null,
                  form: null,
                  level: null,
                  condition: null,
                  sort: null
                });
              }}
            >
              {copy({ en: "Clear filters", vi: "Xóa bộ lọc" })}
            </Button>
            <div className="flex items-center gap-2 md:ml-auto">
              <span>{copy({ en: "Rows per page", vi: "Số dòng mỗi trang" })}</span>
              <Select
                aria-label={copy({ en: "Rows per page", vi: "Số dòng mỗi trang" })}
                value={String(pageSize)}
                onChange={(event) => {
                  const next = Number(event.target.value) as PageSize;
                  updateLeadParams({ pageSize: next, ...resetPageUpdate });
                }}
              >
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
              <RefreshButton
                label={copy({ en: "Refresh lead list", vi: "Tải lại danh sách ứng viên" })}
                refreshingLabel={copy({ en: "Refreshing lead list", vi: "Đang tải lại danh sách ứng viên" })}
                isRefreshing={query.isFetching}
                onRefresh={() => void query.refetch()}
              />
            </div>
          </div>
        </div>

        <table className="leads-table">
          <thead>
            <tr>
              <th className="col-select w-10">
                <input
                  type="checkbox"
                  aria-label={copy({ en: "Select all on this page", vi: "Chọn tất cả trang này" })}
                  checked={allSelectedOnPage}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelectedOnPage;
                  }}
                  onChange={toggleSelectAllOnPage}
                  className={checkboxClass}
                />
              </th>
              <th>{copy({ en: "Candidate", vi: "Ứng viên" })}</th>
              <th>{copy({ en: "Potential", vi: "Tiềm năng" })}</th>
              <th>{copy({ en: "Status", vi: "Trạng thái" })}</th>
              <th className="col-profile">{copy({ en: "Experience", vi: "Kinh nghiệm" })}</th>
              <th className="col-profile">{copy({ en: "Job needs", vi: "Nhu cầu" })}</th>
              <th>{copy({ en: "Source", vi: "Nguồn" })}</th>
              <th className="col-assignee">{copy({ en: "Assignee", vi: "Phụ trách" })}</th>
              <th className="col-open w-10">
                <span className="sr-only">{copy({ en: "Open", vi: "Mở hồ sơ" })}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {leads.length ? (
              leads.map((lead) => {
                const name = getLeadDisplayName(lead);
                const isSelected = selectedIds.has(lead.id);
                const age = leadAge(lead);
                const gender = (resolveProfileField(lead, "gender") as string | null) ?? lead.gender ?? null;
                const experienceField = (resolveProfileField(lead, "experienceField") as string | null) ?? null;
                const experienceLevelRaw =
                  (resolveProfileField(lead, "experienceLevel") as string | null) ?? lead.experienceLevel ?? null;
                const desiredIndustry = (resolveProfileField(lead, "desiredIndustry") as string | null) ?? null;
                const preferredRegions = readPreferredRegions(lead);
                const meta = [
                  lead.phone || copy({ en: "No phone", vi: "Chưa có số" }),
                  age != null ? copy({ en: `${age}y`, vi: `${age} tuổi` }) : null,
                  gender ? formatEnum(gender) : null
                ].filter(Boolean);
                return (
                  <tr key={lead.id} data-lead-row className={isSelected ? "is-selected" : undefined} onClick={(event) => openRow(event, lead.id)}>
                    <td className="col-select">
                      <input
                        type="checkbox"
                        aria-label={copy({ en: `Select ${name}`, vi: `Chọn ${name}` })}
                        checked={isSelected}
                        onChange={() => toggleSelectOne(lead.id)}
                        className={checkboxClass}
                      />
                    </td>
                    <td className="col-name">
                      <div className="flex items-center gap-2.5">
                        <InitialsAvatar name={name} />
                        <div className="min-w-0">
                          <Link
                            to={`/leads/${lead.id}`}
                            state={leadReturnState}
                            onClick={() => saveRouteScroll(location)}
                            className="font-semibold text-slate-900 hover:text-indigo-700 hover:underline"
                          >
                            {name}
                          </Link>
                          <div className="leads-sub">{meta.join(" · ")}</div>
                          {getLeadFullNameLabel(lead) ? <div className="leads-sub">{getLeadFullNameLabel(lead)}</div> : null}
                        </div>
                      </div>
                    </td>
                    <td className="col-score">
                      <ScoreRing score={lead.leadScore} label={lead.leadClassification ? formatEnum(lead.leadClassification) : undefined} />
                    </td>
                    <td className="col-status">
                      <div className="flex flex-col items-start gap-1">
                        <StageTag status={lead.status} />
                        {lead.pausedAt ? <Badge tone="warning">{copy({ en: "Paused", vi: "Đang tạm dừng" })}</Badge> : null}
                        {lead.priorityAt ? <Badge tone="danger">{copy({ en: "Priority", vi: "Ưu tiên" })}</Badge> : null}
                        {lead.formAwaitingSignature ? <Badge tone="warning">{copy({ en: "Exported · awaiting signature", vi: "Đã xuất form · chờ ký" })}</Badge> : null}
                      </div>
                    </td>
                    <td className="col-profile">
                      {experienceField ? formatEnum(String(experienceField)) : <span className="text-slate-400">—</span>}
                      {experienceLevelRaw ? <div className="leads-sub">{formatEnum(experienceLevelRaw)}</div> : null}
                    </td>
                    <td className="col-profile">
                      {desiredIndustry ? formatEnum(desiredIndustry) : <span className="text-slate-400">—</span>}
                      {preferredRegions.length > 0 ? (
                        <div className="leads-sub">
                          {formatEnum(preferredRegions[0])}
                          {preferredRegions.length > 1 ? ` (+${preferredRegions.length - 1})` : ""}
                        </div>
                      ) : null}
                    </td>
                    <td className="col-source">{formatChannel(lead.leadSource ?? lead.source)}</td>
                    <td className="col-assignee">
                      {lead.assignee?.username ?? <span className="text-slate-500">{copy({ en: "Unassigned", vi: "Chưa phân công" })}</span>}
                    </td>
                    <td className="col-open text-right">
                      <Link
                        to={`/leads/${lead.id}`}
                        state={leadReturnState}
                        onClick={() => saveRouteScroll(location)}
                        aria-label={copy({ en: `Open ${name}`, vi: `Mở hồ sơ ${name}` })}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-indigo-100 hover:text-indigo-700"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                      </Link>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr className="max-md:block">
                <td colSpan={9} className="px-6 py-12 text-center text-slate-500 max-md:block">
                  {query.isLoading
                    ? copy({ en: "Loading leads…", vi: "Đang tải danh sách ứng viên…" })
                    : copy({ en: "No leads match the current filters.", vi: "Không có ứng viên phù hợp với bộ lọc hiện tại." })}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <p className="border-t border-slate-200 px-3.5 pt-2.5 text-[13px] text-slate-500">
          {copy({
            en: `Showing ${currentStart}-${currentEnd} of ${total} records. On this page: ${stats.hot} scored 80 or more, ${stats.stale} not touched since capture.`,
            vi: `Đang hiển thị ${currentStart}-${currentEnd} trong ${total} hồ sơ. Trang này có ${stats.hot} hồ sơ đạt từ 80 điểm và ${stats.stale} hồ sơ chưa được xử lý từ lúc tiếp nhận.`
          })}
        </p>
          <PaginationFooter
            page={page}
            pageSize={pageSize}
            total={total}
            isFetching={query.isFetching}
            itemLabel={copy({ en: "leads", vi: "Ứng viên" })}
            pageLabel={copy({ en: "Page", vi: "Trang" })}
            previousLabel={copy({ en: "Previous", vi: "Trước" })}
            nextLabel={copy({ en: "Next", vi: "Sau" })}
            onPrevious={() => updateLeadParams({ page: Math.max(1, page) })}
            onNext={() => updateLeadParams({ page: page + 2 })}
            className="border-t-0"
          />
      </DataTable>
      {quickAddOpen ? <QuickAddLeadDialog onClose={() => setQuickAddOpen(false)} /> : null}
      {createFormOpen ? (
        <FormIntakeModal
          createMode
          onLeadCommitted={(newLeadId) => {
            setCreateFormOpen(false);
            navigate(`/leads/${newLeadId}`, { state: leadReturnState });
          }}
          onClose={() => setCreateFormOpen(false)}
        />
      ) : null}
    </div>
  );
}
