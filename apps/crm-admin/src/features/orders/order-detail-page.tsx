import { useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Badge, Button, EmptyState, Panel, SectionHeader } from "@social-crm/ui";
import {
  useCommitOrderIntakePendingMutation,
  useCreateOrderMutation,
  useOrderDetailQuery,
  useOrderPeopleQuery,
  useOrderProgressQuery,
  useOrdersQuery,
  usePermissions,
  useUpdateOrderMutation,
  type Order,
} from "@social-crm/api";
import { useI18n } from "@/i18n";
import { UiText } from "@/ui-text/ui-text";
import { OrderActions } from "./order-actions";
import { OrderDocumentsPanel } from "./order-documents-panel";
import { OrderFields } from "./order-fields";
import {
  CRITERIA_SECTIONS,
  EMPTY_ORDER_FORM,
  halfAgeRange,
  newRoundForm,
  ORDER_FORM_KEYS,
  orderPayload,
  orderToForm,
  OVERVIEW_SECTIONS,
  sameFactoryOrders,
  extractedEdits,
  withoutExtracted,
  type OrderFormKey,
  type OrderFormState,
} from "./order-form";
import { OrderHistoryPanel } from "./order-history-panel";
import { OrderIntake } from "./order-intake";
import { OrderApplicants, OrderInterviews } from "./order-people-tabs";
import { OrderProgressSummary } from "./order-progress";
import { OrderPositionsPanel } from "./order-positions-panel";
import { hasPositions } from "./positions";
import { deadlineText, orderCode, orderState } from "./order-status";

const TABS = [
  ["overview", { en: "Overview", vi: "Tổng quan" }],
  ["criteria", { en: "Criteria", vi: "Tiêu chí" }],
  ["people", { en: "Candidates", vi: "Ứng viên" }],
  ["interviews", { en: "Interview schedule", vi: "Lịch phỏng vấn" }],
  ["history", { en: "History", vi: "Lịch sử" }],
] as const;

/** Typed values on top of the saved ones, so a refresh from the server never wipes what is being typed. */
function useOrderForm(saved: OrderFormState) {
  const [edits, setEdits] = useState<Partial<OrderFormState>>({});
  const latest = useRef(edits);
  latest.current = edits;
  const form = useMemo(() => ({ ...saved, ...edits }), [saved, edits]);
  return {
    form,
    edits: latest,
    dirty: ORDER_FORM_KEYS.some((key) => form[key].trim() !== saved[key].trim()),
    change: (key: OrderFormKey, value: string) => setEdits((current) => ({ ...current, [key]: value })),
    setEdits,
  };
}

export function OrderDetailPage() {
  const { orderId } = useParams();
  const [search] = useSearchParams();
  const from = search.get("from");
  const { canManageOrders } = usePermissions();
  const isNew = orderId === "new";
  const query = useOrderDetailQuery(isNew ? from ?? undefined : orderId);

  if (isNew && !canManageOrders) return <Navigate to="/orders" replace />;
  if (isNew && !from) return <NewOrder previous={null} />;
  if (query.isPending) return <SectionHeader title={<UiText id="orders.detail.loading" />} />;
  if (!query.data) return <EmptyState title={<UiText id="orders.detail.not-found.title" />} description={<UiText id="orders.detail.not-found.desc" />} />;
  return isNew ? <NewOrder key={query.data.id} previous={query.data} /> : <ExistingOrder key={query.data.id} order={query.data} />;
}

function BackLink() {
  return (
    <Link to="/orders" className="inline-flex min-h-[34px] items-center rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-700 hover:bg-indigo-50 max-md:min-h-[44px]">
      ← <span className="ml-1"><UiText id="orders.detail.back" /></span>
    </Link>
  );
}

function useFormProblem(form: OrderFormState) {
  const { copy } = useI18n();
  if (!form.name.trim()) return copy({ en: "The order needs a name.", vi: "Đơn hàng cần có tên." });
  if (halfAgeRange(form)) return copy({ en: "Enter both the minimum and the maximum age.", vi: "Hãy nhập cả tuổi tối thiểu và tuổi tối đa." });
  return null;
}

/** A new order, or a new round of `previous`. From a Word file, by hand, or both. */
function NewOrder({ previous }: { previous: Order | null }) {
  const { copy } = useI18n();
  const navigate = useNavigate();
  const orders = useOrdersQuery().data ?? [];
  const start = useMemo(() => (previous ? newRoundForm(previous) : EMPTY_ORDER_FORM), [previous]);
  const { form, edits, change, setEdits } = useOrderForm(start);
  const [pendingId, setPendingId] = useState<string | null>(null);
  // The fields a document filled in, as they were before it.
  const [before, setBefore] = useState<Partial<OrderFormState>>({});
  const [linkedId, setLinkedId] = useState(previous?.id ?? "");
  const create = useCreateOrderMutation();
  const commit = useCommitOrderIntakePendingMutation();
  const pending = create.isPending || commit.isPending;
  const problem = useFormProblem(form);
  const candidates = sameFactoryOrders(orders, form);
  const linked = orders.find((order) => order.id === linkedId) ?? (previous?.id === linkedId ? previous : null);
  // The one it was started from stays in the list, even after the factory is corrected.
  const choices = linked && !candidates.includes(linked) ? [linked, ...candidates] : candidates;

  const save = (status: "draft" | "open") => {
    const payload = { ...orderPayload(form), name: form.name.trim(), status, previousOrderId: linkedId || null };
    const done = { onSuccess: (created: Order) => navigate(`/orders/${created.id}`, { replace: true }) };
    if (pendingId) commit.mutate({ pendingId, payload }, done);
    else create.mutate(payload, done);
  };

  return (
    <div className="space-y-3">
      <BackLink />
      <SectionHeader title={previous ? copy({ en: `New round of ${orderCode(previous)}`, vi: `Tạo đợt tuyển mới từ ${orderCode(previous)}` }) : <UiText id="orders.detail.new-title" />} />
      {previous ? (
        <p className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2.5 text-sm text-indigo-900">
          {copy({
            en: "The factory, the job and the criteria are copied for you to check. Enter the number of people, the dates, the pay and the cost of this round again. Candidates and history stay with the old order.",
            vi: "Nhà máy, công việc và tiêu chí đã được chép sang để bạn rà lại. Hãy nhập mới số lượng, hạn tuyển, ngày phỏng vấn, thu nhập và chi phí của đợt này. Ứng viên và lịch sử vẫn thuộc về đơn cũ.",
          })}
        </p>
      ) : null}
      {previous && hasPositions(previous) ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          {copy({
            en: `The old order had several positions (${previous.positions!.map((position) => position.name).join(", ")}). They are not copied. Save this round as a draft, add the positions on the Criteria tab, then open recruitment.`,
            vi: `Đơn cũ có nhiều vị trí (${previous.positions!.map((position) => position.name).join(", ")}). Các vị trí này không được chép sang. Hãy lưu bản nháp, thêm vị trí ở phần Tiêu chí rồi mới mở tuyển.`,
          })}
        </p>
      ) : null}
      <OrderIntake
        onExtracted={(id, fields) => {
          setPendingId(id);
          const found = extractedEdits(fields);
          setBefore(Object.fromEntries(Object.keys(found).map((key) => [key, edits.current[key as OrderFormKey]])));
          // Reading takes a while: keep what was typed meanwhile.
          setEdits((current) => ({ ...current, ...found }));
        }}
        onCancelled={() => {
          setPendingId(null);
          setEdits((current) => withoutExtracted(current, before));
          setBefore({});
        }}
      />
      {choices.length ? (
        <Panel title={copy({ en: "Is this a new round?", vi: "Đây có phải đợt tuyển mới không?" })} subtitle={copy({ en: "There are already orders for this factory.", vi: "Nhà máy này đã có đơn trước đó trong hệ thống." })}>
          <select
            aria-label={copy({ en: "New round of order", vi: "Đợt mới của đơn" })}
            className="min-h-[36px] w-full max-w-xl rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 max-md:min-h-[44px]"
            value={linkedId}
            onChange={(event) => setLinkedId(event.target.value)}
          >
            <option value="">{copy({ en: "No, a separate order", vi: "Không, đây là đơn riêng" })}</option>
            {choices.map((order) => (
              <option key={order.id} value={order.id}>{copy({ en: "New round of", vi: "Đợt mới của" })} {orderCode(order)} · {order.name}</option>
            ))}
          </select>
        </Panel>
      ) : null}
      <Panel title={copy({ en: "Order details", vi: "Thông tin đơn hàng" })}>
        <OrderFields sections={[...OVERVIEW_SECTIONS, ...CRITERIA_SECTIONS]} form={form} previous={linked ? orderToForm(linked) : null} disabled={false} onChange={change} />
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
          <Button disabled={pending || Boolean(problem)} onClick={() => save("open")}>{copy({ en: "Create and open recruitment", vi: "Tạo đơn và mở tuyển" })}</Button>
          <Button variant="secondary" disabled={pending || Boolean(problem)} onClick={() => save("draft")}>{copy({ en: "Save as draft", vi: "Lưu bản nháp" })}</Button>
          <span className="text-sm text-slate-500">
            {problem ?? copy({
              en: "To recruit, an order needs the factory, region, contact, deadline, number of people and ages.",
              vi: "Để mở tuyển, đơn cần có nhà máy, khu vực, người liên hệ, hạn tuyển, số lượng và độ tuổi.",
            })}
          </span>
        </div>
      </Panel>
    </div>
  );
}

function ExistingOrder({ order }: { order: Order }) {
  const { copy } = useI18n();
  const { canManageOrders } = usePermissions();
  const [search, setSearch] = useSearchParams();
  const tab = TABS.find(([key]) => key === search.get("tab"))?.[0] ?? "overview";
  const orders = useOrdersQuery().data ?? [];
  const progress = useOrderProgressQuery();
  const people = useOrderPeopleQuery(order.id);
  const saved = useMemo(() => orderToForm(order), [order]);
  const { form, dirty, change, setEdits } = useOrderForm(saved);
  const update = useUpdateOrderMutation();
  const problem = useFormProblem(form);
  const mine = progress.data?.find((row) => row.orderId === order.id);
  const previous = orders.find((item) => item.id === order.previousOrderId);
  const later = orders.filter((item) => item.previousOrderId === order.id);
  const state = orderState(order.state ?? order.status);
  const notSet = copy({ en: "Not set", vi: "Chưa đặt" });
  const divided = hasPositions(order);
  const overview = divided ? OVERVIEW_SECTIONS.map((section) => ({ ...section, keys: section.keys.filter((key) => key !== "quantity") })) : OVERVIEW_SECTIONS;
  const facts = [
    [copy({ en: "Deadline", vi: "Hạn tuyển" }), copy(deadlineText(order))],
    [copy({ en: "Interview date", vi: "Ngày phỏng vấn dự kiến" }), order.interviewDate ? order.interviewDate.split("-").reverse().join("/") : notSet],
    [copy({ en: "Contact", vi: "Người phụ trách" }), order.liaison || notSet],
    ...(divided ? [[copy({ en: "Positions", vi: "Vị trí tuyển" }), order.positions!.map((position) => `${position.name} (${position.quantity})`).join(", ")]] : [
    [copy({ en: "Gender", vi: "Giới tính" }), order.genderRequired === "male" ? copy({ en: "Male", vi: "Nam" }) : order.genderRequired === "female" ? copy({ en: "Female", vi: "Nữ" }) : copy({ en: "Both", vi: "Nam và nữ" })],
    [copy({ en: "Age", vi: "Độ tuổi" }), order.ageRange ? `${order.ageRange.min}–${order.ageRange.max} ${copy({ en: "years", vi: "tuổi" })}` : notSet],
    ]),
    [copy({ en: "Salary", vi: "Mức lương" }), order.salaryRange || notSet],
  ];

  const editor = (sections: typeof OVERVIEW_SECTIONS) => (
    <Panel>
      <OrderFields sections={sections} form={form} disabled={!canManageOrders} onChange={change} />
      {canManageOrders ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
          <Button disabled={!dirty || Boolean(problem) || update.isPending} onClick={() => update.mutate({ id: order.id, patch: orderPayload(form, saved) }, { onSuccess: () => setEdits({}) })}>
            {update.isPending ? copy({ en: "Saving...", vi: "Đang lưu..." }) : copy({ en: "Save changes", vi: "Lưu thay đổi" })}
          </Button>
          <Button variant="secondary" disabled={!dirty || update.isPending} onClick={() => setEdits({})}>{copy({ en: "Undo changes", vi: "Bỏ thay đổi" })}</Button>
          <span className="text-sm text-slate-500">{problem ?? (dirty ? copy({ en: "There are unsaved changes.", vi: "Có thay đổi chưa lưu." }) : copy({ en: "No unsaved changes.", vi: "Không có thay đổi chưa lưu." }))}</span>
        </div>
      ) : null}
    </Panel>
  );

  return (
    <div className="space-y-3">
      <BackLink />
      <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-card" data-crm-component="order-summary">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-indigo-600">{orderCode(order)}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="text-2xl font-bold leading-tight text-slate-900">{order.name}</h1>
              <Badge tone={state.tone}>{copy(state.label)}</Badge>
              {!canManageOrders ? <Badge tone="neutral">{copy({ en: "Read only", vi: "Chỉ xem" })}</Badge> : null}
            </div>
            <div className="mt-1 text-sm text-slate-500">{[order.factoryNameLocal, order.industry, order.region].filter(Boolean).join(" · ") || notSet}</div>
            {order.status === "closed" && order.recruitmentStatus === "cancelled" ? (
              <div className="mt-1 text-sm text-slate-500">{copy({ en: "This order was marked as cancelled before.", vi: "Trước đây đơn này được ghi là Đã hủy." })}</div>
            ) : null}
            {previous ? <div className="mt-1 text-sm">{copy({ en: "New round of ", vi: "Đợt mới từ " })}<Link className="font-semibold text-indigo-700 hover:underline" to={`/orders/${previous.id}`}>{orderCode(previous)}</Link></div> : null}
            {later.length ? (
              <div className="mt-1 text-sm">
                {copy({ en: "Later rounds: ", vi: "Đợt tuyển sau: " })}
                {later.map((item, index) => <span key={item.id}>{index ? ", " : ""}<Link className="font-semibold text-indigo-700 hover:underline" to={`/orders/${item.id}`}>{orderCode(item)}</Link></span>)}
              </div>
            ) : null}
          </div>
          {progress.isSuccess ? <OrderProgressSummary progress={mine} quantity={order.quantity} /> : null}
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2.5 border-t border-slate-200 pt-3 md:grid-cols-3 xl:grid-cols-6">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[13px] text-slate-500">{label}</dt>
              <dd className="mt-0.5 break-words text-[15px] font-semibold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
        {canManageOrders ? <div className="mt-3 border-t border-slate-200 pt-3"><OrderActions order={order} unsaved={dirty} activePeople={mine?.active ?? 0} /></div> : null}
      </section>

      <nav aria-label={copy({ en: "Order sections", vi: "Các phần của đơn hàng" })} className="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={tab === key ? "page" : undefined}
            onClick={() => setSearch(key === "overview" ? {} : { tab: key }, { replace: true })}
            className={`-mb-px min-h-[40px] shrink-0 border-b-2 px-3 text-sm font-semibold max-md:min-h-[44px] ${tab === key ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}
          >
            {copy(label)}
          </button>
        ))}
      </nav>

      {tab === "overview" ? <>{editor(overview)}<OrderDocumentsPanel orderId={order.id} canManageOrders={canManageOrders} /></> : null}
      {tab === "criteria" ? (
        <>
          {divided ? null : editor(CRITERIA_SECTIONS)}
          <OrderPositionsPanel
            order={order}
            unsaved={dirty}
            blocked={mine?.active || mine?.slots ? copy({ en: "People are already on this order, so it cannot be divided. Create a new round and add the positions there.", vi: "Đơn này đã có ứng viên hoặc suất đã phân nên không thể chia thành nhiều vị trí. Hãy tạo đợt tuyển mới rồi thêm vị trí ở đợt đó." }) : null}
          />
          {divided ? editor(CRITERIA_SECTIONS.slice(1)) : null}
        </>
      ) : null}
      {tab === "people" || tab === "interviews" ? (
        people.isPending ? <p className="text-sm text-slate-500">{copy({ en: "Loading…", vi: "Đang tải…" })}</p>
          : !people.data ? <p className="text-sm text-rose-700">{copy({ en: "The candidates could not be loaded.", vi: "Không tải được danh sách ứng viên." })}</p>
            : tab === "people" ? <OrderApplicants orderId={order.id} people={people.data} withPositions={divided || people.data.some((person) => person.positionName)} /> : <OrderInterviews people={people.data} />
      ) : null}
      {tab === "history" ? <OrderHistoryPanel orderId={order.id} /> : null}
    </div>
  );
}
