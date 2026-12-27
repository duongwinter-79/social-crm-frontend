import { useRef, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiClient } from "./client";
import type { CareQuery, ReviewTopic, AiSuggestion, ApplicationRecord, ImportRowDedupStatus, LeadArchiveReason, LeadDossierPatch, LeadWorkFilter, OrderMutationPayload, OrderPositionPayload, PendingEditSessionStatus, UpsertRegionGroupPayload } from "./types";
import { triggerBlobDownload } from "./downloads";
import { useSessionStore } from "./session";

export type BackgroundExtractionStatus = "idle" | "starting" | "running" | "completed" | "timeout" | "failed";

// ── Zalo name enrichment worker (admin) ──────────────────────────────

export function useZaloEnrichmentWorkerStatusQuery(opts: { pollWhileRunning?: boolean } = {}) {
  return useQuery({
    queryKey: ["zalo", "enrichment-worker", "status"],
    queryFn: () => apiClient.getZaloEnrichmentWorkerStatus(),
    refetchInterval: (query) => {
      if (!opts.pollWhileRunning) return false;
      const data = query.state.data as { running?: boolean } | undefined;
      return data?.running ? 2000 : false;
    }
  });
}

export function useTriggerZaloEnrichmentWorkerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.triggerZaloEnrichmentWorker(),
    onSuccess: (status) => {
      queryClient.setQueryData(["zalo", "enrichment-worker", "status"], status);
    },
    meta: { successMessage: { en: "Zalo enrichment worker triggered", vi: "Đã kích hoạt worker làm giàu tên Zalo" } }
  });
}

// ── AI extraction worker (admin) ──────────────────────────────────────

export function useAiExtractionWorkerStatusQuery(opts: { pollWhileRunning?: boolean } = {}) {
  return useQuery({
    queryKey: ["ai-extraction", "worker", "status"],
    queryFn: () => apiClient.getAiExtractionWorkerStatus(),
    refetchInterval: (query) => {
      if (!opts.pollWhileRunning) return false;
      const data = query.state.data as { running?: boolean } | undefined;
      return data?.running ? 2000 : false;
    }
  });
}

export function useTriggerAiExtractionWorkerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.triggerAiExtractionWorker(),
    onSuccess: (status) => {
      queryClient.setQueryData(["ai-extraction", "worker", "status"], status);
    },
    meta: { successMessage: { en: "AI worker triggered", vi: "Đã kích hoạt worker AI" } }
  });
}

// ── Bulk import (xlsx) ────────────────────────────────────────────────

export function useImportBatchesQuery(params: { limit?: number; offset?: number } = {}) {
  return useQuery({
    queryKey: ["imports", "batches", params],
    queryFn: () => apiClient.listImportBatches(params)
  });
}

export function useImportBatchQuery(id: string | undefined, opts: { pollWhileActive?: boolean } = {}) {
  return useQuery({
    queryKey: ["imports", "batch", id],
    queryFn: () => apiClient.getImportBatch(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      if (!opts.pollWhileActive) return false;
      const data = query.state.data as
        | { status?: string; aiPending?: number }
        | undefined;
      // Keep polling while:
      //   1. The apply phase is running (`status === "applying"`), OR
      //   2. The apply phase finished but the AI worker is still chewing
      //      through imported free text (`aiPending > 0`).
      if (data?.status === "applying") return 2000;
      if ((data?.aiPending ?? 0) > 0) return 5000;
      return false;
    }
  });
}

export function useImportBatchRowsQuery(
  id: string | undefined,
  params: { limit?: number; offset?: number; dedupStatus?: ImportRowDedupStatus } = {}
) {
  return useQuery({
    queryKey: ["imports", "batch", id, "rows", params],
    queryFn: () => apiClient.listImportBatchRows(id as string, params),
    enabled: Boolean(id)
  });
}

export function usePreviewLeadsImportMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => apiClient.previewLeadsImport(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["imports", "batches"] });
    },
    meta: { successMessage: { en: "Preview ready", vi: "Xem trước sẵn sàng" } }
  });
}

export function useApplyImportBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.applyImportBatch(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["imports", "batches"] });
      queryClient.invalidateQueries({ queryKey: ["imports", "batch", id] });
    },
    meta: { successMessage: { en: "Import started", vi: "Đã bắt đầu nhập dữ liệu" } }
  });
}

// Notes extraction — operator-triggered preview + apply gate.
export function useImportNotesSuggestionsQuery(
  id: string | undefined,
  opts: { pollWhileEmpty?: boolean } = {}
) {
  return useQuery({
    queryKey: ["imports", "batch", id, "notes-suggestions"],
    queryFn: () => apiClient.listImportNotesSuggestions(id as string),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      if (!opts.pollWhileEmpty) return false;
      const data = query.state.data as unknown[] | undefined;
      // The extract endpoint is async — poll until suggestions actually
      // appear, then stop. Caller flips `pollWhileEmpty` true on click.
      return data && data.length > 0 ? false : 2000;
    }
  });
}

export function useTriggerImportNotesExtractionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.triggerImportNotesExtraction(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["imports", "batch", id, "notes-suggestions"] });
    },
    meta: { successMessage: { en: "Notes extraction started", vi: "Đã bắt đầu trích xuất ghi chú" } }
  });
}

export function useApplyImportNotesSuggestionsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: string;
      selections: Array<{ leadId: string; fieldNames: string[] }>;
    }) => apiClient.applyImportNotesSuggestions(args.id, args.selections),
    onSuccess: (_data, args) => {
      queryClient.invalidateQueries({ queryKey: ["imports", "batch", args.id, "notes-suggestions"] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    meta: { successMessage: { en: "Suggestions applied", vi: "Đã áp dụng gợi ý AI" } }
  });
}

export function useCancelImportBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.cancelImportBatch(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["imports", "batches"] });
      queryClient.invalidateQueries({ queryKey: ["imports", "batch", id] });
    },
    meta: { successMessage: { en: "Import cancelled", vi: "Đã huỷ nhập dữ liệu" } }
  });
}

export function useResyncImportBatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.resyncImportBatch(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["imports", "batches"] });
      // Prefix-invalidates the batch summary AND its staged rows.
      queryClient.invalidateQueries({ queryKey: ["imports", "batch", id] });
    },
    meta: { successMessage: { en: "Re-checked against latest data", vi: "Đã đối chiếu với dữ liệu mới nhất" } }
  });
}

export function useDashboardStatsQuery() {
  return useQuery({
    queryKey: ["dashboard", "stats"],
    queryFn: () => apiClient.getDashboardStats()
  });
}

export function useDashboardIntakeQuery(days: number) {
  return useQuery({
    queryKey: ["dashboard", "intake", days],
    queryFn: () => apiClient.getDashboardIntake(days),
    placeholderData: (previous) => previous
  });
}

export function useOpenExcelMutation() {
  return useMutation({ mutationFn: (file: File) => apiClient.openExcelFile(file) });
}

export function usePreviewExcelMutation() {
  return useMutation({ mutationFn: (payload: Parameters<typeof apiClient.previewExcelImport>[0]) => apiClient.previewExcelImport(payload) });
}

export function useExcelImportQuery(id: string | null) {
  return useQuery({ queryKey: ["excel-import", id], queryFn: () => apiClient.getExcelImport(id!), enabled: Boolean(id), retry: false });
}

export function useExcelImportRowsQuery(id: string, params: { offset: number; limit: number; only?: "ready" | "problem" }) {
  return useQuery({
    queryKey: ["excel-import", id, "rows", params],
    queryFn: () => apiClient.getExcelImportRows(id, params),
    placeholderData: (previous) => previous
  });
}

export function useApplyExcelImportMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.applyExcelImport(id),
    onSettled: () => {
      for (const key of ["excel-import", "leads", "pipeline", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
    }
  });
}

export function useHealthQuery() {
  return useQuery({
    queryKey: ["health"],
    queryFn: () => apiClient.getHealth(),
    refetchInterval: 30000
  });
}

export function useLeadsQuery(params: {
  offset: number;
  limit: number;
  source?: string;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  hidePlaceholderNames?: boolean;
  awaitingSignature?: boolean;
  archived?: boolean;
  archivedReason?: string;
} & LeadWorkFilter) {
  return useQuery({
    queryKey: ["leads", params],
    queryFn: () => apiClient.listLeads(params),
    refetchInterval: 60000
  });
}

export function useLeadDetailQuery(id?: string) {
  return useQuery({
    queryKey: ["lead", id],
    queryFn: () => apiClient.getLead(id as string),
    enabled: Boolean(id)
  });
}

export function useLeadTransitionsQuery(id?: string) {
  return useQuery({
    queryKey: ["lead", id, "transitions"],
    queryFn: () => apiClient.getLeadTransitions(id as string),
    enabled: Boolean(id)
  });
}

export function useLeadQualificationQuery(leadId?: string) {
  return useQuery({
    queryKey: ["lead", leadId, "qualification"],
    queryFn: () => apiClient.getLeadQualification(leadId as string),
    enabled: Boolean(leadId)
  });
}

export function useLeadAiSuggestionsQuery(leadId?: string) {
  return useQuery({
    queryKey: ["lead", leadId, "ai-suggestions"],
    queryFn: () => apiClient.getLeadAiSuggestions(leadId as string),
    enabled: Boolean(leadId)
  });
}

export function useDismissLeadAiSuggestionMutation(leadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fieldName: string) => apiClient.dismissLeadAiSuggestion(leadId, fieldName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead", leadId, "ai-suggestions"] });
    },
    meta: { successMessage: { en: "Suggestion dismissed", vi: "Đã bỏ gợi ý" } }
  });
}

/**
 * Lead-stage order suggestions — top-N orders ranked by the triage engine.
 * Available immediately at screening stage; does not require a candidate.
 */
export function useLeadOrderSuggestionsQuery(leadId?: string, limit = 5) {
  return useQuery({
    queryKey: ["lead", leadId, "order-suggestions", limit],
    queryFn: () => apiClient.suggestOrdersForLead(leadId as string, { limit }),
    enabled: Boolean(leadId)
  });
}

export function useOrderSuggestedCandidatesQuery(orderId?: string, limit = 10) {
  return useQuery({
    queryKey: ["order", orderId, "suggested-candidates", limit],
    queryFn: () => apiClient.suggestCandidatesForOrder(orderId as string, { limit }),
    enabled: Boolean(orderId)
  });
}

export function useLeadThreadsQuery(leadId?: string, params: { offset: number; limit: number; channel?: string; analyzeStatus?: string; search?: string } = { offset: 0, limit: 20 }) {
  return useQuery({
    queryKey: ["threads", "lead", leadId, params],
    queryFn: () => apiClient.listLeadThreads(leadId as string, params),
    enabled: Boolean(leadId)
  });
}

export function useThreadMessagesQuery(threadId?: string, params: { offset: number; limit: number; direction?: string; type?: string } = { offset: 0, limit: 50 }) {
  return useQuery({
    queryKey: ["threads", threadId, "messages", params],
    queryFn: () => apiClient.listThreadMessages(threadId as string, params),
    enabled: Boolean(threadId)
  });
}

export function useOrdersQuery() {
  return useQuery({
    queryKey: ["orders"],
    queryFn: () => apiClient.listOrders()
  });
}

export function useOrderProgressQuery() {
  return useQuery({
    // Under "orders", so whatever refreshes the orders refreshes this too.
    queryKey: ["orders", "progress"],
    queryFn: () => apiClient.listOrderProgress()
  });
}

export function useNotificationsQuery() {
  // Per person: what someone may see depends on their role.
  const username = useSessionStore((state) => state.user?.username);
  return useQuery({
    queryKey: ["notifications", username],
    queryFn: () => apiClient.getNotifications(),
    refetchInterval: 60_000
  });
}

export function useOrderDetailQuery(id?: string) {
  return useQuery({
    queryKey: ["order", id],
    queryFn: () => apiClient.getOrder(id as string),
    enabled: Boolean(id)
  });
}

export function useOrderPeopleQuery(id: string) {
  return useQuery({ queryKey: ["order", id, "people"], queryFn: () => apiClient.listOrderPeople(id) });
}

export function useOrderReservesQuery(id: string) {
  return useQuery({ queryKey: ["order", id, "reserves"], queryFn: () => apiClient.listOrderReserves(id) });
}

export function useOrderHistoryQuery(id: string) {
  return useInfiniteQuery({
    queryKey: ["order", id, "history"],
    queryFn: ({ pageParam }) => apiClient.getOrderHistory(id, { offset: pageParam, limit: 20 }),
    initialPageParam: 0,
    getNextPageParam: nextOffset
  });
}

/** Where the next page starts, or undefined after the last one. */
export function nextOffset(last: { data: unknown[]; total: number }, pages: { data: unknown[] }[]) {
  const shown = pages.reduce((sum, page) => sum + page.data.length, 0);
  return last.data.length && shown < last.total ? shown : undefined;
}

export function useApplicationsQuery(
  params: { offset: number; limit: number; leadId?: string; candidateId?: string; orderId?: string; status?: string },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["applications", params],
    queryFn: () => apiClient.listApplications(params),
    enabled: options?.enabled ?? true,
  });
}

export function useApplicationDetailQuery(id?: string) {
  return useQuery({
    queryKey: ["application", id],
    queryFn: () => apiClient.getApplication(id as string),
    enabled: Boolean(id)
  });
}

export function useCandidateByLeadQuery(leadId?: string) {
  return useQuery({
    queryKey: ["candidate", "by-lead", leadId],
    queryFn: () => apiClient.getCandidateByLead(leadId as string),
    enabled: Boolean(leadId)
  });
}

export function useCandidatesQuery(params: { offset: number; limit: number; leadId?: string; lifecycleStatus?: string; search?: string }) {
  return useQuery({
    queryKey: ["candidates", params],
    queryFn: () => apiClient.listCandidates(params)
  });
}

export function useDocumentsQuery(params: { offset: number; limit: number; leadId?: string; candidateId?: string; orderId?: string; docType?: string; status?: string }) {
  return useQuery({
    queryKey: ["documents", params],
    queryFn: () => apiClient.listDocuments(params)
  });
}

export function useOrderDocumentsQuery(orderId?: string, params: { offset?: number; limit?: number } = {}) {
  const offset = params.offset ?? 0;
  const limit = params.limit ?? 20;
  return useQuery({
    queryKey: ["documents", "order", orderId, { offset, limit }],
    queryFn: () => apiClient.listDocuments({ offset, limit, orderId: orderId as string }),
    enabled: Boolean(orderId),
  });
}

export function useLeadDocumentChecklistQuery(leadId?: string) {
  return useQuery({
    queryKey: ["documents", "lead-checklist", leadId],
    queryFn: () => apiClient.getLeadDocumentChecklist(leadId as string),
    enabled: Boolean(leadId)
  });
}

export function useCandidateDocumentChecklistQuery(candidateId?: string) {
  return useQuery({
    queryKey: ["documents", "candidate-checklist", candidateId],
    queryFn: () => apiClient.getCandidateDocumentChecklist(candidateId as string),
    enabled: Boolean(candidateId)
  });
}

export function useFormStandardRegisterQuery(
  params: { offset: number; limit: number; status?: string; search?: string; leadId?: string } | undefined,
  options?: { enabled?: boolean },
) {
  const safeParams = params ?? { offset: 0, limit: 25 };
  return useQuery({
    queryKey: ["documents", "form-standard-register", safeParams],
    queryFn: () => apiClient.getFormStandardRegister(safeParams),
    enabled: options?.enabled ?? true,
  });
}

/** Only for those who may see costs. */
export function useCostsQuery(leadId: string) {
  return useQuery({ queryKey: ["costs", leadId], queryFn: () => apiClient.listCosts(leadId) });
}

export function useRegionGroupsQuery() {
  return useQuery({
    queryKey: ["region-groups"],
    queryFn: () => apiClient.listRegionGroups()
  });
}

export function useRegionGroupProvincesQuery() {
  return useQuery({
    queryKey: ["region-groups", "provinces"],
    queryFn: () => apiClient.listRegionGroupProvinces(),
    staleTime: Infinity
  });
}

export function usePipelineQuery(params: { offset: number; limit: number; stage?: string; search?: string }) {
  return useQuery({
    queryKey: ["pipeline", params],
    queryFn: () => apiClient.getPipeline(params)
  });
}

export function useUsersQuery(params: { offset: number; limit: number; search?: string; role?: string; isActive?: boolean }) {
  return useQuery({
    queryKey: ["users", params],
    queryFn: () => apiClient.listUsers(params)
  });
}

export function useUserDetailQuery(id?: string) {
  return useQuery({
    queryKey: ["users", id],
    queryFn: () => apiClient.getUser(id as string),
    enabled: Boolean(id)
  });
}

export function useAdminSystemStatusQuery() {
  return useQuery({
    queryKey: ["admin", "system-status"],
    queryFn: () => apiClient.getAdminSystemStatus()
  });
}

export function useUiTextOverridesQuery() {
  return useQuery({
    queryKey: ["ui-text", "overrides"],
    queryFn: () => apiClient.getUiTextOverrides(),
    staleTime: 5 * 60 * 1000
  });
}

export function useAdminUiTextOverridesQuery(params: { search?: string; screen?: string; slot?: string; status?: string } = {}) {
  return useQuery({
    queryKey: ["admin", "ui-text", params],
    queryFn: () => apiClient.listAdminUiTextOverrides(params)
  });
}

export function useUpdateUiTextOverrideMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, patch }: { key: string; patch: Parameters<typeof apiClient.updateAdminUiTextOverride>[1] }) =>
      apiClient.updateAdminUiTextOverride(key, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ui-text", "overrides"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "ui-text"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    meta: { successMessage: { en: "UI text override saved", vi: "Đã lưu nội dung giao diện" } }
  });
}

export function useResetUiTextOverrideMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => apiClient.resetAdminUiTextOverride(key),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ui-text", "overrides"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "ui-text"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    meta: { successMessage: { en: "UI text override reset", vi: "Đã đặt lại nội dung giao diện" } }
  });
}

export function useAdminUiTemplatesQuery() {
  return useQuery({
    queryKey: ["admin", "ui-templates"],
    queryFn: () => apiClient.listAdminUiTemplates()
  });
}

function invalidateUiTemplateQueries(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ["admin", "ui-templates"] });
  queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
}

export function useCreateUiTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Parameters<typeof apiClient.createAdminUiTemplate>[0]) => apiClient.createAdminUiTemplate(payload),
    onSuccess: () => invalidateUiTemplateQueries(queryClient),
    meta: { successMessage: { en: "Template created", vi: "Đã tạo mẫu giao diện" } }
  });
}

export function useUpdateUiTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Parameters<typeof apiClient.updateAdminUiTemplate>[1] }) =>
      apiClient.updateAdminUiTemplate(id, patch),
    onSuccess: () => invalidateUiTemplateQueries(queryClient),
    meta: { successMessage: { en: "Template saved", vi: "Đã lưu mẫu giao diện" } }
  });
}

export function useActivateUiTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.activateAdminUiTemplate(id),
    onSuccess: () => invalidateUiTemplateQueries(queryClient),
    meta: { successMessage: { en: "Template is now live for all users", vi: "Mẫu giao diện đã áp dụng cho tất cả người dùng" } }
  });
}

export function useDeactivateUiTemplatesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.deactivateAdminUiTemplates(),
    onSuccess: () => invalidateUiTemplateQueries(queryClient),
    meta: { successMessage: { en: "Switched back to the default look", vi: "Đã chuyển về giao diện mặc định" } }
  });
}

export function useDeleteUiTemplateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.deleteAdminUiTemplate(id),
    onSuccess: () => invalidateUiTemplateQueries(queryClient),
    meta: { successMessage: { en: "Template deleted", vi: "Đã xóa mẫu giao diện" } }
  });
}

export function useAdminAuditLogsQuery(params: { limit: number; action?: string; targetType?: string }) {
  return useQuery({
    queryKey: ["admin", "audit-logs", params],
    queryFn: () => apiClient.listAdminAuditLogs(params)
  });
}

export function useAdminSessionsQuery(params: { limit: number; includeRevoked?: boolean }) {
  return useQuery({
    queryKey: ["admin", "sessions", params],
    queryFn: () => apiClient.listAdminSessions(params)
  });
}

export function useSuggestedOrdersQuery(candidateId?: string) {
  return useQuery({
    queryKey: ["matching", "suggest", candidateId],
    queryFn: () => apiClient.suggestOrders(candidateId as string),
    enabled: Boolean(candidateId)
  });
}

/** A changed person may need the form confirmed again, which the documents and the checks show. */
function refreshChecks(queryClient: QueryClient) {
  for (const key of ["documents", "reviews", "departure-check"]) void queryClient.invalidateQueries({ queryKey: [key] });
}

export function useUpdateLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) => apiClient.updateLead(id, patch),
    onSuccess: (lead) => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.setQueryData(["lead", lead.id], lead);
      queryClient.invalidateQueries({ queryKey: ["lead", lead.id, "transitions"] });
      refreshChecks(queryClient);
    },
    meta: { successMessage: { en: "Lead updated", vi: "Đã cập nhật ứng viên" } }
  });
}

/**
 * Move a lead to a new pipeline status via the dedicated transition action
 * (POST /leads/:id/transition), gated server-side by the
 * transition_lead_status permission — separate from useUpdateLeadMutation's
 * field-only PATCH.
 */
export function useTransitionLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, disqualifiedReason }: { id: string; status: string; disqualifiedReason?: string }) =>
      apiClient.transitionLead(id, { status, disqualifiedReason }),
    onSuccess: (lead) => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.setQueryData(["lead", lead.id], lead);
      queryClient.invalidateQueries({ queryKey: ["lead", lead.id, "transitions"] });
    },
    meta: { successMessage: { en: "Lead status updated", vi: "Đã cập nhật trạng thái ứng viên" } }
  });
}

export function useRestoreLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.restoreLead(id),
    onSuccess: (lead) => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.setQueryData(["lead", lead.id], lead);
      queryClient.invalidateQueries({ queryKey: ["lead", lead.id, "transitions"] });
    },
    meta: { successMessage: { en: "Lead restored", vi: "Đã khôi phục ứng viên" } }
  });
}

export function useQuickAddLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { fullName: string; phone: string; leadSource: string }) => apiClient.quickAddLead(payload),
    onSuccess: ({ existed }) => {
      if (existed) return;
      for (const key of ["leads", "pipeline", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
    }
  });
}

export function useLeadHistoryQuery(leadId: string, limit: number) {
  return useQuery({
    queryKey: ["lead", leadId, "history", limit],
    queryFn: () => apiClient.getLeadHistory(leadId, { offset: 0, limit }),
    enabled: Boolean(leadId),
    placeholderData: (previous, query) => (query?.queryKey[1] === leadId ? previous : undefined)
  });
}

function useLeadWorkMutation<T>(run: (variables: T) => Promise<unknown>, successMessage: { en: string; vi: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    // Also after a refusal: the usual reason is that someone else did it first.
    onSettled: () => {
      for (const key of ["lead", "leads", "pipeline", "dashboard", "departure-check"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
    meta: { successMessage }
  });
}

export function useLeadPauseMutation() {
  return useLeadWorkMutation(
    ({ id, action, reason }: { id: string; action: "pause" | "resume"; reason: string }) => apiClient.pauseLead(id, action, reason),
    { en: "Record updated", vi: "Đã cập nhật hồ sơ" }
  );
}

/** A `null` reason removes the mark. */
export function useLeadPriorityMutation() {
  return useLeadWorkMutation(
    ({ id, reason }: { id: string; reason: string | null }) => apiClient.prioritizeLead(id, reason),
    { en: "Priority saved", vi: "Đã lưu mức ưu tiên" }
  );
}

export function useLeadNotesQuery(leadId: string) {
  return useQuery({ queryKey: ["lead", leadId, "notes"], queryFn: () => apiClient.listLeadNotes(leadId), enabled: Boolean(leadId) });
}

export function useAddLeadNoteMutation(leadId: string) {
  return useLeadWorkMutation(
    (payload: { requestId: string; text: string }) => apiClient.addLeadNote(leadId, payload),
    { en: "Note saved", vi: "Đã lưu ghi chú" }
  );
}

export function useSavedOrdersQuery(leadId: string) {
  return useQuery({ queryKey: ["lead", leadId, "saved-orders"], queryFn: () => apiClient.listSavedOrders(leadId), enabled: Boolean(leadId) });
}

export function useSaveOrderMutation(leadId: string) {
  return useLeadWorkMutation(
    ({ orderId, saved }: { orderId: string; saved: boolean }) => apiClient.setSavedOrder(leadId, orderId, saved),
    { en: "Orders of interest updated", vi: "Đã cập nhật đơn quan tâm" }
  );
}

export function usePositionChoicesQuery(leadId: string, enabled = true) {
  return useQuery({ queryKey: ["lead", leadId, "position-choices"], queryFn: () => apiClient.listPositionChoices(leadId), enabled: enabled && Boolean(leadId) });
}

export function useSavePositionChoiceMutation(leadId: string) {
  return useApplicationCommand(
    ({ orderId, ...payload }: { orderId: string; workerPositionId?: string | null; factoryPositionId?: string | null }) => apiClient.savePositionChoice(leadId, orderId, payload),
    { en: "Choice saved", vi: "Đã lưu vị trí được chọn" }
  );
}

export function useReservesQuery(leadId: string) {
  return useQuery({ queryKey: ["lead", leadId, "reserves"], queryFn: () => apiClient.listReserves(leadId), enabled: Boolean(leadId) });
}

export function useSetReserveMutation() {
  return useApplicationCommand(
    ({ leadId, orderId, registered }: { leadId: string; orderId: string; registered: boolean }) => apiClient.setReserve(leadId, orderId, registered),
    { en: "Reserve list updated", vi: "Đã cập nhật danh sách dự bị" }
  );
}

export function useDocumentVersionsQuery(documentId?: string) {
  return useQuery({
    queryKey: ["document", documentId, "versions"],
    queryFn: () => apiClient.listDocumentVersions(documentId as string),
    enabled: Boolean(documentId)
  });
}

// Archiving moves a lead in or out of nearly every list, so all of them are read again.
export function useArchiveLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string; reason: LeadArchiveReason; note: string; duplicateOfId?: string }) =>
      apiClient.archiveLead(id, payload),
    onSuccess: () => queryClient.invalidateQueries(),
    meta: { successMessage: { en: "Lead archived", vi: "Đã lưu trữ hồ sơ" } }
  });
}

/** Admin only: records with the same phone, and those already merged into this one. */
export function useLeadDuplicatesQuery(id: string, enabled: boolean) {
  return useQuery({ queryKey: ["lead", id, "duplicates"], queryFn: () => apiClient.getLeadDuplicates(id), enabled: enabled && Boolean(id) });
}

export function useMergeLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: { id: string; duplicateId: string; note: string }) => apiClient.mergeLead(id, payload),
    onSuccess: () => queryClient.invalidateQueries(),
    meta: { successMessage: { en: "Records merged", vi: "Đã gộp hồ sơ" } }
  });
}

export function useUnarchiveLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => apiClient.unarchiveLead(id, { note }),
    onSuccess: () => queryClient.invalidateQueries(),
    meta: { successMessage: { en: "Lead restored", vi: "Đã khôi phục hồ sơ" } }
  });
}

export function useUpdateLeadQualificationMutation(leadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Record<string, unknown>) => apiClient.updateLeadQualification(leadId, patch),
    onSuccess: (lead) => {
      queryClient.setQueryData(["lead", lead.id], lead);
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId, "qualification"] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId, "ai-suggestions"] });
      refreshChecks(queryClient);
    },
    meta: { successMessage: { en: "Qualification saved", vi: "Đã lưu thông tin đánh giá" } }
  });
}

/** FORM CHUẨN status: required fields still unverified + export / signature state. */
export function useFormStandardReadinessQuery(leadId?: string) {
  return useQuery({
    queryKey: ["lead", leadId, "form-standard-readiness"],
    queryFn: () => apiClient.getFormStandardReadiness(leadId as string),
    enabled: Boolean(leadId)
  });
}

/** Direct dossier edit from the FORM CHUẨN entry screen. */
export function useUpdateLeadDossierMutation(leadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: LeadDossierPatch) => apiClient.updateLeadDossier(leadId, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidate", "by-lead", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId, "form-standard-readiness"] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId, "transitions"] });
      refreshChecks(queryClient);
    },
    meta: { successMessage: { en: "Form saved", vi: "Đã lưu hồ sơ" } }
  });
}

/** Download FORM CHUẨN under the given file name (or the server's); refreshes the export / awaiting-signature state after. */
export function useExportFormStandardMutation(leadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    /** `filename` (with .docx) overrides the server's suggested name. */
    mutationFn: async (filename?: string) => {
      const exported = await apiClient.exportFormStandardDocx(leadId);
      const name = filename || exported.filename;
      triggerBlobDownload(exported.blob, name);
      return name;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lead", leadId, "form-standard-readiness"] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    meta: { successMessage: { en: "FORM CHUẨN exported", vi: "Đã xuất FORM CHUẨN" } }
  });
}

export function useAiQueryMutation() {
  return useMutation({
    mutationFn: ({ threadId, prompt }: { threadId: string; prompt: string }) => apiClient.queryThread(threadId, prompt)
  });
}

export function useProcessThreadExtractionMutation() {
  const queryClient = useQueryClient();
  const pollRef = useRef<number | null>(null);
  const [backgroundStatus, setBackgroundStatus] = useState<BackgroundExtractionStatus>("idle");

  const clearPoll = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const mutation = useMutation({
    mutationFn: (args: {
      leadId: string;
      threadId: string;
      maxBatches?: number;
      scanMode?: "new_only" | "include_scanned";
    }) => apiClient.processThreadExtraction(args),
    onMutate: () => {
      clearPoll();
      setBackgroundStatus("starting");
    },
    onSuccess: (_data, vars) => {
      const suggestionsKey = ["lead", vars.leadId, "ai-suggestions"];
      const leadKey = ["lead", vars.leadId];
      const startCount =
        queryClient.getQueryData<AiSuggestion[]>(suggestionsKey)?.length ?? 0;
      const startLead = queryClient.getQueryData<any>(leadKey);
      const startThread = startLead?.threads?.find?.((thread: any) => thread.id === vars.threadId);
      const startLastAiExtractedAt = startThread?.lastAiExtractedAt ?? null;

      let elapsed = 0;
      const intervalMs = 3000;
      const timeoutMs = 60000;
      setBackgroundStatus("running");

      pollRef.current = window.setInterval(async () => {
        elapsed += intervalMs;

        try {
          const [suggestions, lead] = await Promise.all([
            apiClient.getLeadAiSuggestions(vars.leadId),
            apiClient.getLead(vars.leadId)
          ]);

          queryClient.setQueryData(suggestionsKey, suggestions);
          queryClient.setQueryData(leadKey, lead);

          const nextThread = lead.threads?.find((thread) => thread.id === vars.threadId);
          const nextCount = suggestions.length;
          const nextLastAiExtractedAt = nextThread?.lastAiExtractedAt ?? null;
          const analyzeStatus = nextThread?.analyzeStatus ?? null;
          const finished =
            nextCount !== startCount ||
            (nextLastAiExtractedAt && nextLastAiExtractedAt !== startLastAiExtractedAt) ||
            (analyzeStatus && analyzeStatus !== "analyzing");

          if (finished || elapsed >= timeoutMs) {
            clearPoll();
            setBackgroundStatus(finished ? "completed" : "timeout");
            queryClient.invalidateQueries({ queryKey: ["lead", vars.leadId, "qualification"] });
            queryClient.invalidateQueries({ queryKey: ["lead", vars.leadId, "transitions"] });
            queryClient.invalidateQueries({ queryKey: ["lead", vars.leadId, "order-suggestions"] });
            queryClient.invalidateQueries({ queryKey: ["thread", vars.threadId, "messages"] });
            queryClient.invalidateQueries({ queryKey: ["leads"] });
          }
        } catch {
          if (elapsed >= timeoutMs) {
            clearPoll();
            setBackgroundStatus("failed");
          }
        }
      }, intervalMs);
    },
    onError: () => {
      clearPoll();
      setBackgroundStatus("failed");
    },
    meta: { successMessage: { en: "AI extraction started", vi: "Đã bắt đầu trích xuất AI" } }
  });

  return {
    ...mutation,
    backgroundStatus,
    resetBackgroundStatus: () => {
      clearPoll();
      setBackgroundStatus("idle");
    }
  };
}

export function useMatchingEvaluationMutation() {
  return useMutation({
    mutationFn: ({ leadId, orderId }: { leadId: string; orderId: string }) => apiClient.evaluateLeadTriage(leadId, orderId)
  });
}

/** How this person measures up to this order now, with the exceptions that hold. Asked again for every choice. */
export function useAssessmentQuery(leadId: string, orderId?: string) {
  return useQuery({
    queryKey: ["candidate", "assessment", leadId, orderId],
    queryFn: () => apiClient.assessCandidate(leadId, orderId!),
    enabled: Boolean(leadId && orderId),
    staleTime: 0
  });
}

export function useRequestedOrdersQuery(leadId: string) {
  return useQuery({ queryKey: ["candidate", "requested-orders", leadId], queryFn: () => apiClient.listRequestedOrders(leadId), enabled: Boolean(leadId) });
}

export function useRequestExceptionsMutation() {
  return useApplicationCommand((payload: Parameters<typeof apiClient.requestExceptions>[0]) => apiClient.requestExceptions(payload), {
    en: "Exception requested",
    vi: "Đã gửi đề xuất ngoại lệ"
  });
}

export function useExceptionStepMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.stepException>[1]) => apiClient.stepException(id, payload),
    { en: "Exception updated", vi: "Đã cập nhật ngoại lệ" }
  );
}

export function useCreateOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: OrderMutationPayload & { name: string }) => apiClient.createOrder(payload),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.setQueryData(["order", order.id], order);
    },
    meta: { successMessage: { en: "Order created", vi: "Đã tạo đơn hàng" } }
  });
}

export function useUpdateOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: OrderMutationPayload }) => apiClient.updateOrder(id, patch),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.setQueryData(["order", order.id], order);
      // Its criteria and number also decide what the people on it show.
      for (const key of [["order", order.id, "history"], ["order", order.id, "people"], ["applications"], ["candidate", "assessment"]]) void queryClient.invalidateQueries({ queryKey: key });
    },
    meta: { successMessage: { en: "Order updated", vi: "Đã cập nhật đơn hàng" } }
  });
}

/** Adds, changes or removes one position. All of them answer with the whole order. */
export function useOrderPositionMutation(orderId: string) {
  return useApplicationCommand(
    (change: { positionId?: string; payload: OrderPositionPayload } | { positionId: string; remove: true }) =>
      "remove" in change ? apiClient.removeOrderPosition(orderId, change.positionId)
        : change.positionId ? apiClient.updateOrderPosition(orderId, change.positionId, change.payload)
          : apiClient.addOrderPosition(orderId, change.payload),
    { en: "Positions updated", vi: "Đã cập nhật vị trí tuyển" }
  );
}

/** Order-document intake step 1: stage the uploaded file, no side effects yet. */
export function useStageOrderIntakeDocumentMutation() {
  return useMutation({
    mutationFn: (payload: { file: File; onUploadProgress?: (progress: number) => void }) =>
      apiClient.stageOrderIntakeDocument(payload),
  });
}

/** Order-document intake step 2: deterministic extraction, no side effects yet. */
export function useVerifyOrderIntakePendingMutation() {
  return useMutation({
    mutationFn: (pendingId: string) => apiClient.verifyOrderIntakePending(pendingId),
  });
}

/** Order-document intake step 3: creates the Order and attaches the document as evidence. */
export function useCommitOrderIntakePendingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pendingId, payload }: { pendingId: string; payload: OrderMutationPayload & { name: string } }) =>
      apiClient.commitOrderIntakePending(pendingId, payload),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.setQueryData(["order", order.id], order);
    },
    meta: { successMessage: { en: "Order created from document", vi: "Đã tạo đơn hàng từ tài liệu" } }
  });
}

export function useCancelOrderIntakePendingMutation() {
  return useMutation({
    mutationFn: (pendingId: string) => apiClient.cancelOrderIntakePending(pendingId),
  });
}

export function useUpdateApplicationMutation() {
  return useApplicationCommand(
    ({ id, ...patch }: { id: string } & Parameters<typeof apiClient.updateApplication>[1]) => apiClient.updateApplication(id, patch),
    { en: "Application updated", vi: "Đã cập nhật hồ sơ ứng tuyển" }
  );
}

/** What still blocks the departure. Asked again whenever the application changes. */
export function useDepartureCheckQuery(application?: Pick<ApplicationRecord, "id" | "revision"> | null) {
  return useQuery({
    queryKey: ["departure-check", application?.id, application?.revision],
    queryFn: () => apiClient.getDepartureCheck(application!.id),
    enabled: Boolean(application),
    staleTime: 0
  });
}

/** Contract, visa, flight and departure change the application and maybe the lead's step. */
function useApplicationCommand<T>(run: (variables: T) => Promise<unknown>, successMessage: { en: string; vi: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    // Also after a refusal: the usual reason is that someone else saved first.
    onSettled: () => {
      for (const key of ["application", "applications", "departure-check", "departure-corrections", "care", "reviews", "lead", "leads", "pipeline", "dashboard", "notifications", "candidate", "orders", "order"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
    meta: { successMessage }
  });
}

export function useSaveContractVisaMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.saveContractVisa>[1]) => apiClient.saveContractVisa(id, payload),
    { en: "Contract and visa saved", vi: "Đã lưu hợp đồng và visa" }
  );
}

export function useSaveFlightMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.saveFlight>[1]) => apiClient.saveFlight(id, payload),
    { en: "Flight saved", vi: "Đã lưu lịch bay" }
  );
}

export function useConfirmDepartureMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.confirmDeparture>[1]) => apiClient.confirmDeparture(id, payload),
    { en: "Departure confirmed", vi: "Đã xác nhận xuất cảnh" }
  );
}

export function useDepartureCorrectionsQuery(applicationId: string) {
  return useQuery({ queryKey: ["departure-corrections", applicationId], queryFn: () => apiClient.listDepartureCorrections(applicationId) });
}

export function useRequestCorrectionMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.requestDepartureCorrection>[1]) => apiClient.requestDepartureCorrection(id, payload),
    { en: "Request sent", vi: "Đã gửi yêu cầu đính chính" }
  );
}

export function useDecideCorrectionMutation() {
  return useApplicationCommand(
    ({ id, correctionId, ...payload }: { id: string; correctionId: string } & Parameters<typeof apiClient.decideDepartureCorrection>[2]) =>
      apiClient.decideDepartureCorrection(id, correctionId, payload),
    { en: "Decision saved", vi: "Đã lưu quyết định" }
  );
}

export function useReviewsQuery(leadId: string) {
  return useQuery({ queryKey: ["reviews", leadId], queryFn: () => apiClient.listReviews(leadId), enabled: Boolean(leadId) });
}

export function useReviewStaffQuery(topic: ReviewTopic) {
  return useQuery({ queryKey: ["reviews", "staff", topic], queryFn: () => apiClient.listReviewStaff(topic), staleTime: 5 * 60_000 });
}

export function useSaveReviewMutation(leadId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ topic, ...payload }: { topic: ReviewTopic } & Parameters<typeof apiClient.saveReview>[2]) => apiClient.saveReview(leadId, topic, payload),
    // Also after a refusal: the usual reason is that someone else saved first.
    onSettled: () => {
      for (const key of ["reviews", "departure-check", "notifications"]) void queryClient.invalidateQueries({ queryKey: [key] });
      void queryClient.invalidateQueries({ queryKey: ["lead", leadId] });
    },
    meta: { successMessage: { en: "Check saved", vi: "Đã lưu kết quả kiểm tra" } }
  });
}

export function useCareListQuery(params: CareQuery) {
  return useQuery({ queryKey: ["care", "list", params], queryFn: () => apiClient.listCare(params), placeholderData: keepPreviousData });
}

export function useCareStaffQuery() {
  return useQuery({ queryKey: ["care", "staff"], queryFn: () => apiClient.listCareStaff(), staleTime: 5 * 60_000 });
}

export function useCareQuery(leadId: string) {
  return useQuery({ queryKey: ["care", "person", leadId], queryFn: () => apiClient.getCare(leadId), enabled: Boolean(leadId) });
}

function useCareMutation<T>(run: (variables: T) => Promise<unknown>, successMessage: { en: string; vi: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    // Also after a refusal: the usual reason is that someone else saved first.
    onSettled: () => {
      for (const key of ["care", "notifications"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
    meta: { successMessage }
  });
}

export function useSaveCareMutation(leadId: string) {
  return useCareMutation((payload: Parameters<typeof apiClient.saveCare>[1]) => apiClient.saveCare(leadId, payload), { en: "Care saved", vi: "Đã lưu thông tin chăm sóc" });
}

export function useAddCareNoteMutation(leadId: string) {
  return useCareMutation((payload: Parameters<typeof apiClient.addCareNote>[1]) => apiClient.addCareNote(leadId, payload), { en: "Saved", vi: "Đã lưu ghi nhận" });
}

export function useDeleteApplicationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string; leadId: string }) => apiClient.deleteApplication(id),
    onSuccess: (_result, { id, leadId }) => {
      queryClient.removeQueries({ queryKey: ["application", id] });
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["costs"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    meta: { successMessage: { en: "Application deleted", vi: "Đã xoá hồ sơ ứng tuyển" } }
  });
}

export function useCloseApplicationMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.closeApplication>[1]) => apiClient.closeApplication(id, payload),
    { en: "Application closed", vi: "Đã đóng lần ứng tuyển" }
  );
}

export function useRecordInterviewSituationMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.recordInterviewSituation>[1]) => apiClient.recordInterviewSituation(id, payload),
    { en: "Saved. The application stays open", vi: "Đã lưu. Ứng tuyển vẫn đang được xử lý" }
  );
}

export function useConfirmPositionMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.confirmPosition>[1]) => apiClient.confirmPosition(id, payload),
    { en: "Position confirmed. No slot has been given yet", vi: "Đã xác nhận vị trí. Ứng viên chưa được phân suất" }
  );
}

export function useRecheckApplicationMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.recheckApplication>[1]) => apiClient.recheckApplication(id, payload),
    { en: "Checked against the current criteria", vi: "Đã đối chiếu lại theo tiêu chí hiện tại" }
  );
}

export function useAssignSlotMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.assignSlot>[1]) => apiClient.assignSlot(id, payload),
    { en: "Slot given", vi: "Đã phân suất" }
  );
}

export function useWaitForSlotMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.waitForSlot>[1]) => apiClient.waitForSlot(id, payload),
    { en: "Waiting list updated", vi: "Đã cập nhật danh sách chờ suất" }
  );
}

export function useReleaseSlotMutation() {
  return useApplicationCommand(
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.releaseSlot>[1]) => apiClient.releaseSlot(id, payload),
    { en: "Slot released", vi: "Đã nhả suất" }
  );
}

export function useCreateApplicationMutation() {
  return useApplicationCommand(
    (payload: Parameters<typeof apiClient.createApplication>[0]) => apiClient.createApplication(payload),
    { en: "Candidate nominated", vi: "Đã tiến cử ứng viên" }
  );
}

export function useCreateDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { leadId?: string; orderId?: string; candidateId?: string; docType: string; status?: string; fileUrl?: string; storageBucket?: string; issueDate?: string; expiryDate?: string }) =>
      apiClient.createDocument(payload),
    onSuccess: (document) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      if (document.lead_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "lead-checklist", document.lead_id] });
      }
      if (document.candidate_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "candidate-checklist", document.candidate_id] });
      }
      if ((document as any).order_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "order", (document as any).order_id] });
      }
    },
    meta: { successMessage: { en: "Document added", vi: "Đã thêm giấy tờ" } }
  });
}

export function useUploadOrderDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      orderId: string;
      file: File;
      docType?: string;
      issueDate?: string;
      expiryDate?: string;
      onUploadProgress?: (progress: number) => void;
    }) => apiClient.uploadOrderDocument(payload),
    onSuccess: (document) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      const orderId = (document as { order_id?: string | null }).order_id;
      if (orderId) {
        queryClient.invalidateQueries({ queryKey: ["documents", "order", orderId] });
      }
    },
    meta: { successMessage: { en: "Document uploaded", vi: "Đã tải lên giấy tờ" } }
  });
}

export function useDeleteOrderDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string; orderId: string }) => apiClient.deleteOrderDocument(id),
    onSuccess: (_result, { orderId }) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      queryClient.invalidateQueries({ queryKey: ["documents", "order", orderId] });
    },
    meta: { successMessage: { en: "Document deleted", vi: "Đã xoá giấy tờ" } }
  });
}

/**
 * Upload (or replace) a lead checklist document — passport, criminal_record,
 * criminal_record_2, health_check, diploma, work_permit. See
 * POST /documents/lead/:leadId/upload — re-uploading the same docType
 * replaces the existing file rather than creating a duplicate.
 */
export function useUploadLeadDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      leadId: string;
      file: File;
      docType: string;
      issueDate?: string;
      expiryDate?: string;
      onUploadProgress?: (progress: number) => void;
    }) => apiClient.uploadLeadDocument(payload),
    onSuccess: (_document, { leadId }) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      queryClient.invalidateQueries({ queryKey: ["documents", "lead-checklist", leadId] });
    },
    meta: { successMessage: { en: "Document uploaded", vi: "Đã tải lên giấy tờ" } }
  });
}

export function useDeleteLeadDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string; leadId: string }) => apiClient.deleteLeadDocument(id),
    onSuccess: (_result, { leadId }) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      queryClient.invalidateQueries({ queryKey: ["documents", "lead-checklist", leadId] });
    },
    meta: { successMessage: { en: "Document deleted", vi: "Đã xoá giấy tờ" } }
  });
}

export function useLeadsSearchQuery(search: string) {
  return useQuery({
    queryKey: ["leads", "search", search],
    queryFn: () => apiClient.listLeads({ offset: 0, limit: 40, search: search || undefined }),
    enabled: search.length >= 1,
    staleTime: 10_000,
  });
}

// ── Staging-first upload flow ─────────────────────────────────────────────

export function useStageFormStandardMutation() {
  return useMutation({
    mutationFn: (payload: { file: File; onUploadProgress?: (progress: number) => void }) =>
      apiClient.stageFormStandard(payload),
  });
}

export function useOpenPendingEditSessionMutation() {
  return useMutation({
    mutationFn: (pendingId: string) => apiClient.openPendingEditSession(pendingId),
  });
}

export function useClosePendingEditSessionMutation() {
  return useMutation({
    mutationFn: (pendingId: string) => apiClient.closePendingEditSession(pendingId),
  });
}

export function usePendingEditSessionStatusQuery(pendingId: string | null, opts: { poll?: boolean } = {}) {
  return useQuery({
    queryKey: ["documents", "pending", pendingId, "edit-session-status"],
    queryFn: () => apiClient.pollPendingEditSession(pendingId as string),
    enabled: Boolean(pendingId) && Boolean(opts.poll),
    refetchInterval: (query) => {
      if (!opts.poll) return false;
      const data = query.state.data as PendingEditSessionStatus | undefined;
      return data?.status === "active" ? 5000 : false;
    },
  });
}

export function useVerifyPendingMutation() {
  return useMutation({
    mutationFn: ({ pendingId, leadId }: { pendingId: string; leadId?: string }) =>
      apiClient.verifyPending(pendingId, leadId),
  });
}

export function useCommitPendingFormMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pendingId, payload }: {
      pendingId: string;
      payload: Parameters<typeof apiClient.commitPendingForm>[1];
    }) => apiClient.commitPendingForm(pendingId, payload),
    onSuccess: (document) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      if (document.lead_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "lead-checklist", document.lead_id] });
        queryClient.invalidateQueries({ queryKey: ["lead", document.lead_id, "transitions"] });
        // Field extraction from the committed form runs server-side AFTER the
        // commit response returns (fire-and-forget so a slow AI call never holds
        // up the upload). The backend flips the lead's formExtractionStatus to
        // `processing` then `done`/`failed`. Kick the status poll so the
        // information panel shows the "đang trích xuất" indicator and
        // auto-refreshes the lead-scoped queries when extraction completes.
        queryClient.invalidateQueries({ queryKey: ["lead", document.lead_id, "form-extraction-status"] });
      }
      queryClient.invalidateQueries({ queryKey: ["documents", "form-standard-register"] });
      queryClient.invalidateQueries({ queryKey: ["document"] });
    },
    meta: { successMessage: { en: "Form verified and linked", vi: "Đã xác nhận và gắn hồ sơ" } }
  });
}

/**
 * Polls the post-commit form-extraction status for a lead. Refetches every
 * 1.5s while the backend reports `processing`, then stops. Drives the
 * extraction progress indicator in the lead information panel.
 */
export function useFormExtractionStatusQuery(leadId?: string) {
  return useQuery({
    queryKey: ["lead", leadId, "form-extraction-status"],
    queryFn: () => apiClient.getFormExtractionStatus(leadId as string),
    enabled: Boolean(leadId),
    refetchInterval: (query) => (query.state.data?.status === "processing" ? 1500 : false),
  });
}

export function useCancelPendingMutation() {
  return useMutation({
    mutationFn: (pendingId: string) => apiClient.cancelPending(pendingId),
  });
}

export function useCreateLeadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Parameters<typeof apiClient.createLead>[0]) =>
      apiClient.createLead(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    meta: { successMessage: { en: "Lead created", vi: "Đã tạo ứng viên" } }
  });
}

export function useUnlinkFormStandardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (leadId: string) => apiClient.unlinkFormStandardDocument(leadId),
    onSuccess: (_void, leadId) => {
      queryClient.invalidateQueries({ queryKey: ["documents", "form-standard-register"] });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      queryClient.invalidateQueries({ queryKey: ["documents", "lead-checklist", leadId] });
      queryClient.invalidateQueries({ queryKey: ["lead", leadId, "transitions"] });
    },
    meta: { successMessage: { en: "Document unlinked", vi: "Hồ sơ đã được huỷ liên kết" } }
  });
}

export function useUpdateDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) => apiClient.updateDocument(id, patch),
    onSuccess: (document) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      if (document.lead_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "lead-checklist", document.lead_id] });
      }
      queryClient.invalidateQueries({ queryKey: ["documents", "form-standard-register"] });
      if (document.candidate_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "candidate-checklist", document.candidate_id] });
      }
    },
    meta: { successMessage: { en: "Document updated", vi: "Đã cập nhật giấy tờ" } }
  });
}

export function useVerifyDocumentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, rejectionReason }: { id: string; action: "approve" | "reject"; rejectionReason?: string }) =>
      apiClient.verifyDocument(id, { action, rejectionReason }),
    onSuccess: (document) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["departure-check"] });
      if (document.lead_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "lead-checklist", document.lead_id] });
      }
      queryClient.invalidateQueries({ queryKey: ["documents", "form-standard-register"] });
      if (document.candidate_id) {
        queryClient.invalidateQueries({ queryKey: ["documents", "candidate-checklist", document.candidate_id] });
      }
    },
    meta: { successMessage: { en: "Document verified", vi: "Đã xác minh giấy tờ" } }
  });
}

function useCostsMutation<T>(leadId: string, run: (variables: T) => Promise<unknown>, successMessage: { en: string; vi: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    // Also after a refusal: the usual reason is that someone else did it first.
    onSettled: () => {
      for (const key of [["costs", leadId], ["reviews"], ["notifications"], ["lead", leadId]]) void queryClient.invalidateQueries({ queryKey: key });
    },
    meta: { successMessage }
  });
}

export function useSaveAgreementMutation(leadId: string) {
  return useCostsMutation(
    leadId,
    ({ applicationId, ...payload }: { applicationId: string } & Parameters<typeof apiClient.saveAgreement>[1]) => apiClient.saveAgreement(applicationId, payload),
    { en: "Agreement saved", vi: "Đã lưu chi phí thỏa thuận" }
  );
}

export function useAddReceiptMutation(leadId: string) {
  return useCostsMutation(
    leadId,
    ({ applicationId, ...payload }: { applicationId: string } & Parameters<typeof apiClient.addReceipt>[1]) => apiClient.addReceipt(applicationId, payload),
    { en: "Saved. It counts once it is confirmed", vi: "Đã lưu. Khoản thu sẽ được tính sau khi xác nhận" }
  );
}

export function useDecideReceiptMutation(leadId: string) {
  return useCostsMutation(
    leadId,
    ({ id, ...payload }: { id: string } & Parameters<typeof apiClient.decideReceipt>[1]) => apiClient.decideReceipt(id, payload),
    { en: "Receipt updated", vi: "Đã cập nhật khoản thu" }
  );
}

export function useDeleteCostsMutation(leadId: string) {
  return useCostsMutation(leadId, (id: string) => apiClient.deleteCosts(id), { en: "Cost record deleted", vi: "Đã xóa bản ghi chi phí" });
}

export function useCreateRegionGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpsertRegionGroupPayload) => apiClient.createRegionGroup(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["region-groups"] });
    },
    meta: { successMessage: { en: "Region group created", vi: "Đã tạo nhóm khu vực" } }
  });
}

export function useUpdateRegionGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpsertRegionGroupPayload }) => apiClient.updateRegionGroup(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["region-groups"] });
    },
    meta: { successMessage: { en: "Region group updated", vi: "Đã cập nhật nhóm khu vực" } }
  });
}

export function useDeleteRegionGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.deleteRegionGroup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["region-groups"] });
    },
    meta: { successMessage: { en: "Region group deleted", vi: "Đã xoá nhóm khu vực" } }
  });
}

export function useCreateUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { username: string; password: string; role?: string; isActive?: boolean }) => apiClient.createUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    meta: { successMessage: { en: "User created", vi: "Đã tạo người dùng" } }
  });
}

export function useUpdateUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { username?: string; password?: string; role?: string; isActive?: boolean } }) =>
      apiClient.updateUser(id, patch),
    onSuccess: (user) => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.setQueryData(["users", user.id], user);
    },
    meta: { successMessage: { en: "User updated", vi: "Đã cập nhật người dùng" } }
  });
}

export function useRevokeAdminSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.revokeAdminSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sessions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "system-status"] });
    },
    meta: { successMessage: { en: "Session revoked", vi: "Đã thu hồi phiên đăng nhập" } }
  });
}

export function useDeactivateUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => apiClient.deactivateUser(userId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.setQueryData(["users", result.userId], (prev: any) =>
        prev ? { ...prev, isActive: false } : prev
      );
      queryClient.invalidateQueries({ queryKey: ["admin", "sessions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "system-status"] });
    },
    meta: { successMessage: { en: "User deactivated and signed out", vi: "Đã vô hiệu hóa và đăng xuất người dùng" } }
  });
}

export function useRevokeAllUserSessionsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => apiClient.revokeAllUserSessions(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "sessions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "system-status"] });
    },
    meta: { successMessage: { en: "All sessions revoked", vi: "Đã thu hồi tất cả phiên đăng nhập" } }
  });
}

// CNV integration is no longer surfaced in the UI. The hooks below remain so
// the API client surface stays stable for any future re-enablement, but no
// admin screen consumes them today. Do not add new UI callers.
export function useCnvInfoQuery(enabled = true) {
  return useQuery({
    queryKey: ["cnv", "info"],
    queryFn: () => apiClient.getCnvInfo(),
    enabled
  });
}

export function useCnvConnectionStatusQuery() {
  return useQuery({
    queryKey: ["cnv", "connection-status"],
    queryFn: () => apiClient.getCnvConnectionStatus()
  });
}

export function useCnvCustomersQuery(
  params: { limit?: number; offset?: number } = {},
  enabled = true
) {
  return useQuery({
    queryKey: ["cnv", "customers", params],
    queryFn: () => apiClient.listCnvCustomers(params),
    enabled
  });
}

export function useCnvProductsQuery(
  params: { limit?: number; offset?: number } = {},
  enabled = true
) {
  return useQuery({
    queryKey: ["cnv", "products", params],
    queryFn: () => apiClient.listCnvProducts(params),
    enabled
  });
}

export function useCnvOrdersQuery(
  params: { limit?: number; offset?: number } = {},
  enabled = true
) {
  return useQuery({
    queryKey: ["cnv", "orders", params],
    queryFn: () => apiClient.listCnvOrders(params),
    enabled
  });
}

export function useCnvCustomCollectionsQuery(
  params: { limit?: number; offset?: number } = {},
  enabled = true
) {
  return useQuery({
    queryKey: ["cnv", "custom-collections", params],
    queryFn: () => apiClient.listCnvCustomCollections(params),
    enabled
  });
}

export function useCnvSmartCollectionsQuery(
  params: { limit?: number; offset?: number } = {},
  enabled = true
) {
  return useQuery({
    queryKey: ["cnv", "smart-collections", params],
    queryFn: () => apiClient.listCnvSmartCollections(params),
    enabled
  });
}

export function useCnvActionMutations() {
  const queryClient = useQueryClient();
  return {
    connectLink: useMutation({
      mutationFn: () => apiClient.getCnvConnectLink()
    }),
    testToken: useMutation({
      mutationFn: () => apiClient.testCnvToken()
    }),
    register: useMutation({
      mutationFn: () => apiClient.registerCnvWebhook(),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["cnv", "info"] });
        queryClient.invalidateQueries({ queryKey: ["cnv", "connection-status"] });
      }
    }),
    remove: useMutation({
      mutationFn: () => apiClient.removeCnvWebhook(),
      onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cnv", "info"] })
    }),
    disconnect: useMutation({
      mutationFn: () => apiClient.disconnectCnv(),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["cnv", "info"] });
        queryClient.invalidateQueries({ queryKey: ["cnv", "connection-status"] });
      }
    })
  };
}
