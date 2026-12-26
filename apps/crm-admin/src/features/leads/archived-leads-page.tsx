import { Link, useLocation, useSearchParams } from "react-router-dom";
import { DataTable, Input, PaginationFooter, SectionHeader, Select } from "@social-crm/ui";
import { useLeadsQuery } from "@social-crm/api";
import { createReturnState, saveRouteScroll, useRestoreRouteScroll } from "@/app/navigation-state";
import { applySearchParamUpdates, readPageIndex, readStringOption } from "@/app/search-params";
import { InitialsAvatar, StageTag } from "@/components/lead-visuals";
import { getLeadDisplayName } from "@/lib/lead-display";
import { useI18n } from "@/i18n";
import { REASON_LABELS, REASONS, useWhen } from "./lead-archive";
import "./leads-page.css";

const PAGE_SIZE = 20;

/** Working list or archive. Admins only. */
export function LeadViewTabs(props: { archived: boolean }) {
  const { copy } = useI18n();
  const countQuery = useLeadsQuery({ offset: 0, limit: 1, archived: true });
  const tab = "inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold max-md:min-h-[44px]";
  const on = "border-indigo-300 bg-indigo-100 text-indigo-700";
  const off = "border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
  return (
    <nav className="flex flex-wrap gap-2" aria-label={copy({ en: "Lead lists", vi: "Danh sách hồ sơ" })}>
      <Link to="/leads" aria-current={props.archived ? undefined : "page"} className={`${tab} ${props.archived ? off : on}`}>
        {copy({ en: "In progress", vi: "Đang xử lý" })}
      </Link>
      <Link to="/leads?view=archived" aria-current={props.archived ? "page" : undefined} className={`${tab} ${props.archived ? on : off}`}>
        {copy({ en: "Archived", vi: "Lưu trữ" })}
        {countQuery.data ? <span className="stage-filter-count">{countQuery.data.total}</span> : null}
      </Link>
    </nav>
  );
}

export function ArchivedLeadsPage() {
  const { copy } = useI18n();
  const when = useWhen();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("q") ?? "";
  const reason = readStringOption(searchParams, "reason", REASONS);
  const page = readPageIndex(searchParams);
  const query = useLeadsQuery({
    offset: page * PAGE_SIZE,
    limit: PAGE_SIZE,
    archived: true,
    archivedReason: reason || undefined,
    search: search || undefined
  });
  useRestoreRouteScroll(location, !query.isLoading);
  const update = (updates: Record<string, string | number | null>, replace = false) =>
    setSearchParams((current) => applySearchParamUpdates(current, updates, { page: 1, q: "", reason: "" }), { replace });
  const returnState = createReturnState(location, copy({ en: "Archived leads", vi: "Hồ sơ lưu trữ" }));
  const leads = query.data?.data ?? [];

  return (
    <div className="space-y-3">
      <SectionHeader title={copy({ en: "Archived leads", vi: "Lưu trữ hồ sơ" })} />
      <LeadViewTabs archived />
      <DataTable>
        <div className="grid gap-2.5 p-2.5 md:grid-cols-[1fr_240px] md:px-3.5 md:py-3">
          <Input
            aria-label={copy({ en: "Name or phone", vi: "Tên hoặc số điện thoại ứng viên" })}
            placeholder={copy({ en: "Name or phone number", vi: "Tên hoặc số điện thoại" })}
            value={search}
            onChange={(e) => update({ q: e.target.value, page: null }, true)}
          />
          <Select aria-label={copy({ en: "Reason", vi: "Lý do" })} value={reason} onChange={(e) => update({ reason: e.target.value, page: null })}>
            <option value="">{copy({ en: "All reasons", vi: "Tất cả lý do" })}</option>
            {REASONS.map((value) => (
              <option key={value} value={value}>{copy(REASON_LABELS[value])}</option>
            ))}
          </Select>
          <p className="text-[13px] text-slate-500 md:col-span-2">
            {copy({
              en: "Nothing is deleted here. Archived is not the same as disqualified.",
              vi: "Dữ liệu không bị xóa. Lưu trữ khác với trạng thái Loại hồ sơ."
            })}
          </p>
        </div>
        <table className="leads-table">
          <thead>
            <tr>
              <th>{copy({ en: "Candidate", vi: "Ứng viên" })}</th>
              <th>{copy({ en: "Status", vi: "Trạng thái" })}</th>
              <th>{copy({ en: "Reason", vi: "Lý do" })}</th>
              <th>{copy({ en: "Archived", vi: "Lưu trữ" })}</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => {
              const name = getLeadDisplayName(lead);
              return (
                <tr key={lead.id} data-lead-row>
                  <td className="col-name">
                    <div className="flex items-center gap-2.5">
                      <InitialsAvatar name={name} />
                      <div className="min-w-0">
                        <Link
                          to={`/leads/${lead.id}`}
                          state={returnState}
                          onClick={() => saveRouteScroll(location)}
                          className="font-semibold text-slate-900 hover:text-indigo-700 hover:underline"
                        >
                          {name}
                        </Link>
                        <div className="leads-sub">{lead.phone || copy({ en: "No phone", vi: "Chưa có số" })}</div>
                      </div>
                    </div>
                  </td>
                  <td><StageTag status={lead.status} /></td>
                  <td className="col-archive">
                    {lead.archivedReason ? copy(REASON_LABELS[lead.archivedReason]) : null}
                    <div className="leads-sub break-words">{lead.archivedNote}</div>
                  </td>
                  <td className="col-archive">
                    {when(lead.archivedAt)}
                    <div className="leads-sub">{lead.archivedByUsername}</div>
                  </td>
                </tr>
              );
            })}
            {leads.length === 0 ? (
              <tr className="max-md:block">
                <td colSpan={4} className="px-6 py-12 text-center text-slate-500 max-md:block">
                  {query.isLoading
                    ? copy({ en: "Loading leads…", vi: "Đang tải danh sách ứng viên…" })
                    : copy({ en: "No archived leads here.", vi: "Không có hồ sơ lưu trữ nào phù hợp." })}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <PaginationFooter
          page={page}
          pageSize={PAGE_SIZE}
          total={query.data?.total ?? 0}
          isFetching={query.isFetching}
          itemLabel={copy({ en: "leads", vi: "Ứng viên" })}
          pageLabel={copy({ en: "Page", vi: "Trang" })}
          previousLabel={copy({ en: "Previous", vi: "Trước" })}
          nextLabel={copy({ en: "Next", vi: "Sau" })}
          onPrevious={() => update({ page: Math.max(1, page) })}
          onNext={() => update({ page: page + 2 })}
        />
      </DataTable>
    </div>
  );
}
