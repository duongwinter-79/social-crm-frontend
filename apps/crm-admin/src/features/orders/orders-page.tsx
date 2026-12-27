import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, DataTable, EmptyState, Input, PaginationFooter, SectionHeader, Select } from "@social-crm/ui";
import {
  apiClient,
  triggerBlobDownload,
  useLeadsQuery,
  useOrderSuggestedCandidatesQuery,
  useOrderProgressQuery,
  useOrdersQuery,
  usePermissions,
  type Order,
  type OrderProgress,
  type OrderSuggestedCandidate,
} from "@social-crm/api";
import { useI18n } from "@/i18n";
import { UiText } from "@/ui-text/ui-text";
import { matchReason } from "../applications/match-reason";
import { EMPTY_ORDER_FILTER, filterOrders, orderRegions, type OrderFilter } from "./order-filter";
import { OrderProgressSummary } from "./order-progress";
import { deadlineText, ORDER_STATES, orderCode, orderState } from "./order-status";
import { POSITION_STATES } from "./positions";
import { JourneyWorkbenchModal } from "@/features/journey/journey-workbench-modal";

const ORDER_PAGE_SIZE = 10;

type LinkTarget = { leadId: string; orderId: string };

export function OrdersPage() {
  const { copy, lang } = useI18n();
  const { canExportData, canManageOrders } = usePermissions();
  const ordersQuery = useOrdersQuery();
  const progressQuery = useOrderProgressQuery();
  const leadsQuery = useLeadsQuery({ offset: 0, limit: 50 });
  const [page, setPage] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [linkTarget, setLinkTarget] = useState<LinkTarget | null>(null);

  const orders = ordersQuery.data ?? [];
  const [filter, setFilter] = useState<OrderFilter>(EMPTY_ORDER_FILTER);
  const changeFilter = (patch: Partial<OrderFilter>) => {
    setFilter((current) => ({ ...current, ...patch }));
    setPage(0);
  };
  const filtering = Object.values(filter).some(Boolean);
  const found = useMemo(() => filterOrders(orders, filter), [orders, filter]);
  const visibleOrders = found.slice(page * ORDER_PAGE_SIZE, (page + 1) * ORDER_PAGE_SIZE);
  const activeLeadPool = leadsQuery.data?.data.filter((lead) => ["qualified", "matching", "matched"].includes(lead.status)).length ?? 0;

  const stats = useMemo(() => {
    return {
      total: orders.length,
      open: orders.filter((order) => order.state === "open").length,
      regions: new Set(orders.map((order) => order.region).filter(Boolean)).size,
      experienceRequired: orders.filter((order) => order.experienceRequired).length,
      returneesAccepted: orders.filter((order) => order.acceptsReturnees === true).length,
    };
  }, [orders]);

  async function exportCsv() {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { blob, filename } = await apiClient.exportOrdersCsv({ lang });
      triggerBlobDownload(blob, filename);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <SectionHeader
        title={<UiText id="orders.catalog.title" />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canManageOrders ? (
              <Link
                to="/orders/new"
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-indigo-600 bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-control transition-colors hover:border-indigo-700 hover:bg-indigo-700 max-md:min-h-[44px]"
              >
                {copy({ en: "+ New order", vi: "+ Tạo đơn hàng" })}
              </Link>
            ) : (
              <Badge tone="neutral">{copy({ en: "Read only", vi: "Chỉ xem" })}</Badge>
            )}
            {canExportData ? (
              <Button variant="secondary" onClick={exportCsv} disabled={isExporting}>
                {isExporting ? copy({ en: "Exporting...", vi: "Đang xuất..." }) : copy({ en: "Export CSV", vi: "Xuất CSV" })}
              </Button>
            ) : null}
          </div>
        }
      />

      <dl className="flex flex-wrap gap-x-7 gap-y-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-card">
        {[
          { label: copy({ en: "Orders", vi: "Tổng số đơn" }), value: stats.total },
          { label: copy({ en: "Recruiting", vi: "Đang tuyển" }), value: stats.open },
          { label: copy({ en: "Regions", vi: "Khu vực" }), value: stats.regions },
          { label: copy({ en: "Need experience", vi: "Yêu cầu kinh nghiệm" }), value: stats.experienceRequired },
          { label: copy({ en: "Accept returnees", vi: "Nhận lao động đi về" }), value: stats.returneesAccepted },
          { label: copy({ en: "Leads ready to match", vi: "Ứng viên có thể ghép" }), value: activeLeadPool }
        ].map((item) => (
          <div key={item.label} className="flex items-baseline gap-2">
            <dt className="text-slate-600">{item.label}</dt>
            <dd className="text-[17px] font-bold tabular-nums text-slate-900">{item.value}</dd>
          </div>
        ))}
      </dl>

      {orders.length ? (
        <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
          <Input
            aria-label={copy({ en: "Search orders", vi: "Tìm đơn hàng" })}
            placeholder={copy({ en: "Code, name, factory, industry…", vi: "Mã đơn, tên đơn, nhà máy, ngành…" })}
            value={filter.search}
            onChange={(event) => changeFilter({ search: event.target.value })}
          />
          <Select aria-label={copy({ en: "Recruitment status", vi: "Trạng thái tuyển" })} value={filter.status} onChange={(event) => changeFilter({ status: event.target.value })}>
            <option value="">{copy({ en: "Any recruitment status", vi: "Mọi trạng thái tuyển" })}</option>
            {Object.entries(ORDER_STATES).map(([state, { label }]) => <option key={state} value={state}>{copy(label)}</option>)}
          </Select>
          <Select aria-label={copy({ en: "Region", vi: "Khu vực" })} value={filter.region} onChange={(event) => changeFilter({ region: event.target.value })}>
            <option value="">{copy({ en: "Any region", vi: "Mọi khu vực" })}</option>
            {orderRegions(orders).map((region) => <option key={region} value={region}>{region}</option>)}
          </Select>
          <Select aria-label={copy({ en: "Gender", vi: "Giới tính" })} value={filter.gender} onChange={(event) => changeFilter({ gender: event.target.value })}>
            <option value="">{copy({ en: "Any gender", vi: "Mọi giới tính" })}</option>
            <option value="male">{copy({ en: "Open to men", vi: "Nhận nam" })}</option>
            <option value="female">{copy({ en: "Open to women", vi: "Nhận nữ" })}</option>
          </Select>
          {filtering ? <Button variant="ghost" onClick={() => changeFilter(EMPTY_ORDER_FILTER)}>{copy({ en: "Clear filters", vi: "Xóa bộ lọc" })}</Button> : null}
        </div>
      ) : null}

      {filtering && !found.length ? (
        <EmptyState
          title={copy({ en: "No order matches", vi: "Không có đơn hàng phù hợp" })}
          description={copy({ en: "Change or clear the filters above.", vi: "Hãy đổi hoặc xóa bộ lọc ở trên." })}
        />
      ) : visibleOrders.length ? (
        <DataTable>
          <table className="orders-table w-full text-left text-sm">
            <thead className="bg-slate-100/70 text-[13.5px] font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2.5">{copy({ en: "Order", vi: "Đơn hàng" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Progress", vi: "Tiến độ tuyển" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Region", vi: "Khu vực" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Requirements", vi: "Yêu cầu" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Compensation", vi: "Thu nhập" })}</th>
                <th className="px-3.5 py-2.5">{copy({ en: "Action", vi: "Thao tác" })}</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  progress={progressQuery.data?.find((row) => row.orderId === order.id)}
                  progressLoaded={progressQuery.isSuccess}
                  copy={copy}
                  canEdit={canManageOrders}
                  onOpenLink={(leadId, orderId) => setLinkTarget({ leadId, orderId })}
                />
              ))}
            </tbody>
          </table>
          <PaginationFooter
            page={page}
            pageSize={ORDER_PAGE_SIZE}
            total={found.length}
            isFetching={ordersQuery.isFetching}
            itemLabel={copy({ en: "orders", vi: "đơn hàng" })}
            pageLabel={copy({ en: "Page", vi: "Trang" })}
            previousLabel={copy({ en: "Previous", vi: "Trước" })}
            nextLabel={copy({ en: "Next", vi: "Sau" })}
            onPrevious={() => setPage((current) => Math.max(0, current - 1))}
            onNext={() => setPage((current) => current + 1)}
          />
        </DataTable>
      ) : (
        <EmptyState
          title={<UiText id="orders.catalog.empty.title" />}
          description={<UiText id="orders.catalog.empty.desc" />}
        />
      )}

      {linkTarget ? (
        <JourneyWorkbenchModal
          leadId={linkTarget.leadId}
          orderId={linkTarget.orderId}
          onClose={() => setLinkTarget(null)}
        />
      ) : null}
    </div>
  );
}

function conclusionTone(conclusion: string) {
  if (conclusion === "high_priority") return "success" as const;
  if (conclusion === "conditional") return "warning" as const;
  if (conclusion === "limited") return "neutral" as const;
  return "danger" as const;
}

function OrderRow(props: {
  order: Order;
  progress?: OrderProgress;
  progressLoaded: boolean;
  copy: (value: { en: string; vi: string }) => string;
  canEdit: boolean;
  onOpenLink: (leadId: string, orderId: string) => void;
}) {
  const { order, copy } = props;
  const [expanded, setExpanded] = useState(false);
  const state = orderState(order.state ?? order.status);
  const gender =
    order.genderRequired === "male"
      ? copy({ en: "Men", vi: "Nam" })
      : order.genderRequired === "female"
        ? copy({ en: "Women", vi: "Nữ" })
        : copy({ en: "Men and women", vi: "Nam và nữ" });
  const age = order.ageRange
    ? copy({ en: `${order.ageRange.min}–${order.ageRange.max} years`, vi: `${order.ageRange.min}–${order.ageRange.max} tuổi` })
    : copy({ en: "any age", vi: "không giới hạn tuổi" });
  const height = order.heightMin
    ? copy({ en: `from ${order.heightMin} cm`, vi: `từ ${order.heightMin} cm` })
    : copy({ en: "no height minimum", vi: "không yêu cầu chiều cao" });

  return (
    <>
      <tr className="orders-row border-t border-slate-200 align-top transition-colors hover:bg-indigo-50/60">
        <td className="px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/orders/${order.id}`} className="text-[15px] font-bold text-indigo-600 hover:underline">
              {order.name}
            </Link>
            <Badge tone={state.tone}>{copy(state.label)}</Badge>
          </div>
          <div className="mt-0.5 text-[13px] text-slate-600">
            <span className="font-semibold">{orderCode(order)}</span>
            {order.deadline ? <> · {copy({ en: "deadline", vi: "hạn tuyển" })} {copy(deadlineText(order))}</> : null}
          </div>
          <div className="mt-1 line-clamp-2 max-w-md text-[13px] leading-5 text-slate-500">
            {order.description || copy({ en: "No description provided.", vi: "Chưa có mô tả." })}
          </div>
        </td>
        <td className="px-3.5 py-3">
          {/* Without the numbers, nothing is better than a wrong zero. */}
          {props.progressLoaded ? <OrderProgressSummary progress={props.progress} quantity={order.quantity} /> : <span className="text-slate-500">—</span>}
        </td>
        <td className="px-3.5 py-3">
          <div className="font-medium text-slate-900">{order.region || copy({ en: "No region", vi: "Chưa có khu vực" })}</div>
          <div className="mt-1 text-[13px] text-slate-500">{order.industry || copy({ en: "No industry", vi: "Chưa có ngành" })}</div>
        </td>
        <td className="px-3.5 py-3">
          {order.positions?.length ? (
            <ul className="space-y-1 text-[13px] text-slate-700">
              {order.positions.map((position) => (
                <li key={position.id}>
                  <strong className="text-slate-900">{position.name}</strong> · {position.slots}/{position.quantity} {copy({ en: "slots", vi: "suất" })}
                  {position.state === "open" ? null : ` · ${copy(POSITION_STATES[position.state].label)}`}
                </li>
              ))}
            </ul>
          ) : <><div className="text-slate-900">
            {[gender, age, height].join(" · ")}
          </div>
          <div className="mt-1 text-[13px] text-slate-500">
            {order.experienceRequired ? copy({ en: "Experience required", vi: "Yêu cầu kinh nghiệm" }) : copy({ en: "No experience needed", vi: "Không yêu cầu kinh nghiệm" })}
            {" · "}
            {order.acceptsReturnees === true
              ? copy({ en: "returnees accepted", vi: "nhận lao động đi về" })
              : order.acceptsReturnees === false
                ? copy({ en: "returnees not accepted", vi: "không nhận lao động đi về" })
                : copy({ en: "returnees not set", vi: "chưa đặt lao động đi về" })}
          </div></>}
        </td>
        <td className="px-3.5 py-3 text-slate-900">
          {order.salaryRange || copy({ en: "Not set", vi: "Chưa đặt" })}
        </td>
        <td className="px-3.5 py-3">
          <div className="flex flex-wrap gap-2 xl:flex-nowrap">
            {/* Only an order that recruits can take someone. */}
            {order.state === "open" ? <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className={`inline-flex items-center justify-center min-h-[34px] gap-1.5 whitespace-nowrap rounded-xl border px-3 text-[13px] font-semibold max-md:min-h-[44px] transition-colors ${
                expanded
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/60"
              }`}
            >
              {copy({ en: "Suggested candidates", vi: "Ứng viên gợi ý" })}
              <span aria-hidden="true">{expanded ? "▾" : "▸"}</span>
            </button> : null}
            <Link
              to={`/orders/${order.id}`}
              className="inline-flex items-center min-h-[34px] justify-center whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-700 max-md:min-h-[44px] transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              {props.canEdit ? copy({ en: "View / edit", vi: "Xem / sửa" }) : copy({ en: "View details", vi: "Xem chi tiết" })}
            </Link>
          </div>
        </td>
      </tr>
      {expanded && order.state === "open" ? (
        <tr className="bg-slate-50/70">
          <td colSpan={6} className="px-3.5 py-3">
            <OrderSuggestedCandidates orderId={order.id} copy={copy} onOpenLink={props.onOpenLink} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

function OrderSuggestedCandidates(props: {
  orderId: string;
  copy: (value: { en: string; vi: string }) => string;
  onOpenLink: (leadId: string, orderId: string) => void;
}) {
  const { orderId, copy } = props;
  const query = useOrderSuggestedCandidatesQuery(orderId, 8);
  const candidates = query.data ?? [];

  if (query.isLoading) {
    return <div className="text-sm text-slate-500">{copy({ en: "Ranking candidates…", vi: "Đang xếp hạng ứng viên…" })}</div>;
  }

  if (!candidates.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
        {copy({
          en: "No matching candidates yet. Candidates appear once they have a verified standard form.",
          vi: "Chưa có ứng viên phù hợp. Ứng viên xuất hiện khi đã có form lao động chuẩn được xác minh.",
        })}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-3 text-[13px] font-semibold text-slate-400">
        {copy({ en: `Suggested candidates (${candidates.length})`, vi: `Ứng viên gợi ý (${candidates.length})` })}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {candidates.map((candidate) => (
          <SuggestedCandidateCard
            key={candidate.candidateId}
            candidate={candidate}
            copy={copy}
            onOpen={() => props.onOpenLink(candidate.leadId, orderId)}
          />
        ))}
      </div>
    </div>
  );
}

function SuggestedCandidateCard(props: {
  candidate: OrderSuggestedCandidate;
  copy: (value: { en: string; vi: string }) => string;
  onOpen: () => void;
}) {
  const { candidate, copy } = props;
  const meta = [
    candidate.age ? `${candidate.age}${copy({ en: "y", vi: "t" })}` : null,
    candidate.gender,
    candidate.height ? `${candidate.height}cm` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-xl border bg-white p-4 transition-colors ${
        candidate.isEligible ? "border-slate-200 hover:border-indigo-300" : "border-rose-200/70 bg-rose-50/30"
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-900">{candidate.name}</span>
          <Badge tone={conclusionTone(candidate.conclusion)}>{candidate.matchScore} {copy({ en: "pts", vi: "điểm" })}</Badge>
          {candidate.requiresManagerApproval ? (
            <Badge tone="warning">{copy({ en: "Approval", vi: "Cần duyệt" })}</Badge>
          ) : null}
        </div>
        <div className="mt-1 text-xs text-slate-500">
          {candidate.candidateCode}
          {meta ? ` · ${meta}` : ""}
          {candidate.position ? ` · ${copy({ en: "position", vi: "vị trí" })} ${candidate.position.name}` : ""}
        </div>
        {candidate.leadClassification ? (
          <div className="mt-1 text-xs text-slate-500">{candidate.leadClassification}</div>
        ) : null}
        {!candidate.isEligible && candidate.rejectReason ? (
          <div className="mt-1.5 text-xs text-rose-600">{copy(matchReason(candidate.rejectReason))}</div>
        ) : null}
      </div>
      <button
        type="button"
        onClick={props.onOpen}
        className="inline-flex shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:border-indigo-300 hover:bg-indigo-100"
      >
        {copy({ en: "Open & link", vi: "Mở & ghép" })}
      </button>
    </div>
  );
}
