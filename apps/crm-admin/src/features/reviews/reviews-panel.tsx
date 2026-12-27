import { useState } from "react";
import { Badge, Button, Input, Panel, Select } from "@social-crm/ui";
import { usePermissions, useReviewsQuery, useReviewStaffQuery, useSaveReviewMutation, type LeadReview, type ReviewStatus } from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { errorStatus } from "@/app/request-ids";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { useWhen } from "../leads/lead-archive";
import { formatDay, vietnamToday } from "../milestones/milestones";
import { EVIDENCE_NEEDED, ISSUE_EFFECT, REVIEW_STATUSES, reviewForm, reviewFormProblem, reviewStatus, reviewTopic } from "./reviews";

/** Order, documents and cost of one person: not checked, ok, or an issue somebody has to solve. */
export function ReviewsPanel({ leadId, readOnly }: { leadId: string; readOnly: boolean }) {
  const { copy } = useI18n();
  const { canManageRecruitment, canManageDocuments, canManageFinance } = usePermissions();
  const when = useWhen();
  const query = useReviewsQuery(leadId);
  const [editing, setEditing] = useState<LeadReview | null>(null);
  const may = { order: canManageRecruitment, documents: canManageDocuments, cost: canManageFinance };
  const today = vietnamToday();

  return (
    <Panel
      title={copy({ en: "Issues", vi: "Vướng mắc" })}
      subtitle={copy({ en: "Whether each side of this file has been checked, and what still has to be solved.", vi: "Theo dõi từng phần của hồ sơ đã được kiểm tra chưa và còn điều gì cần xử lý." })}
    >
      {query.isError ? <p className="text-sm text-rose-700">{copy({ en: "The checks could not be loaded.", vi: "Không tải được kết quả kiểm tra." })}</p> : null}
      <ul className="divide-y divide-slate-100">
        {(query.data ?? []).map((review) => {
          const status = reviewStatus(review.status);
          const late = review.status === "issue" && Boolean(review.dueOn && review.dueOn < today);
          return (
            <li key={review.topic} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{copy(reviewTopic(review.topic))}</span>
                  <Badge tone={status.tone}>{copy(status)}</Badge>
                </div>
                {review.outdated ? (
                  <p className="mt-1 text-amber-800">{copy({ en: "This was OK before, but the file has changed since. Check it again.", vi: "Phần này từng đạt, nhưng hồ sơ đã thay đổi. Bạn hãy kiểm tra lại." })}</p>
                ) : null}
                {review.reason ? <p className="mt-1 whitespace-pre-wrap break-words text-slate-800">{review.reason}</p> : null}
                {review.status === "issue" ? (
                  <p className={late ? "mt-1 font-semibold text-rose-700" : "mt-1 text-slate-600"}>
                    {[
                      review.assignee ? copy({ en: `Responsible: ${review.assignee}`, vi: `Người phụ trách: ${review.assignee}` }) : copy({ en: "Nobody is responsible", vi: "Chưa có người phụ trách" }),
                      review.dueOn ? (late ? copy({ en: `overdue since ${formatDay(review.dueOn)}`, vi: `đã quá hạn từ ${formatDay(review.dueOn)}` }) : copy({ en: `due ${formatDay(review.dueOn)}`, vi: `hạn xử lý ${formatDay(review.dueOn)}` })) : null
                    ].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                {review.updatedBy ? <p className="mt-1 text-[13px] text-slate-500">{review.updatedBy} · {when(review.updatedAt)}</p> : null}
              </div>
              {may[review.topic] && !readOnly ? (
                <Button variant="secondary" size="sm" onClick={() => setEditing(review)}>{copy({ en: "Record a check", vi: "Ghi kết quả kiểm tra" })}</Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {editing ? <ReviewDialog leadId={leadId} opened={editing} latest={query.data?.find((review) => review.topic === editing.topic) ?? editing} onClose={() => setEditing(null)} /> : null}
    </Panel>
  );
}

function ReviewDialog({ leadId, opened, latest, onClose }: { leadId: string; opened: LeadReview; latest: LeadReview; onClose: () => void }) {
  const { copy } = useI18n();
  const save = useSaveReviewMutation(leadId);
  // Somebody saved first. What was typed stays, and saving again replaces theirs after it was shown.
  const [refused, setRefused] = useState(false);
  const review = refused ? latest : opened;
  const overtaken = refused && latest.revision !== opened.revision;
  const staff = useReviewStaffQuery(review.topic);
  const [form, setForm] = useState(() => reviewForm(review));
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const today = vietnamToday();
  const problem = reviewFormProblem(review, form, today);
  const issue = form.status === "issue";
  const people = staff.data ?? [];

  return (
    <ConfirmationDialog
      open
      title={`${copy({ en: "Check", vi: "Kiểm tra" })}: ${copy(reviewTopic(review.topic))}`}
      description={copy(ISSUE_EFFECT[review.topic])}
      confirmLabel={copy({ en: "Save", vi: "Lưu kết quả" })}
      pendingLabel={copy({ en: "Saving…", vi: "Đang lưu…" })}
      cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
      confirmVariant="primary"
      confirmDisabled={Boolean(problem)}
      warning={overtaken ? `${copy({ en: "Somebody else has just saved this check: ", vi: "Người khác vừa lưu phần kiểm tra này: " })}${[copy(reviewStatus(latest.status)), latest.reason, latest.assignee, latest.updatedBy].filter(Boolean).join(" · ")}. ${copy({ en: "What you typed is still here. Save again to replace theirs.", vi: "Nội dung bạn đã nhập vẫn được giữ. Hãy bấm lưu lần nữa nếu bạn muốn thay thế kết quả đó." })}` : undefined}
      error={save.isError && !overtaken ? getRequestErrorMessage(save.error, { en: "It could not be saved.", vi: "Không lưu được thay đổi." }) : undefined}
      isPending={save.isPending}
      onCancel={onClose}
      onConfirm={() =>
        save.mutate(
          {
            topic: review.topic,
            expectedRevision: review.revision,
            status: form.status,
            reason: form.reason.trim() || null,
            assigneeUserId: issue ? form.assigneeUserId : null,
            dueOn: (issue && form.dueOn) || null
          },
          { onSuccess: onClose, onError: (error) => setRefused(errorStatus(error) === 409) }
        )
      }
    >
      <div className="mt-4 space-y-3 text-left">
        <Select label={copy({ en: "Result", vi: "Kết quả" })} value={form.status} onChange={(e) => set({ status: e.target.value as ReviewStatus })}>
          {REVIEW_STATUSES.map((status) => (
            <option key={status.value} value={status.value} disabled={status.value === "ok" && !review.evidence}>{copy(status)}</option>
          ))}
        </Select>
        {review.evidence ? null : <p className="text-[13px] text-slate-500">{copy(EVIDENCE_NEEDED[review.topic])}</p>}
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-[13px] font-semibold text-slate-600">{issue ? copy({ en: "The issue", vi: "Nội dung vướng mắc" }) : copy({ en: "Note, optional", vi: "Ghi chú (không bắt buộc)" })}</span>
          <textarea
            value={form.reason}
            onChange={(e) => set({ reason: e.target.value })}
            maxLength={500}
            rows={3}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 outline-none hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 max-md:text-base"
          />
        </label>
        {issue ? (
          <>
            <Select label={copy({ en: "Person responsible", vi: "Người phụ trách" })} value={form.assigneeUserId} onChange={(e) => set({ assigneeUserId: e.target.value })}>
              <option value="">{copy({ en: "Choose a person", vi: "Chọn người phụ trách" })}</option>
              {/* Someone who has left the company stays visible until another is chosen. */}
              {form.assigneeUserId && !people.some((person) => person.id === form.assigneeUserId) ? <option value={form.assigneeUserId}>{review.assignee ?? "…"}</option> : null}
              {people.map((person) => <option key={person.id} value={person.id}>{person.username}</option>)}
            </Select>
            <Input label={copy({ en: "Due date, optional", vi: "Hạn xử lý (không bắt buộc)" })} type="date" min={today} value={form.dueOn} onChange={(e) => set({ dueOn: e.target.value })} />
          </>
        ) : null}
        {problem ? <p className="text-[13px] text-amber-800">{copy(problem)}</p> : null}
      </div>
    </ConfirmationDialog>
  );
}
