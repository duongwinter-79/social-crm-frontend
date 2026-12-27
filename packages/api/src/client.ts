import { AuthenticatedHttp, unwrapEnvelope } from "./http";
import type {
  ApplicationCommand,
  ClosedAs,
  InterviewSituation,
  DepartureCheck,
  VisaStatus,
  AiExtractionWorkerStatus,
  ZaloNameEnrichmentWorkerStatus,
  AiQueryResult,
  FormExtractionStatus,
  AiSuggestion,
  LeadOrderSuggestion,
  OrderSuggestedCandidate,
  AdminUser,
  AdminAuditLogListResponse,
  CnvConnectionStatus,
  CnvCustomersResponse,
  CnvResourceListResponse,
  AdminSessionListResponse,
  AdminSystemStatus,
  AdminUiTemplate,
  AdminUiTemplateListResponse,
  AdminUiTextOverride,
  AdminUiTextOverrideListResponse,
  AdminUserListResponse,
  ApplicationListResponse,
  ApplicationRecord,
  ApiEnvelope,
  Assessment,
  Criterion,
  ExceptionStep,
  CandidateListResponse,
  CandidateRef,
  CandidateSuggestion,
  DashboardIntake,
  DashboardStats,
  ExcelImport,
  ExcelImportRow,
  ExcelMapping,
  ExcelSheetPreview,
  DocumentChecklistSummary,
  FormStandardRegisterResponse,
  FormStandardStageResult,
  PendingEditSessionOpenResult,
  PendingEditSessionStatus,
  VerifyPendingResult,
  CommitPendingFormPayload,
  CreateLeadPayload,
  DocumentListResponse,
  DocumentRecord,
  HealthStatus,
  ImportBatch,
  ImportBatchListResponse,
  ImportBatchRowListResponse,
  ImportNotesLeadGroup,
  ImportRowDedupStatus,
  Lead,
  LeadArchiveReason,
  LeadDuplicates,
  LeadHistoryEntry,
  LeadNote,
  CareQuery,
  CareRecord,
  CareRow,
  LeadReview,
  ReviewTopic,
  DepartureCorrection,
  LeadWorkFilter,
  OrderPositionPayload,
  OrderReserve,
  PositionChoice,
  ReserveRegistration,
  CostCurrency,
  CostRecord,
  SavedOrder,
  DocumentVersion,
  LeadQualificationSnapshot,
  LeadTriageEvaluation,
  LeadListResponse,
  LeadTransitions,
  MessageListResponse,
  Order,
  OrderMutationPayload,
  OrderHistoryEntry,
  OrderPerson,
  OrderProgress,
  NotificationSummary,
  OrderDocExtractionResult,
  OrderDocStagedUpload,
  PipelineResponse,
  RegionGroup,
  UpsertRegionGroupPayload,
  VietnamProvinceOption,
  ThreadListResponse,
  UiTemplatePayload,
  UiTemplateRuntime,
  UiTextRuntimeOverride,
  UpdateUiTextOverridePayload,
  LeadDossierPatch,
  FormStandardReadiness
} from "./types";

/**
 * Pull `filename="..."` out of a Content-Disposition header.  Falls back to
 * the RFC 5987 `filename*=UTF-8''...` form when present.
 */
function parseFilenameFromContentDisposition(header: string | undefined | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      // fall through to plain match
    }
  }
  const plainMatch = header.match(/filename="?([^";]+)"?/i);
  return plainMatch ? plainMatch[1] : null;
}

export class SocialCrmApiClient extends AuthenticatedHttp {
  async getDashboardStats() {
    const response = await this.http.get<ApiEnvelope<DashboardStats> | DashboardStats>("/dashboard/stats");
    return unwrapEnvelope(response.data);
  }

  async getDashboardIntake(days: number) {
    const response = await this.http.get<ApiEnvelope<DashboardIntake> | DashboardIntake>("/dashboard/intake", { params: { days } });
    return unwrapEnvelope(response.data);
  }

  async openExcelFile(file: File) {
    type Result = { sheets: ExcelSheetPreview[] };
    const formData = new FormData();
    formData.append("file", file);
    const response = await this.http.post<ApiEnvelope<Result> | Result>("/imports/excel/open", formData, { headers: { "Content-Type": "multipart/form-data" } });
    return unwrapEnvelope(response.data);
  }

  async previewExcelImport({ file, sheet, headerRow, mapping }: { file: File; sheet: string; headerRow: number; mapping: ExcelMapping }) {
    const formData = new FormData();
    formData.append("sheet", sheet);
    formData.append("headerRow", String(headerRow));
    formData.append("mapping", JSON.stringify(mapping));
    formData.append("file", file);
    const response = await this.http.post<ApiEnvelope<ExcelImport> | ExcelImport>("/imports/excel/preview", formData, { headers: { "Content-Type": "multipart/form-data" } });
    return unwrapEnvelope(response.data);
  }

  async getExcelImport(id: string) {
    const response = await this.http.get<ApiEnvelope<ExcelImport> | ExcelImport>(`/imports/excel/${id}`);
    return unwrapEnvelope(response.data);
  }

  async getExcelImportRows(id: string, params: { offset: number; limit: number; only?: "ready" | "problem" }) {
    type Result = { data: ExcelImportRow[]; total: number };
    const response = await this.http.get<ApiEnvelope<Result> | Result>(`/imports/excel/${id}/rows`, { params });
    return unwrapEnvelope(response.data);
  }

  async applyExcelImport(id: string) {
    type Result = ExcelImport & { changed: number };
    const response = await this.http.post<ApiEnvelope<Result> | Result>(`/imports/excel/${id}/apply`);
    return unwrapEnvelope(response.data);
  }

  // ── Zalo name enrichment worker (admin) ─────────────────────────────
  async getZaloEnrichmentWorkerStatus(): Promise<ZaloNameEnrichmentWorkerStatus> {
    const response = await this.http.get<ApiEnvelope<ZaloNameEnrichmentWorkerStatus> | ZaloNameEnrichmentWorkerStatus>(
      "/webhook/zalo/enrich-names/status"
    );
    return unwrapEnvelope(response.data);
  }

  async triggerZaloEnrichmentWorker(): Promise<ZaloNameEnrichmentWorkerStatus> {
    const response = await this.http.post<ApiEnvelope<ZaloNameEnrichmentWorkerStatus> | ZaloNameEnrichmentWorkerStatus>(
      "/webhook/zalo/enrich-names/trigger",
      {}
    );
    return unwrapEnvelope(response.data);
  }

  // ── AI extraction worker (admin) ─────────────────────────────────────

  async getAiExtractionWorkerStatus(): Promise<AiExtractionWorkerStatus> {
    const response = await this.http.get<ApiEnvelope<AiExtractionWorkerStatus> | AiExtractionWorkerStatus>(
      "/ai-extraction/worker/status"
    );
    return unwrapEnvelope(response.data);
  }

  async triggerAiExtractionWorker(): Promise<AiExtractionWorkerStatus> {
    const response = await this.http.post<ApiEnvelope<AiExtractionWorkerStatus> | AiExtractionWorkerStatus>(
      "/ai-extraction/worker/trigger",
      {}
    );
    return unwrapEnvelope(response.data);
  }

  // ── Imports (xlsx upload) ────────────────────────────────────────────

  async previewLeadsImport(file: File): Promise<ImportBatch> {
    const formData = new FormData();
    formData.append("file", file);
    const response = await this.http.post<ApiEnvelope<ImportBatch> | ImportBatch>(
      "/imports/leads/preview",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return unwrapEnvelope(response.data);
  }

  async listImportBatches(params: { limit?: number; offset?: number } = {}) {
    const response = await this.http.get<ApiEnvelope<ImportBatchListResponse> | ImportBatchListResponse>(
      "/imports/leads",
      { params }
    );
    return unwrapEnvelope(response.data);
  }

  async getImportBatch(id: string): Promise<ImportBatch> {
    const response = await this.http.get<ApiEnvelope<ImportBatch> | ImportBatch>(`/imports/leads/${id}`);
    return unwrapEnvelope(response.data);
  }

  async listImportBatchRows(
    id: string,
    params: { limit?: number; offset?: number; dedupStatus?: ImportRowDedupStatus } = {}
  ) {
    const response = await this.http.get<
      ApiEnvelope<ImportBatchRowListResponse> | ImportBatchRowListResponse
    >(`/imports/leads/${id}/rows`, { params });
    return unwrapEnvelope(response.data);
  }

  async applyImportBatch(id: string): Promise<{ id: string; status: string; message?: string }> {
    const response = await this.http.post<
      | ApiEnvelope<{ id: string; status: string; message?: string }>
      | { id: string; status: string; message?: string }
    >(`/imports/leads/${id}/apply`);
    return unwrapEnvelope(response.data);
  }

  async cancelImportBatch(id: string): Promise<ImportBatch> {
    const response = await this.http.post<ApiEnvelope<ImportBatch> | ImportBatch>(
      `/imports/leads/${id}/cancel`,
      {}
    );
    return unwrapEnvelope(response.data);
  }

  async resyncImportBatch(id: string): Promise<ImportBatch> {
    const response = await this.http.post<ApiEnvelope<ImportBatch> | ImportBatch>(
      `/imports/leads/${id}/resync`,
      {}
    );
    return unwrapEnvelope(response.data);
  }

  // ── Operator-triggered notes extraction (preview/apply gate) ─────────

  async triggerImportNotesExtraction(id: string) {
    const response = await this.http.post<
      | ApiEnvelope<{ id: string; status: string; message?: string }>
      | { id: string; status: string; message?: string }
    >(`/imports/leads/${id}/extract-notes`, {});
    return unwrapEnvelope(response.data);
  }

  async listImportNotesSuggestions(id: string): Promise<ImportNotesLeadGroup[]> {
    const response = await this.http.get<ApiEnvelope<ImportNotesLeadGroup[]> | ImportNotesLeadGroup[]>(
      `/imports/leads/${id}/notes-suggestions`
    );
    return unwrapEnvelope(response.data);
  }

  async applyImportNotesSuggestions(
    id: string,
    selections: Array<{ leadId: string; fieldNames: string[] }>
  ): Promise<{ applied: number; skipped: number; skipReasons?: Record<string, number> }> {
    const response = await this.http.post<
      ApiEnvelope<{ applied: number; skipped: number; skipReasons?: Record<string, number> }> | { applied: number; skipped: number; skipReasons?: Record<string, number> }
    >(`/imports/leads/${id}/apply-suggestions`, { selections });
    return unwrapEnvelope(response.data);
  }

  async getHealth() {
    const response = await this.http.get<ApiEnvelope<HealthStatus> | HealthStatus>("/health");
    return unwrapEnvelope(response.data);
  }

  async listLeads(params: {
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
    const response = await this.http.get<ApiEnvelope<LeadListResponse> | LeadListResponse>("/leads", { params });
    return unwrapEnvelope(response.data);
  }

  /**
   * Download leads as CSV using the current filter set. Returns a Blob plus
   * the server-suggested filename (from Content-Disposition) so the caller
   * can trigger a browser download.
   */
  async exportLeadsCsv(params: { source?: string; status?: string; search?: string; dateFrom?: string; dateTo?: string; hidePlaceholderNames?: boolean; awaitingSignature?: boolean; lang?: "vi" | "en" } & LeadWorkFilter = {}) {
    const response = await this.http.get<Blob>("/leads/export.csv", {
      params: { lang: params.lang ?? "vi", ...params },
      responseType: "blob"
    });
    const filename = parseFilenameFromContentDisposition(response.headers["content-disposition"]) ?? `leads-${new Date().toISOString().slice(0, 10)}.csv`;
    return { blob: response.data, filename };
  }

  async exportOrdersCsv(params: { lang?: "vi" | "en" } = {}) {
    const response = await this.http.get<Blob>("/orders/export.csv", {
      params: { lang: params.lang ?? "vi" },
      responseType: "blob"
    });
    const filename = parseFilenameFromContentDisposition(response.headers["content-disposition"]) ?? `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    return { blob: response.data, filename };
  }

  async getLead(id: string) {
    const response = await this.http.get<ApiEnvelope<Lead> | Lead>(`/leads/${id}`);
    return unwrapEnvelope(response.data);
  }

  async createLead(payload: CreateLeadPayload) {
    const response = await this.http.post<ApiEnvelope<Lead> | Lead>("/leads", payload);
    return unwrapEnvelope(response.data);
  }

  async getLeadTransitions(id: string) {
    const response = await this.http.get<ApiEnvelope<LeadTransitions> | LeadTransitions>(`/leads/${id}/transitions`);
    return unwrapEnvelope(response.data);
  }

  async updateLead(id: string, patch: Omit<Partial<Lead>, "status"> & { disqualifiedReason?: string }) {
    const response = await this.http.patch<ApiEnvelope<Lead> | Lead>(`/leads/${id}`, patch);
    return unwrapEnvelope(response.data);
  }

  /**
   * Move a lead to a new pipeline status. Separate from updateLead so the
   * backend can require the transition_lead_status permission independently
   * of general field edits — see POST /leads/:id/transition.
   */
  async transitionLead(id: string, payload: { status: string; disqualifiedReason?: string }) {
    const response = await this.http.post<ApiEnvelope<Lead> | Lead>(`/leads/${id}/transition`, payload);
    return unwrapEnvelope(response.data);
  }

  /**
   * Roll a disqualified lead back to its previous pipeline state. Backend
   * clears all disqualification metadata and writes an admin audit row.
   */
  async restoreLead(id: string) {
    const response = await this.http.post<ApiEnvelope<Lead> | Lead>(`/leads/${id}/restore`);
    return unwrapEnvelope(response.data);
  }

  /** Take a lead out of the working lists. Admins only. A duplicate names its main lead. */
  async archiveLead(id: string, payload: { reason: LeadArchiveReason; note: string; duplicateOfId?: string }) {
    const response = await this.http.post<ApiEnvelope<Lead> | Lead>(`/leads/${id}/archive`, payload);
    return unwrapEnvelope(response.data);
  }

  async unarchiveLead(id: string, payload: { note: string }) {
    const response = await this.http.post<ApiEnvelope<Lead> | Lead>(`/leads/${id}/unarchive`, payload);
    return unwrapEnvelope(response.data);
  }

  async getLeadDuplicates(id: string) {
    const response = await this.http.get<ApiEnvelope<LeadDuplicates> | LeadDuplicates>(`/leads/${id}/duplicates`);
    return unwrapEnvelope(response.data);
  }

  async mergeLead(id: string, payload: { duplicateId: string; note: string }) {
    const response = await this.http.post<ApiEnvelope<LeadDuplicates> | LeadDuplicates>(`/leads/${id}/merge`, payload);
    return unwrapEnvelope(response.data);
  }

  async getLeadQualification(leadId: string) {
    const response = await this.http.get<ApiEnvelope<LeadQualificationSnapshot> | LeadQualificationSnapshot>(`/leads/${leadId}/qualification`);
    return unwrapEnvelope(response.data);
  }

  async getLeadAiSuggestions(leadId: string) {
    const response = await this.http.get<ApiEnvelope<AiSuggestion[]> | AiSuggestion[]>(`/leads/${leadId}/ai-suggestions`);
    return unwrapEnvelope(response.data);
  }

  async dismissLeadAiSuggestion(leadId: string, fieldName: string) {
    const response = await this.http.post<ApiEnvelope<{ dismissed: boolean; fieldName: string }> | { dismissed: boolean; fieldName: string }>(
      `/leads/${leadId}/ai-suggestions/${encodeURIComponent(fieldName)}/dismiss`,
      {},
    );
    return unwrapEnvelope(response.data);
  }

  async updateLeadQualification(leadId: string, patch: Record<string, unknown>) {
    const response = await this.http.patch<ApiEnvelope<Lead> | Lead>(`/leads/${leadId}/qualification`, patch);
    return unwrapEnvelope(response.data);
  }

  /**
   * Write the candidate dossier directly (FORM CHUẨN entry screen). Only
   * dossier-owned keys: typed address / hometownProvince / dateOfBirth and the
   * manifest soft fields. `null` clears a key. Lead-owned fields (name, phone,
   * gender, height, …) go through updateLead / updateLeadQualification.
   */
  async updateLeadDossier(leadId: string, patch: LeadDossierPatch) {
    const response = await this.http.patch<ApiEnvelope<Record<string, unknown>> | Record<string, unknown>>(`/leads/${leadId}/dossier`, patch);
    return unwrapEnvelope(response.data);
  }

  async getFormStandardReadiness(leadId: string) {
    const response = await this.http.get<ApiEnvelope<FormStandardReadiness> | FormStandardReadiness>(
      `/leads/${leadId}/form-standard/readiness`,
    );
    return unwrapEnvelope(response.data);
  }

  /** Download the filled FORM CHUẨN (.docx). Prints verified values only. */
  async exportFormStandardDocx(leadId: string) {
    const response = await this.http.get<Blob>(`/leads/${leadId}/form-standard.docx`, { responseType: "blob" });
    const filename = parseFilenameFromContentDisposition(response.headers["content-disposition"]) ?? `FORM-CHUAN-${leadId.slice(0, 8)}.docx`;
    return { blob: response.data, filename };
  }

  async listLeadThreads(leadId: string, params: { offset: number; limit: number; channel?: string; analyzeStatus?: string; search?: string }) {
    const response = await this.http.get<ApiEnvelope<ThreadListResponse> | ThreadListResponse>(`/interactions/leads/${leadId}/threads`, { params });
    return unwrapEnvelope(response.data);
  }

  async listThreadMessages(threadId: string, params: { offset: number; limit: number; direction?: string; type?: string }) {
    const response = await this.http.get<ApiEnvelope<MessageListResponse> | MessageListResponse>(`/interactions/threads/${threadId}/messages`, { params });
    return unwrapEnvelope(response.data);
  }

  async getMessageMedia(messageId: string) {
    const response = await this.http.get<Blob>(`/interactions/messages/${messageId}/media`, {
      responseType: "blob"
    });
    return response.data;
  }

  async listOrders() {
    const response = await this.http.get<ApiEnvelope<Order[]> | Order[]>("/orders");
    return unwrapEnvelope(response.data);
  }

  async listOrderProgress() {
    const response = await this.http.get<ApiEnvelope<OrderProgress[]> | OrderProgress[]>("/orders/progress");
    return unwrapEnvelope(response.data);
  }

  async getNotifications() {
    // Without `kinds` the server sends only what older versions of this app can show.
    const response = await this.http.get<ApiEnvelope<NotificationSummary> | NotificationSummary>("/notifications", { params: { kinds: "all" } });
    return unwrapEnvelope(response.data);
  }

  async getOrder(id: string) {
    const response = await this.http.get<ApiEnvelope<Order> | Order>(`/orders/${id}`);
    return unwrapEnvelope(response.data);
  }

  async addOrderPosition(orderId: string, payload: OrderPositionPayload) {
    const response = await this.http.post<ApiEnvelope<Order> | Order>(`/orders/${orderId}/positions`, payload);
    return unwrapEnvelope(response.data);
  }

  async updateOrderPosition(orderId: string, positionId: string, payload: OrderPositionPayload) {
    const response = await this.http.patch<ApiEnvelope<Order> | Order>(`/orders/${orderId}/positions/${positionId}`, payload);
    return unwrapEnvelope(response.data);
  }

  async removeOrderPosition(orderId: string, positionId: string) {
    const response = await this.http.delete<ApiEnvelope<Order> | Order>(`/orders/${orderId}/positions/${positionId}`);
    return unwrapEnvelope(response.data);
  }

  async listOrderReserves(id: string) {
    const response = await this.http.get<ApiEnvelope<OrderReserve[]> | OrderReserve[]>(`/orders/${id}/reserves`);
    return unwrapEnvelope(response.data);
  }

  async listOrderPeople(id: string) {
    const response = await this.http.get<ApiEnvelope<OrderPerson[]> | OrderPerson[]>(`/orders/${id}/people`);
    return unwrapEnvelope(response.data);
  }

  async getOrderHistory(id: string, params: { offset: number; limit: number }) {
    type Page = { data: OrderHistoryEntry[]; total: number };
    const response = await this.http.get<ApiEnvelope<Page> | Page>(`/orders/${id}/history`, { params });
    return unwrapEnvelope(response.data);
  }

  async createOrder(payload: OrderMutationPayload & { name: string }) {
    const response = await this.http.post<ApiEnvelope<Order> | Order>("/orders", payload);
    return unwrapEnvelope(response.data);
  }

  async updateOrder(id: string, patch: OrderMutationPayload) {
    const response = await this.http.patch<ApiEnvelope<Order> | Order>(`/orders/${id}`, patch);
    return unwrapEnvelope(response.data);
  }

  /**
   * Order-document intake — upload a per-order spec document, extract
   * fields, review, then commit to create the Order. Three-step flow
   * mirroring the lead form-standard staged upload.
   */
  async stageOrderIntakeDocument(payload: { file: File; onUploadProgress?: (progress: number) => void }): Promise<OrderDocStagedUpload> {
    const formData = new FormData();
    formData.append("file", payload.file);
    const response = await this.http.post<ApiEnvelope<OrderDocStagedUpload> | OrderDocStagedUpload>(
      "/documents/order-intake/upload",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (!payload.onUploadProgress || !event.total) return;
          payload.onUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      }
    );
    return unwrapEnvelope(response.data);
  }

  async verifyOrderIntakePending(pendingId: string): Promise<OrderDocExtractionResult> {
    const response = await this.http.post<ApiEnvelope<OrderDocExtractionResult> | OrderDocExtractionResult>(
      `/documents/order-intake/${pendingId}/verify`,
    );
    return unwrapEnvelope(response.data);
  }

  async commitOrderIntakePending(pendingId: string, payload: OrderMutationPayload & { name: string }): Promise<Order> {
    const response = await this.http.post<ApiEnvelope<Order> | Order>(
      `/documents/order-intake/${pendingId}/commit`,
      payload,
    );
    return unwrapEnvelope(response.data);
  }

  async cancelOrderIntakePending(pendingId: string): Promise<void> {
    await this.http.delete(`/documents/order-intake/${pendingId}`);
  }

  async listApplications(params: { offset: number; limit: number; leadId?: string; candidateId?: string; orderId?: string; status?: string }) {
    const response = await this.http.get<ApiEnvelope<ApplicationListResponse> | ApplicationListResponse>("/applications", { params });
    return unwrapEnvelope(response.data);
  }

  async getApplication(id: string) {
    const response = await this.http.get<ApiEnvelope<ApplicationRecord> | ApplicationRecord>(`/applications/${id}`);
    return unwrapEnvelope(response.data);
  }

  async updateApplication(id: string, patch: { expectedRevision: number; status?: string; interviewDate?: string }) {
    const response = await this.http.patch<ApiEnvelope<ApplicationRecord> | ApplicationRecord>(`/applications/${id}`, patch);
    return unwrapEnvelope(response.data);
  }

  async deleteApplication(id: string) {
    const response = await this.http.delete<ApiEnvelope<{ deleted: boolean; id: string }> | { deleted: boolean; id: string }>(`/applications/${id}`);
    return unwrapEnvelope(response.data);
  }

  /** Without a position, on an order that has several, the factory chooses later. */
  async createApplication(payload: { candidateId: string; orderId: string; positionId?: string }) {
    const response = await this.http.post<ApiEnvelope<ApplicationRecord> | ApplicationRecord>("/applications", payload);
    return unwrapEnvelope(response.data);
  }

  async getDepartureCheck(id: string) {
    const response = await this.http.get<ApiEnvelope<DepartureCheck> | DepartureCheck>(`/applications/${id}/departure-check`);
    return unwrapEnvelope(response.data);
  }

  async saveContractVisa(id: string, payload: ApplicationCommand & { contractDate: string | null; visaStatus: VisaStatus | null; visaDate: string | null; reason?: string }) {
    const response = await this.http.put<ApiEnvelope<ApplicationRecord> | ApplicationRecord>(`/applications/${id}/contract-visa`, payload);
    return unwrapEnvelope(response.data);
  }

  async saveFlight(id: string, payload: ApplicationCommand & { flightDate: string | null; flightTime?: string | null; flightNumber?: string | null }) {
    const response = await this.http.put<ApiEnvelope<ApplicationRecord> | ApplicationRecord>(`/applications/${id}/flight`, payload);
    return unwrapEnvelope(response.data);
  }

  async confirmDeparture(id: string, payload: ApplicationCommand & { departedOn: string; note?: string }) {
    const response = await this.http.post<ApiEnvelope<ApplicationRecord> | ApplicationRecord>(`/applications/${id}/confirm-departure`, payload);
    return unwrapEnvelope(response.data);
  }

  async listDepartureCorrections(id: string) {
    const response = await this.http.get<ApiEnvelope<DepartureCorrection[]> | DepartureCorrection[]>(`/applications/${id}/departure-corrections`);
    return unwrapEnvelope(response.data);
  }

  async requestDepartureCorrection(id: string, payload: ApplicationCommand & Pick<DepartureCorrection, "kind" | "correctDate" | "reason" | "evidence">) {
    await this.http.post(`/applications/${id}/departure-corrections`, payload);
  }

  async decideDepartureCorrection(id: string, correctionId: string, payload: ApplicationCommand & { approve: boolean; note: string }) {
    await this.http.post(`/applications/${id}/departure-corrections/${correctionId}/decision`, payload);
  }

  async listReviews(leadId: string) {
    const response = await this.http.get<ApiEnvelope<LeadReview[]> | LeadReview[]>(`/reviews/${leadId}`);
    return unwrapEnvelope(response.data);
  }

  async listReviewStaff(topic: ReviewTopic) {
    type Staff = Array<{ id: string; username: string }>;
    const response = await this.http.get<ApiEnvelope<Staff> | Staff>("/reviews/staff", { params: { topic } });
    return unwrapEnvelope(response.data);
  }

  async saveReview(leadId: string, topic: ReviewTopic, payload: { expectedRevision: number } & Pick<LeadReview, "status" | "reason" | "assigneeUserId" | "dueOn">) {
    await this.http.put(`/reviews/${leadId}/${topic}`, payload);
  }

  async listCare(params: CareQuery) {
    type Page = { data: CareRow[]; total: number };
    const response = await this.http.get<ApiEnvelope<Page> | Page>("/care", { params });
    return unwrapEnvelope(response.data);
  }

  async listCareStaff() {
    type Staff = Array<{ id: string; username: string }>;
    const response = await this.http.get<ApiEnvelope<Staff> | Staff>("/care/staff");
    return unwrapEnvelope(response.data);
  }

  async getCare(leadId: string) {
    const response = await this.http.get<ApiEnvelope<CareRecord> | CareRecord>(`/care/${leadId}`);
    return unwrapEnvelope(response.data);
  }

  async saveCare(leadId: string, payload: { expectedRevision: number } & Pick<CareRecord, "status" | "ownerUserId" | "nextContactOn" | "issue" | "phone" | "channel" | "contactDetail">) {
    await this.http.put(`/care/${leadId}`, payload);
  }

  async addCareNote(leadId: string, payload: { requestId: string; kind: "contact" | "note"; contactedOn: string | null; text: string }) {
    await this.http.post(`/care/${leadId}/notes`, payload);
  }

  async closeApplication(id: string, payload: ApplicationCommand & { as: ClosedAs; reason: string }) {
    const response = await this.http.post<ApiEnvelope<ApplicationRecord> | ApplicationRecord>(`/applications/${id}/close`, payload);
    return unwrapEnvelope(response.data);
  }

  async recordInterviewSituation(id: string, payload: ApplicationCommand & { situation: InterviewSituation; note: string }) {
    const response = await this.http.put<ApiEnvelope<ApplicationRecord> | ApplicationRecord>(`/applications/${id}/situation`, payload);
    return unwrapEnvelope(response.data);
  }

  async confirmPosition(id: string, payload: ApplicationCommand & { positionId: string }) {
    await this.http.post(`/applications/${id}/position`, payload);
  }

  async recheckApplication(id: string, payload: ApplicationCommand) {
    await this.http.post(`/applications/${id}/recheck`, payload);
  }

  async assignSlot(id: string, payload: ApplicationCommand & { note: string }) {
    await this.http.post(`/applications/${id}/slot`, payload);
  }

  async waitForSlot(id: string, payload: ApplicationCommand & { waiting: boolean; reason: string }) {
    await this.http.put(`/applications/${id}/slot-wait`, payload);
  }

  async releaseSlot(id: string, payload: ApplicationCommand & { slotId: string; reason: string }) {
    await this.http.post(`/applications/${id}/slot/release`, payload);
  }

  async queryThread(threadId: string, prompt: string) {
    const response = await this.http.post<ApiEnvelope<AiQueryResult> | AiQueryResult>("/ai-extraction/query", {
      threadId,
      prompt
    });
    return unwrapEnvelope(response.data);
  }

  /**
   * Operator-triggered structured AI extraction. Runs the same processThread
   * path the event listener and worker use, with per-thread debounce ignored.
   * Writes LeadAiSuggestion rows + applies the auto-apply allowlist + recomputes
   * lead score.
   */
  /**
   * `scanMode`:
   *   - `"new_only"` (default) — process only inbound text messages with
   *     `aiScannedAt IS NULL`. Cheap; matches the worker / inbound listener.
   *   - `"include_scanned"` — operator-triggered full rescan; reprocesses
   *     previously scanned messages too. Use after AI prompt changes or to
   *     fix missed extraction. Suggestions can supersede older ones, but
   *     verified lead fields stay authoritative.
   */
  async processThreadExtraction(args: {
    leadId: string;
    threadId: string;
    maxBatches?: number;
    scanMode?: "new_only" | "include_scanned";
  }) {
    const response = await this.http.post<
      | ApiEnvelope<{ threadId: string; leadId: string; triggered: boolean; mode?: string; scanMode?: string }>
      | { threadId: string; leadId: string; triggered: boolean; mode?: string; scanMode?: string }
    >("/ai-extraction/process-thread", args);
    return unwrapEnvelope(response.data);
  }

  async evaluateLeadTriage(leadId: string, orderId: string) {
    const response = await this.http.post<ApiEnvelope<LeadTriageEvaluation> | LeadTriageEvaluation>("/matching/triage", {
      leadId,
      orderId
    });
    return unwrapEnvelope(response.data);
  }

  /** One row, or one for each position of the order. Empty while the person has no candidate profile. */
  async assessCandidate(leadId: string, orderId: string) {
    const response = await this.http.get<ApiEnvelope<Assessment[]> | Assessment[]>(`/criteria-exceptions/leads/${leadId}/orders/${orderId}`);
    return unwrapEnvelope(response.data);
  }

  /** Ids of the orders with exception requests for this person, the latest first. */
  async listRequestedOrders(leadId: string) {
    const response = await this.http.get<ApiEnvelope<string[]> | string[]>(`/criteria-exceptions/leads/${leadId}`);
    return unwrapEnvelope(response.data);
  }

  async requestExceptions(payload: { requestId: string; leadId: string; orderId: string; positionId?: string; items: Array<{ criterion: Criterion; reason: string }> }) {
    await this.http.post("/criteria-exceptions", payload);
  }

  async stepException(id: string, { step, ...payload }: ExceptionStep & { requestId: string; expectedRevision: number }) {
    await this.http.post(`/criteria-exceptions/${id}/${step}`, payload);
  }

  /** Adds a person with a name and a phone. A phone already in use returns that person. */
  async quickAddLead(payload: { fullName: string; phone: string; leadSource: string }) {
    type Result = { id: string; existed: boolean; archived: boolean };
    const response = await this.http.post<ApiEnvelope<Result> | Result>("/leads/quick-add", payload);
    return unwrapEnvelope(response.data);
  }

  async getLeadHistory(leadId: string, params: { offset: number; limit: number }) {
    type Result = { data: LeadHistoryEntry[]; total: number };
    const response = await this.http.get<ApiEnvelope<Result> | Result>(`/leads/${leadId}/history`, { params });
    return unwrapEnvelope(response.data);
  }

  async pauseLead(leadId: string, action: "pause" | "resume", reason: string) {
    await this.http.post(`/leads/${leadId}/${action}`, { reason });
  }

  /** `null` removes the priority mark. */
  async prioritizeLead(leadId: string, reason: string | null) {
    if (reason === null) await this.http.delete(`/leads/${leadId}/priority`);
    else await this.http.put(`/leads/${leadId}/priority`, { reason });
  }

  async listLeadNotes(leadId: string) {
    const response = await this.http.get<ApiEnvelope<LeadNote[]> | LeadNote[]>(`/leads/${leadId}/notes`);
    return unwrapEnvelope(response.data);
  }

  async addLeadNote(leadId: string, payload: { requestId: string; text: string }) {
    const response = await this.http.post<ApiEnvelope<LeadNote[]> | LeadNote[]>(`/leads/${leadId}/notes`, payload);
    return unwrapEnvelope(response.data);
  }

  async listSavedOrders(leadId: string) {
    const response = await this.http.get<ApiEnvelope<SavedOrder[]> | SavedOrder[]>(`/leads/${leadId}/saved-orders`);
    return unwrapEnvelope(response.data);
  }

  async setSavedOrder(leadId: string, orderId: string, saved: boolean) {
    const response = await this.http.request<ApiEnvelope<SavedOrder[]> | SavedOrder[]>({ method: saved ? "put" : "delete", url: `/leads/${leadId}/saved-orders/${orderId}` });
    return unwrapEnvelope(response.data);
  }

  async listPositionChoices(leadId: string) {
    const response = await this.http.get<ApiEnvelope<PositionChoice[]> | PositionChoice[]>(`/leads/${leadId}/position-choices`);
    return unwrapEnvelope(response.data);
  }

  async savePositionChoice(leadId: string, orderId: string, payload: { workerPositionId?: string | null; factoryPositionId?: string | null }) {
    await this.http.put(`/leads/${leadId}/position-choices/${orderId}`, payload);
  }

  async listReserves(leadId: string) {
    const response = await this.http.get<ApiEnvelope<ReserveRegistration[]> | ReserveRegistration[]>(`/leads/${leadId}/reserves`);
    return unwrapEnvelope(response.data);
  }

  async setReserve(leadId: string, orderId: string, registered: boolean) {
    await this.http.request({ method: registered ? "put" : "delete", url: `/leads/${leadId}/reserves/${orderId}` });
  }

  async listDocumentVersions(documentId: string) {
    const response = await this.http.get<ApiEnvelope<DocumentVersion[]> | DocumentVersion[]>(`/documents/${documentId}/versions`);
    return unwrapEnvelope(response.data);
  }

  /** Like getDocumentUrl, for one saved version. */
  async getDocumentVersionUrl(documentId: string, versionId: string): Promise<{ url: string; isObjectUrl: boolean }> {
    const base = `/documents/${documentId}/versions/${versionId}`;
    const result = await this.http.get<ApiEnvelope<{ url: string | null }> | { url: string | null }>(`${base}/download-url`);
    const { url } = unwrapEnvelope(result.data);
    if (url) return { url, isObjectUrl: false };
    const response = await this.http.get<Blob>(`${base}/file`, { responseType: "blob" });
    return { url: window.URL.createObjectURL(response.data), isObjectUrl: true };
  }

  async suggestOrders(candidateId: string) {
    const response = await this.http.get<ApiEnvelope<CandidateSuggestion[]> | CandidateSuggestion[]>(`/matching/suggest/${candidateId}`);
    return unwrapEnvelope(response.data);
  }

  /**
   * Lead-stage auto-suggest. Returns top-N orders ranked by triage score —
   * works at lead screening stage, before a candidate record exists.
   * Implements PDF automation #2.
   */
  async suggestOrdersForLead(leadId: string, params: { limit?: number } = {}) {
    const response = await this.http.get<ApiEnvelope<LeadOrderSuggestion[]> | LeadOrderSuggestion[]>(
      `/matching/suggest-for-lead/${leadId}`,
      { params }
    );
    return unwrapEnvelope(response.data);
  }

  /**
   * Order-first matching. Returns top-N candidates ranked by the formal
   * matching engine for a given order. The inverse of suggestOrdersForLead.
   */
  async suggestCandidatesForOrder(orderId: string, params: { limit?: number } = {}) {
    const response = await this.http.get<ApiEnvelope<OrderSuggestedCandidate[]> | OrderSuggestedCandidate[]>(
      `/matching/suggest-candidates/${orderId}`,
      { params }
    );
    return unwrapEnvelope(response.data);
  }

  async listCandidates(params: { offset: number; limit: number; leadId?: string; lifecycleStatus?: string; search?: string }) {
    const response = await this.http.get<ApiEnvelope<CandidateListResponse> | CandidateListResponse>("/recruitment/candidates", { params });
    return unwrapEnvelope(response.data);
  }

  async getCandidateByLead(leadId: string) {
    const response = await this.http.get<ApiEnvelope<CandidateRef | null> | CandidateRef | null>(`/recruitment/candidates/by-lead/${leadId}`);
    return unwrapEnvelope(response.data);
  }

  async listDocuments(params: { offset: number; limit: number; leadId?: string; candidateId?: string; orderId?: string; docType?: string; status?: string }) {
    const response = await this.http.get<ApiEnvelope<DocumentListResponse> | DocumentListResponse>("/documents", { params });
    return unwrapEnvelope(response.data);
  }

  async getLeadDocumentChecklist(leadId: string) {
    const response = await this.http.get<ApiEnvelope<DocumentChecklistSummary> | DocumentChecklistSummary>(`/documents/lead/${leadId}/checklist`);
    return unwrapEnvelope(response.data);
  }

  async getCandidateDocumentChecklist(candidateId: string) {
    const response = await this.http.get<ApiEnvelope<DocumentChecklistSummary> | DocumentChecklistSummary>(`/documents/candidate/${candidateId}/checklist`);
    return unwrapEnvelope(response.data);
  }

  async getFormStandardRegister(params: { offset: number; limit: number; status?: string; search?: string; leadId?: string }) {
    const response = await this.http.get<ApiEnvelope<FormStandardRegisterResponse> | FormStandardRegisterResponse>("/documents/form-standard/register", { params });
    return unwrapEnvelope(response.data);
  }

  async createDocument(payload: { leadId?: string; orderId?: string; candidateId?: string; docType: string; status?: string; fileUrl?: string; storageBucket?: string; issueDate?: string; expiryDate?: string }) {
    const response = await this.http.post<ApiEnvelope<DocumentRecord> | DocumentRecord>("/documents", payload);
    return unwrapEnvelope(response.data);
  }

  async uploadOrderDocument(payload: {
    orderId: string;
    file: File;
    docType?: string;
    issueDate?: string;
    expiryDate?: string;
    onUploadProgress?: (progress: number) => void;
  }): Promise<DocumentRecord> {
    const formData = new FormData();
    formData.append("file", payload.file);
    if (payload.docType) formData.append("docType", payload.docType);
    if (payload.issueDate) formData.append("issueDate", payload.issueDate);
    if (payload.expiryDate) formData.append("expiryDate", payload.expiryDate);
    const response = await this.http.post<ApiEnvelope<DocumentRecord> | DocumentRecord>(
      `/documents/order/${payload.orderId}/upload`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (!payload.onUploadProgress || !event.total) return;
          payload.onUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      }
    );
    return unwrapEnvelope(response.data);
  }

  async unlinkFormStandardDocument(leadId: string): Promise<void> {
    await this.http.delete(`/documents/form-standard/${leadId}`);
  }

  async deleteOrderDocument(id: string): Promise<{ documentId: string; orderId: string }> {
    const response = await this.http.delete<ApiEnvelope<{ documentId: string; orderId: string }> | { documentId: string; orderId: string }>(
      `/documents/order/${id}`,
    );
    return unwrapEnvelope(response.data);
  }

  async uploadLeadDocument(payload: {
    leadId: string;
    file: File;
    docType: string;
    issueDate?: string;
    expiryDate?: string;
    onUploadProgress?: (progress: number) => void;
  }): Promise<DocumentRecord> {
    const formData = new FormData();
    formData.append("file", payload.file);
    formData.append("docType", payload.docType);
    if (payload.issueDate) formData.append("issueDate", payload.issueDate);
    if (payload.expiryDate) formData.append("expiryDate", payload.expiryDate);
    const response = await this.http.post<ApiEnvelope<DocumentRecord> | DocumentRecord>(
      `/documents/lead/${payload.leadId}/upload`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (!payload.onUploadProgress || !event.total) return;
          payload.onUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      }
    );
    return unwrapEnvelope(response.data);
  }

  async deleteLeadDocument(id: string): Promise<{ documentId: string; leadId: string }> {
    const response = await this.http.delete<ApiEnvelope<{ documentId: string; leadId: string }> | { documentId: string; leadId: string }>(
      `/documents/lead/${id}`,
    );
    return unwrapEnvelope(response.data);
  }

  // ── Staging-first upload flow ─────────────────────────────────────────────

  async stageFormStandard(payload: {
    file: File;
    onUploadProgress?: (progress: number) => void;
  }): Promise<FormStandardStageResult> {
    const formData = new FormData();
    formData.append("file", payload.file);
    const response = await this.http.post<ApiEnvelope<FormStandardStageResult> | FormStandardStageResult>(
      "/documents/form-standard/upload-pending",
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (!payload.onUploadProgress || !event.total) return;
          payload.onUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      }
    );
    return unwrapEnvelope(response.data);
  }

  async getPendingDownloadUrl(pendingId: string, download = false): Promise<{ url: string; filename: string } | null> {
    const qs = download ? "?download=true" : "";
    const res = await this.http.get<
      ApiEnvelope<{ url: string | null; filename?: string }> | { url: string | null; filename?: string }
    >(`/documents/form-standard/pending/${pendingId}/download-url${qs}`);
    const resolved = unwrapEnvelope(res.data);
    if (!resolved.url) return null;
    return { url: resolved.url, filename: resolved.filename ?? `pending-${pendingId}` };
  }

  async openPendingEditSession(pendingId: string): Promise<PendingEditSessionOpenResult> {
    const res = await this.http.post<ApiEnvelope<PendingEditSessionOpenResult> | PendingEditSessionOpenResult>(
      `/documents/form-standard/pending/${pendingId}/edit-session`,
    );
    return unwrapEnvelope(res.data);
  }

  async pollPendingEditSession(pendingId: string): Promise<PendingEditSessionStatus> {
    const res = await this.http.get<ApiEnvelope<PendingEditSessionStatus> | PendingEditSessionStatus>(
      `/documents/form-standard/pending/${pendingId}/edit-session/status`,
    );
    return unwrapEnvelope(res.data);
  }

  async closePendingEditSession(pendingId: string): Promise<void> {
    await this.http.delete(`/documents/form-standard/pending/${pendingId}/edit-session`);
  }

  async verifyPending(pendingId: string, leadId?: string): Promise<VerifyPendingResult> {
    const qs = leadId ? `?leadId=${encodeURIComponent(leadId)}` : "";
    const res = await this.http.post<ApiEnvelope<VerifyPendingResult> | VerifyPendingResult>(
      `/documents/form-standard/pending/${pendingId}/verify${qs}`,
    );
    return unwrapEnvelope(res.data);
  }

  async commitPendingForm(pendingId: string, payload: CommitPendingFormPayload): Promise<DocumentRecord> {
    const res = await this.http.post<ApiEnvelope<DocumentRecord> | DocumentRecord>(
      `/documents/form-standard/pending/${pendingId}/commit`,
      payload,
    );
    return unwrapEnvelope(res.data);
  }

  async cancelPending(pendingId: string): Promise<void> {
    await this.http.delete(`/documents/form-standard/pending/${pendingId}`);
  }

  async getFormExtractionStatus(leadId: string): Promise<{ status: FormExtractionStatus }> {
    const response = await this.http.get<ApiEnvelope<{ status: FormExtractionStatus }> | { status: FormExtractionStatus }>(
      `/leads/${leadId}/form-extraction-status`,
    );
    return unwrapEnvelope(response.data);
  }

  async updateDocument(id: string, patch: Record<string, unknown>) {
    const response = await this.http.patch<ApiEnvelope<DocumentRecord> | DocumentRecord>(`/documents/${id}`, patch);
    return unwrapEnvelope(response.data);
  }

  async verifyDocument(id: string, body: { action: "approve" | "reject"; rejectionReason?: string }) {
    const response = await this.http.patch<ApiEnvelope<DocumentRecord> | DocumentRecord>(`/documents/${id}/verify`, body);
    return unwrapEnvelope(response.data);
  }

  /**
   * Resolve a document to a usable URL.
   *
   * For R2 documents the backend returns a short-lived presigned URL. The
   * caller opens or embeds that URL directly — the browser navigates to it
   * natively, which avoids the CORS issue that arises when axios follows a
   * cross-origin redirect to R2.
   *
   * For local-disk documents the backend returns { url: null }; in that case
   * this method falls back to fetching the file as a blob through the streaming
   * endpoint and building a local object URL.
   */
  async getDocumentUrl(id: string, download = false): Promise<{ url: string; filename: string; isObjectUrl: boolean }> {
    const qs = download ? "?download=true" : "";
    const result = await this.http.get<
      ApiEnvelope<{ url: string | null; filename?: string }> | { url: string | null; filename?: string }
    >(`/documents/${id}/download-url${qs}`);
    const resolved = unwrapEnvelope(result.data);
    if (resolved.url) {
      return { url: resolved.url, filename: resolved.filename ?? `document-${id}`, isObjectUrl: false };
    }
    // Local disk fallback — stream through backend and create an object URL
    const endpoint = download ? "download" : "file";
    const response = await this.http.get<Blob>(`/documents/${id}/${endpoint}`, { responseType: "blob" });
    const filename = parseFilenameFromContentDisposition(response.headers["content-disposition"]) ?? `document-${id}`;
    return { url: window.URL.createObjectURL(response.data), filename, isObjectUrl: true };
  }

  async getDocumentFile(id: string, mode: "file" | "download" = "file") {
    const response = await this.http.get<Blob>(`/documents/${id}/${mode}`, {
      responseType: "blob"
    });
    const filename = parseFilenameFromContentDisposition(response.headers["content-disposition"]) ?? `document-${id}`;
    return { blob: response.data, filename };
  }

  /** The costs of every application of a person. The changes below answer with the same list. */
  async listCosts(leadId: string) {
    const response = await this.http.get<ApiEnvelope<CostRecord[]> | CostRecord[]>(`/training-finance/lead/${leadId}`);
    return unwrapEnvelope(response.data);
  }

  /** `expectedRevision` is the record's `agreementRevision`, or 0 when there is none yet. */
  async saveAgreement(applicationId: string, payload: { requestId: string; expectedRevision: number; amountDue: number | null; currency: CostCurrency; orderType: string | null }) {
    const response = await this.http.put<ApiEnvelope<CostRecord[]> | CostRecord[]>(`/training-finance/applications/${applicationId}/agreement`, payload);
    return unwrapEnvelope(response.data);
  }

  async addReceipt(applicationId: string, payload: { requestId: string; amount: number; reference: string | null }) {
    const response = await this.http.post<ApiEnvelope<CostRecord[]> | CostRecord[]>(`/training-finance/applications/${applicationId}/receipts`, payload);
    return unwrapEnvelope(response.data);
  }

  /** With a reason the receipt is rejected, without one it is confirmed. */
  async decideReceipt(id: string, payload: { requestId: string; reason?: string }) {
    const response = await this.http.post<ApiEnvelope<CostRecord[]> | CostRecord[]>(`/training-finance/receipts/${id}/${payload.reason ? "reject" : "confirm"}`, payload);
    return unwrapEnvelope(response.data);
  }

  async deleteCosts(id: string) {
    await this.http.delete(`/training-finance/${id}`);
  }

  async listRegionGroups() {
    const response = await this.http.get<ApiEnvelope<RegionGroup[]> | RegionGroup[]>("/region-groups");
    return unwrapEnvelope(response.data);
  }

  async listRegionGroupProvinces() {
    const response = await this.http.get<ApiEnvelope<VietnamProvinceOption[]> | VietnamProvinceOption[]>("/region-groups/provinces");
    return unwrapEnvelope(response.data);
  }

  async createRegionGroup(payload: UpsertRegionGroupPayload) {
    const response = await this.http.post<ApiEnvelope<RegionGroup> | RegionGroup>("/region-groups", payload);
    return unwrapEnvelope(response.data);
  }

  async updateRegionGroup(id: string, payload: UpsertRegionGroupPayload) {
    const response = await this.http.put<ApiEnvelope<RegionGroup> | RegionGroup>(`/region-groups/${id}`, payload);
    return unwrapEnvelope(response.data);
  }

  async deleteRegionGroup(id: string): Promise<void> {
    await this.http.delete(`/region-groups/${id}`);
  }

  async getPipeline(params: { offset: number; limit: number; stage?: string; search?: string }) {
    const response = await this.http.get<ApiEnvelope<PipelineResponse> | PipelineResponse>("/pipeline", { params });
    return unwrapEnvelope(response.data);
  }

  async listUsers(params: { offset: number; limit: number; search?: string; role?: string; isActive?: boolean }) {
    const response = await this.http.get<ApiEnvelope<AdminUserListResponse> | AdminUserListResponse>("/users", { params });
    return unwrapEnvelope(response.data);
  }

  async getUser(id: string) {
    const response = await this.http.get<ApiEnvelope<AdminUser> | AdminUser>(`/users/${id}`);
    return unwrapEnvelope(response.data);
  }

  async createUser(payload: { username: string; password: string; role?: string; isActive?: boolean }) {
    const credential = await this.encryptPasswordCredential(payload.password);
    const { password: _password, ...rest } = payload;
    const response = await this.http.post<ApiEnvelope<AdminUser> | AdminUser>("/users", {
      ...rest,
      ...credential
    });
    return unwrapEnvelope(response.data);
  }

  async updateUser(id: string, payload: { username?: string; password?: string; role?: string; isActive?: boolean }) {
    const { password, ...rest } = payload;
    const body = password
      ? {
          ...rest,
          ...(await this.encryptPasswordCredential(password))
        }
      : rest;
    const response = await this.http.patch<ApiEnvelope<AdminUser> | AdminUser>(`/users/${id}`, body);
    return unwrapEnvelope(response.data);
  }

  async getAdminSystemStatus() {
    const response = await this.http.get<ApiEnvelope<AdminSystemStatus> | AdminSystemStatus>("/admin/system-status");
    return unwrapEnvelope(response.data);
  }

  async getUiTextOverrides(): Promise<UiTextRuntimeOverride[]> {
    const response = await this.http.get<ApiEnvelope<UiTextRuntimeOverride[]> | UiTextRuntimeOverride[]>("/ui-text/overrides");
    return unwrapEnvelope(response.data);
  }

  async listAdminUiTextOverrides(params: { search?: string; screen?: string; slot?: string; status?: string } = {}) {
    const response = await this.http.get<ApiEnvelope<AdminUiTextOverrideListResponse> | AdminUiTextOverrideListResponse>(
      "/admin/ui-text",
      { params }
    );
    return unwrapEnvelope(response.data);
  }

  async updateAdminUiTextOverride(key: string, payload: UpdateUiTextOverridePayload): Promise<AdminUiTextOverride> {
    const response = await this.http.patch<ApiEnvelope<AdminUiTextOverride> | AdminUiTextOverride>(
      `/admin/ui-text/${encodeURIComponent(key)}`,
      payload
    );
    return unwrapEnvelope(response.data);
  }

  async resetAdminUiTextOverride(key: string): Promise<void> {
    await this.http.delete(`/admin/ui-text/${encodeURIComponent(key)}`);
  }

  async getActiveUiTemplate(): Promise<UiTemplateRuntime | null> {
    const response = await this.http.get<ApiEnvelope<UiTemplateRuntime | null> | UiTemplateRuntime | null>("/ui-templates/active");
    return unwrapEnvelope(response.data) ?? null;
  }

  /** Login-page variant: tokens and CSS only, never custom JS. */
  async getPublicUiTemplate(): Promise<UiTemplateRuntime | null> {
    const response = await this.http.get<ApiEnvelope<UiTemplateRuntime | null> | UiTemplateRuntime | null>("/ui-templates/active/public");
    return unwrapEnvelope(response.data) ?? null;
  }

  async listAdminUiTemplates(): Promise<AdminUiTemplateListResponse> {
    const response = await this.http.get<ApiEnvelope<AdminUiTemplateListResponse> | AdminUiTemplateListResponse>("/admin/ui-templates");
    return unwrapEnvelope(response.data);
  }

  async createAdminUiTemplate(payload: UiTemplatePayload): Promise<AdminUiTemplate> {
    const response = await this.http.post<ApiEnvelope<AdminUiTemplate> | AdminUiTemplate>("/admin/ui-templates", payload);
    return unwrapEnvelope(response.data);
  }

  async updateAdminUiTemplate(id: string, payload: Partial<UiTemplatePayload>): Promise<AdminUiTemplate> {
    const response = await this.http.patch<ApiEnvelope<AdminUiTemplate> | AdminUiTemplate>(
      `/admin/ui-templates/${encodeURIComponent(id)}`,
      payload
    );
    return unwrapEnvelope(response.data);
  }

  async activateAdminUiTemplate(id: string): Promise<AdminUiTemplate> {
    const response = await this.http.post<ApiEnvelope<AdminUiTemplate> | AdminUiTemplate>(
      `/admin/ui-templates/${encodeURIComponent(id)}/activate`
    );
    return unwrapEnvelope(response.data);
  }

  async deactivateAdminUiTemplates(): Promise<void> {
    await this.http.post("/admin/ui-templates/deactivate");
  }

  async deleteAdminUiTemplate(id: string): Promise<void> {
    await this.http.delete(`/admin/ui-templates/${encodeURIComponent(id)}`);
  }

  async listAdminAuditLogs(params: { limit: number; action?: string; targetType?: string }) {
    const response = await this.http.get<ApiEnvelope<AdminAuditLogListResponse> | AdminAuditLogListResponse>("/admin/audit-logs", { params });
    return unwrapEnvelope(response.data);
  }

  async listAdminSessions(params: { limit: number; includeRevoked?: boolean }) {
    const response = await this.http.get<ApiEnvelope<AdminSessionListResponse> | AdminSessionListResponse>("/admin/sessions", { params });
    return unwrapEnvelope(response.data);
  }

  async revokeAdminSession(id: string) {
    const response = await this.http.delete<ApiEnvelope<{ success: boolean; sessionId: string; revokedAt: string }> | { success: boolean; sessionId: string; revokedAt: string }>(`/admin/sessions/${id}`);
    return unwrapEnvelope(response.data);
  }

  async revokeAllUserSessions(userId: string) {
    const response = await this.http.delete<
      ApiEnvelope<{ success: boolean; userId: string; revokedCount: number }> | { success: boolean; userId: string; revokedCount: number }
    >(`/admin/users/${userId}/sessions`);
    return unwrapEnvelope(response.data);
  }

  async deactivateUser(userId: string) {
    const response = await this.http.post<
      ApiEnvelope<{ success: boolean; userId: string; isActive: boolean; revokedCount: number }> | { success: boolean; userId: string; isActive: boolean; revokedCount: number }
    >(`/admin/users/${userId}/deactivate`, {});
    return unwrapEnvelope(response.data);
  }

  // CNV integration is no longer surfaced in the UI. The methods below remain
  // so the API client surface stays stable for any future re-enablement, but
  // no admin screen consumes them today. Do not add new UI callers.
  async testCnvToken() {
    const response = await this.http.get<ApiEnvelope<{ success: boolean; tokenPrefix: string | null }> | { success: boolean; tokenPrefix: string | null }>("/cnv/webhook-admin/test-token");
    return unwrapEnvelope(response.data);
  }

  async getCnvConnectionStatus() {
    const response = await this.http.get<ApiEnvelope<CnvConnectionStatus> | CnvConnectionStatus>("/cnv/webhook-admin/status");
    return unwrapEnvelope(response.data);
  }

  async getCnvConnectLink() {
    const response = await this.http.post<ApiEnvelope<{ success: boolean; url: string }> | { success: boolean; url: string }>("/cnv/webhook-admin/connect-link");
    return unwrapEnvelope(response.data);
  }

  async getCnvInfo() {
    const response = await this.http.get<ApiEnvelope<{ success: boolean; result: unknown }> | { success: boolean; result: unknown }>("/cnv/webhook-admin/info");
    return unwrapEnvelope(response.data);
  }

  async listCnvCustomers(params: Record<string, string | number | boolean | undefined> = {}) {
    const response = await this.http.get<ApiEnvelope<CnvCustomersResponse> | CnvCustomersResponse>("/cnv/webhook-admin/customers", { params });
    return unwrapEnvelope(response.data);
  }

  async listCnvProducts(params: Record<string, string | number | boolean | undefined> = {}) {
    const response = await this.http.get<ApiEnvelope<CnvResourceListResponse> | CnvResourceListResponse>("/cnv/webhook-admin/products", { params });
    return unwrapEnvelope(response.data);
  }

  async listCnvOrders(params: Record<string, string | number | boolean | undefined> = {}) {
    const response = await this.http.get<ApiEnvelope<CnvResourceListResponse> | CnvResourceListResponse>("/cnv/webhook-admin/orders", { params });
    return unwrapEnvelope(response.data);
  }

  async listCnvCustomCollections(params: Record<string, string | number | boolean | undefined> = {}) {
    const response = await this.http.get<ApiEnvelope<CnvResourceListResponse> | CnvResourceListResponse>("/cnv/webhook-admin/custom-collections", { params });
    return unwrapEnvelope(response.data);
  }

  async listCnvSmartCollections(params: Record<string, string | number | boolean | undefined> = {}) {
    const response = await this.http.get<ApiEnvelope<CnvResourceListResponse> | CnvResourceListResponse>("/cnv/webhook-admin/smart-collections", { params });
    return unwrapEnvelope(response.data);
  }

  async registerCnvWebhook() {
    const response = await this.http.post<ApiEnvelope<{ success: boolean; result: unknown }> | { success: boolean; result: unknown }>("/cnv/webhook-admin/register");
    return unwrapEnvelope(response.data);
  }

  async removeCnvWebhook() {
    const response = await this.http.delete<ApiEnvelope<{ success: boolean; result: unknown }> | { success: boolean; result: unknown }>("/cnv/webhook-admin/remove");
    return unwrapEnvelope(response.data);
  }

  async disconnectCnv() {
    const response = await this.http.delete<ApiEnvelope<{ success: boolean; disconnected: boolean }> | { success: boolean; disconnected: boolean }>("/cnv/webhook-admin/disconnect");
    return unwrapEnvelope(response.data);
  }
}

export const apiClient = new SocialCrmApiClient();
