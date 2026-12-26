import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, DataTable, EmptyState, Input, PaginationFooter, SectionHeader, Select } from "@social-crm/ui";
import { useCareListQuery, useCareStaffQuery, type CareStatus } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { formatDay } from "../milestones/milestones";
import { CARE_STATUSES, careStatus } from "./care";

const PAGE_SIZE = 20;
const NO_FILTER = { search: "", month: "", owner: "", status: "" as CareStatus | "", due: false };
const CELL = "px-3.5 py-3 align-top";

/** People who have left, those due for a contact first. */
export function CarePage() {
  const { copy } = useI18n();
  const [filter, setFilter] = useState(NO_FILTER);
  const [page, setPage] = useState(0);
  const search = useDeferredValue(filter.search.trim());
  const staff = useCareStaffQuery();
  const query = useCareListQuery({
    offset: page * PAGE_SIZE,
    limit: PAGE_SIZE,
    search: search || undefined,
    month: filter.month || undefined,
    owner: filter.owner || undefined,
    status: filter.status || undefined,
    due: filter.due || undefined
  });
  const change = (patch: Partial<typeof filter>) => {
    setFilter((current) => ({ ...current, ...patch }));
    setPage(0);
  };
  const filtering = Object.values(filter).some(Boolean);
  const rows = query.data?.data ?? [];

  return (
    <div className="space-y-4">
      <SectionHeader
        title={copy({ en: "Care after departure", vi: "Chăm sóc sau xuất cảnh" })}
        description={copy({ en: "People who have left, with those due for a contact first.", vi: "Danh sách người lao động đã xuất cảnh. Những người đến hẹn liên hệ được xếp lên đầu." })}
      />
      <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-[1.6fr_1fr_1fr_1fr_auto_auto] xl:items-center">
        <Input
          aria-label={copy({ en: "Search", vi: "Tìm người lao động" })}
          placeholder={copy({ en: "Name, code or phone…", vi: "Tên, mã ứng viên hoặc số điện thoại…" })}
          maxLength={100}
          value={filter.search}
          onChange={(e) => change({ search: e.target.value })}
        />
        <Input aria-label={copy({ en: "Month of departure", vi: "Tháng xuất cảnh" })} title={copy({ en: "Month of departure", vi: "Tháng xuất cảnh" })} type="month" value={filter.month} onChange={(e) => change({ month: e.target.value })} />
        <Select aria-label={copy({ en: "Person responsible", vi: "Người phụ trách" })} value={filter.owner} onChange={(e) => change({ owner: e.target.value })}>
          <option value="">{copy({ en: "Anyone responsible", vi: "Mọi người phụ trách" })}</option>
          <option value="none">{copy({ en: "Nobody yet", vi: "Chưa phân công" })}</option>
          {staff.data?.map((user) => <option key={user.id} value={user.id}>{user.username}</option>)}
        </Select>
        <Select aria-label={copy({ en: "Care status", vi: "Trạng thái chăm sóc" })} value={filter.status} onChange={(e) => change({ status: e.target.value as CareStatus | "" })}>
          <option value="">{copy({ en: "Any care status", vi: "Mọi trạng thái chăm sóc" })}</option>
          {CARE_STATUSES.map((status) => <option key={status.value} value={status.value}>{copy(status)}</option>)}
        </Select>
        <label className="flex min-h-[38px] items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" className="h-4 w-4" checked={filter.due} onChange={(e) => change({ due: e.target.checked })} />
          {copy({ en: "Only those due", vi: "Chỉ hiện hồ sơ đến hẹn" })}
        </label>
        {filtering ? <Button variant="ghost" onClick={() => change(NO_FILTER)}>{copy({ en: "Clear filters", vi: "Xóa bộ lọc" })}</Button> : null}
      </div>

      {query.isError ? (
        <EmptyState title={copy({ en: "The list could not be loaded", vi: "Không tải được danh sách" })} description={copy({ en: "Reload the page to try again.", vi: "Hãy tải lại trang để thử lại." })} />
      ) : query.isSuccess && !rows.length ? (
        filtering ? (
          <EmptyState title={copy({ en: "Nobody matches", vi: "Không có hồ sơ phù hợp" })} description={copy({ en: "Change or clear the filters above.", vi: "Hãy đổi hoặc xóa bộ lọc ở trên." })} />
        ) : (
          <EmptyState title={copy({ en: "Nobody has left yet", vi: "Chưa có người lao động nào xuất cảnh" })} description={copy({ en: "People appear here once their departure is confirmed.", vi: "Hồ sơ sẽ xuất hiện ở đây sau khi được xác nhận đã xuất cảnh." })} />
        )
      ) : rows.length ? (
        <DataTable>
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-100/70 text-[13.5px] font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">{copy({ en: "Worker", vi: "Người lao động" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Order", vi: "Đơn hàng" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Departed", vi: "Ngày xuất cảnh" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Responsible", vi: "Người phụ trách" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Last contact", vi: "Liên hệ gần nhất" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Next contact", vi: "Hẹn tiếp" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Care", vi: "Chăm sóc" })}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.leadId}>
                  <td className={CELL}>
                    <Link className="font-semibold text-indigo-700 hover:underline" to={`/care/${row.leadId}`}>{row.name || copy({ en: "No name yet", vi: "Chưa có tên" })}</Link>
                    {row.code ? <div className="text-[13px] text-slate-500">{row.code}</div> : null}
                  </td>
                  <td className={CELL}>{row.orderName ?? "—"}</td>
                  <td className={CELL}>{row.departedOn ? formatDay(row.departedOn) : copy({ en: "Not recorded", vi: "Chưa ghi nhận" })}</td>
                  <td className={CELL}>{row.owner ?? copy({ en: "Nobody yet", vi: "Chưa phân công" })}</td>
                  <td className={CELL}>{row.lastContactOn ? formatDay(row.lastContactOn) : copy({ en: "None yet", vi: "Chưa ghi nhận" })}</td>
                  <td className={CELL}>
                    {row.nextContactOn ? formatDay(row.nextContactOn) : copy({ en: "Not planned", vi: "Chưa hẹn" })}
                    {row.due ? <div className="text-[13px] font-semibold text-amber-800">{copy({ en: "Due", vi: "Đến hẹn" })}</div> : null}
                  </td>
                  <td className={CELL}>
                    <Badge tone={careStatus(row.status).tone}>{copy(careStatus(row.status))}</Badge>
                    {row.issue ? <div className="mt-1 line-clamp-2 max-w-xs break-words text-[13px] text-slate-600">{row.issue}</div> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationFooter
            page={page}
            pageSize={PAGE_SIZE}
            total={query.data?.total ?? 0}
            isFetching={query.isFetching}
            itemLabel={copy({ en: "people", vi: "hồ sơ" })}
            pageLabel={copy({ en: "Page", vi: "Trang" })}
            previousLabel={copy({ en: "Previous", vi: "Trước" })}
            nextLabel={copy({ en: "Next", vi: "Sau" })}
            onPrevious={() => setPage((current) => Math.max(0, current - 1))}
            onNext={() => setPage((current) => current + 1)}
          />
        </DataTable>
      ) : null}
    </div>
  );
}
