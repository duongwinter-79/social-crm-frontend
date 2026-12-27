export type UserRole = "admin" | "recruiter" | "document_staff" | "finance_staff" | "user" | "staff";

export interface ApiEnvelope<T> {
  data: T;
  statusCode: number;
  message?: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
}

export interface AuthUser {
  userId: string;
  username: string;
  roles: UserRole[];
}

export interface AdminUser {
  id: string;
  username: string;
  role: UserRole;
  isActive: boolean;
}

export interface AdminUserListResponse {
  data: AdminUser[];
  total: number;
}

export interface AdminAuditLog {
  id: string;
  actorUserId: string;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: string;
}

export interface AdminAuditLogListResponse {
  data: AdminAuditLog[];
  total: number;
}

export interface AdminSessionRecord {
  id: string;
  sessionId: string;
  userId: string;
  username?: string | null;
  userRole?: string | null;
  isActiveUser?: boolean | null;
  createdAt?: string;
  updatedAt?: string;
  expiresAt?: string;
  revokedAt?: string | null;
  lastUsedAt?: string | null;
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface AdminSessionListResponse {
  data: AdminSessionRecord[];
  total: number;
}

export interface AdminSystemStatus {
  backend: {
    generatedAt: string;
    nodeEnv: string;
    port: number;
  };
  auth: {
    totalUsers: number;
    activeUsers: number;
    activeSessions: number;
  };
  integrations: {
    zaloEnabled: boolean;
    cnvEnabled: boolean;
  };
  cnv: {
    ssoBaseUrl?: string;
    apiBaseUrl: string;
    webhookUrlConfigured: boolean;
    verifyTokenConfigured: boolean;
    clientIdConfigured: boolean;
    redirectUriConfigured?: boolean;
    scope?: string;
    tokenGrantType?: string;
    accountIdSuffix?: string | null;
  };
}

export type UiTextSlot =
  | "nav"
  | "header"
  | "subtitle"
  | "label"
  | "button"
  | "helper"
  | "empty_state"
  | "warning"
  | "toast";

export interface UiTextRegistryEntry {
  key: string;
  namespace: string;
  screen: string;
  slot: UiTextSlot;
  defaultText: {
    en: string;
    vi: string;
  };
  maxLength?: number;
  variables?: string[];
  description?: string;
}

export interface UiTextRuntimeOverride {
  key: string;
  enOverride: string | null;
  viOverride: string | null;
  updatedAt?: string;
}

export interface AdminUiTextOverride extends UiTextRuntimeOverride {
  id: string;
  isActive: boolean;
  updatedByUserId?: string | null;
  updatedByUsername?: string | null;
  createdAt?: string;
  registry?: UiTextRegistryEntry | null;
  hasOverride: boolean;
}

export interface AdminUiTextOverrideListResponse {
  data: AdminUiTextOverride[];
  total: number;
}

export interface UpdateUiTextOverridePayload {
  enOverride?: string | null;
  viOverride?: string | null;
  isActive?: boolean;
}

export type UiTemplateColorKey = "accent" | "neutral" | "success" | "warning" | "danger";

export interface UiTemplateTokens {
  colors?: Partial<Record<UiTemplateColorKey, string>>;
  fontFamily?: string;
  brandName?: string;
  brandTagline?: string;
  logoUrl?: string;
}

/** One content block placed on a laid-out screen. */
export interface UiLayoutBlock {
  id: string;
  /** Omitted means full width. */
  width?: "half";
  /** Omitted means shown. */
  hidden?: true;
}

export interface UiLayoutTab {
  id: string;
  /** Only for tabs a template adds; built-in tabs are renamed on the UI-text screen. */
  label?: { en?: string; vi?: string };
  blocks: UiLayoutBlock[];
}

export interface UiScreenLayout {
  version: 1;
  tabs: UiLayoutTab[];
}

/** Drag-and-drop screen layouts; a screen that is absent keeps its built-in layout. */
export interface UiTemplateLayouts {
  leadDetails?: UiScreenLayout;
}

/** Active template as served to the app; `layouts`, `customCss` and `customJs` are absent on the public (login-page) variant. */
export interface UiTemplateRuntime {
  id: string;
  name: string;
  tokens: UiTemplateTokens;
  layouts?: UiTemplateLayouts;
  customCss?: string | null;
  customJs?: string | null;
  updatedAt?: string;
}

export interface AdminUiTemplate {
  id: string;
  name: string;
  description: string | null;
  tokens: UiTemplateTokens;
  layouts?: UiTemplateLayouts;
  customCss: string | null;
  customJs: string | null;
  isActive: boolean;
  updatedByUserId?: string | null;
  updatedByUsername?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUiTemplateListResponse {
  data: AdminUiTemplate[];
  total: number;
}

export interface UiTemplatePayload {
  name: string;
  description?: string | null;
  tokens?: UiTemplateTokens;
  /** A screen set to null goes back to its built-in layout. */
  layouts?: { leadDetails?: UiScreenLayout | null };
  customCss?: string | null;
  customJs?: string | null;
}

export interface CnvConnectionStatus {
  connected: boolean;
  accountId?: string | null;
  accountIdSuffix?: string | null;
  redirectUriConfigured: boolean;
  ssoBaseUrl: string;
  apiBaseUrl: string;
  scope: string;
  tokenGrantType: string;
  connection?: {
    connectedAt?: string;
    expiresAt?: string | null;
    lastVerifiedAt?: string | null;
    verifiedUserId?: string | null;
    verifiedUsername?: string | null;
    connectedByUserId?: string;
    connectedByUsername?: string;
  } | null;
}

export interface CnvCustomer {
  id: number;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  avatar?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  points?: number;
  exp_points?: number;
  total_spending?: number;
  total_points?: number;
  addresses?: unknown[];
  [key: string]: unknown;
}

export interface CnvCustomersResponse {
  success: boolean;
  result: {
    customers?: CnvCustomer[];
    [key: string]: unknown;
  };
}

export interface CnvResourceListResponse {
  success: boolean;
  result: Record<string, unknown>;
}

export interface DashboardStats {
  totalLeads: number;
  totalThreads: number;
  totalCandidates?: number;
  totalApplications?: number;
  totalDocuments?: number;
  leadsByStatus?: Record<string, number>;
  applicationsByStatus?: Record<string, number>;
  documentsByStatus?: Record<string, number>;
  workflowSummary?: Record<string, number>;
}

export interface HealthStatus {
  status: string;
  info?: Record<string, unknown>;
  error?: Record<string, unknown>;
  details?: Record<string, unknown>;
}

export interface Thread {
  id: string;
  /** Null until staff say who it is ("Chưa liên kết hồ sơ"). */
  lead_id: string | null;
  channel: string;
  status: string;
  analyzeStatus: string;
  externalId?: string | null;
  /** The person's name on the platform. */
  displayName?: string | null;
  lastMessageAt?: string | null;
  lastAiExtractedAt?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MessageRecord {
  id: string;
  thread_id: string;
  direction: string;
  type: string;
  content?: string | null;
  mediaUrl?: string | null;
  thumbnailUrl?: string | null;
  rawPayload?: Record<string, unknown> | null;
  externalId?: string | null;
  /** When the platform says it was sent. Conversations sort by this. */
  sentAt?: string;
  /** Live events only: the reply this message came from. */
  clientId?: string;
  aiScannedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type LeadArchiveReason = "mistake" | "inactive" | "duplicate";

/** One of two records that may be the same person. */
export interface DuplicateLead {
  id: string;
  fullName: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  leadSource: string | null;
  status: string;
  createdAt: string;
  duplicatePhoneReason: string | null;
  /** What it holds besides a name, a phone and a source. */
  holds: Array<"form" | "conversation" | "application" | "document" | "money" | "care" | "work" | "merged">;
}

export interface LeadDuplicates {
  main: DuplicateLead;
  others: Array<DuplicateLead & {
    /** Why it cannot be merged into the main record. */
    blocked: "archived" | "phone" | "name" | "birth_date" | "departed" | "has_data" | null;
    /** The main record could be merged into this one instead. */
    canBeMain: boolean;
  }>;
  merged: Array<{ id: string; fullName: string | null; archivedAt: string }>;
}

export interface Lead {
  id: string;
  /** Channel identity name — primary header in UI (Zalo display_name or "Zalo:<id>" fallback). */
  displayName?: string | null;
  /** Legal / real full name entered by staff or captured from form submissions. Shown below displayName. */
  fullName?: string | null;
  phone?: string | null;
  source: string;
  /** Where the person came from. Empty means the chat channel in `source`. */
  leadSource?: LeadAcquisitionSource | "excel" | null;
  /** The Excel row the person was created from. */
  importDetails?: { address?: string; work?: Record<string, string> } | null;
  heightCm?: number | null;
  weightKg?: number | null;
  sourceUserId?: string | null;
  region?: string | null;
  tags?: string[] | null;
  status: string;
  aiExtractedData?: Record<string, unknown> | null;
  verifiedProfileData?: Record<string, unknown> | null;
  leadScore?: number | null;
  leadClassification?: string | null;
  // Typed manifest columns surfaced for the leads-list redesign. Backend
  // already stores these; some are also resolvable from verifiedProfileData
  // / aiExtractedData when the typed column is null.
  birthYear?: number | null;
  /** YYYY-MM-DD, as saved in the form. */
  dateOfBirth?: string | null;
  gender?: "male" | "female" | null;
  experienceLevel?: "excellent" | "good" | "basic" | "none" | "undisclosed" | null;
  experienceYears?: number | null;
  hasWorkedAbroad?: boolean | null;
  hasPassport?: boolean | null;
  assigneeUserId?: string | null;
  assignee?: { id: string; username: string; role?: string } | null;
  // Disqualification metadata — populated only while status === 'disqualified'.
  disqualifiedAt?: string | null;
  disqualifiedByUserId?: string | null;
  disqualifiedByUsername?: string | null;
  disqualifiedReason?: string | null;
  previousStatus?: string | null;
  // Archive. Set only while the lead is out of the working lists.
  archivedAt?: string | null;
  archivedByUsername?: string | null;
  archivedReason?: LeadArchiveReason | null;
  archivedNote?: string | null;
  /** The main lead, when this one is archived as a duplicate. */
  archivedDuplicateOfId?: string | null;
  // Paused: the step stays, but nothing about the person can move until resumed.
  pausedAt?: string | null;
  pausedBy?: string | null;
  pausedReason?: string | null;
  // Priority handling. Never part of the lead score.
  priorityAt?: string | null;
  priorityBy?: string | null;
  priorityReason?: string | null;
  verifiedKeys?: string[] | null;
  /** Last FORM CHUẨN export (ISO). */
  formExportedAt?: string | null;
  /** List rows only: exported, no signed FORM_STANDARD uploaded yet ("Đã xuất form · chờ ký"). */
  formAwaitingSignature?: boolean;
  createdAt?: string;
  updatedAt?: string;
  threads?: Thread[];
}

/** Work conditions the candidate list can be narrowed to. */
export type LeadCondition = "awaiting_interview" | "no_flight" | "departure_due" | "issue" | "paused" | "priority";
export type LeadLevel = "HOT" | "WARM" | "COLD" | "NONE";
export type LeadSort = "newest" | "oldest" | "score";

export interface LeadWorkFilter {
  level?: LeadLevel;
  condition?: LeadCondition;
  sort?: LeadSort;
}

export interface LeadHistoryEntry {
  id: string;
  at: string;
  actor: string;
  /** Done by the CRM itself. */
  system: boolean;
  action: string;
  reason?: string;
  from?: string;
  to?: string;
  /** Names of the changed fields, never their values. */
  fields?: string[];
  docType?: string;
  /** The side of the file that was checked. */
  topic?: string;
  orderId?: string;
  orderName?: string;
  closedAs?: string;
  situation?: string;
  /** The positions the person and the factory chose, by name. */
  positions?: { worker: string | null; factory: string | null };
  /** The criterion an exception is about, and the factory's answer. */
  criterion?: Criterion;
  response?: FactoryResponse;
  dates?: Record<string, string | null>;
  excel?: { sheet: string; row: number; sourceLabel?: string };
}

/** Column number by field name. */
export type ExcelMapping = Record<string, number>;

export interface ExcelSheetPreview {
  name: string;
  width: number;
  totalRows: number;
  headerRow: number;
  /** The first rows with content. `mapping` is the guess if that row holds the headings. */
  rows: Array<{ number: number; cells: Record<string, string>; mapping: ExcelMapping }>;
}

export interface ExcelImport {
  id: string;
  filename: string;
  sheet: string;
  status: "preview" | "applied";
  totalRows: number;
  readyRows: number;
  createdRows: number;
  expiresAt: string;
}

export interface ExcelImportRow {
  row: number;
  ready: boolean;
  /** The person created, or the one who already has this phone. */
  lead_id: string | null;
  person: {
    fullName: string;
    phone: string;
    leadSource: string;
    sourceLabel?: string;
    birthDate?: string;
    birthYear?: number;
    gender?: "male" | "female";
    heightCm?: number;
    weightKg?: number;
    problems: Array<{ field: string; code: string }>;
    notes: Array<{ field: string; code: string }>;
  };
}

export interface DashboardIntake {
  from: string;
  to: string;
  received: number;
  hot: number;
  awaitingInterview: number;
  perDay: Array<{ day: string; count: number }>;
  bySource: Array<{ source: string; count: number }>;
}

export interface LeadNote {
  id: string;
  text: string;
  authorUsername: string;
  createdAt: string;
}

export interface DepartureCorrection {
  id: string;
  /** `undo`: confirmed by mistake, the person has not left. */
  kind: "date" | "undo";
  previousDate: string | null;
  correctDate: string | null;
  reason: string;
  evidence: string;
  applicationRevision: number;
  status: "pending" | "approved" | "rejected";
  requestedBy: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

export type ReviewTopic = "order" | "documents" | "cost";
export type ReviewStatus = "unchecked" | "ok" | "issue";

/** One side of a file: not checked yet, ok, or an issue somebody has to solve. */
export interface LeadReview {
  topic: ReviewTopic;
  status: ReviewStatus;
  /** It was ok, but what that was based on has changed. */
  outdated: boolean;
  /** Whether "ok" can be saved now. */
  evidence: boolean;
  reason: string | null;
  assigneeUserId: string | null;
  assignee: string | null;
  dueOn: string | null;
  /** Send it back as `expectedRevision`. 0: nothing saved yet. */
  revision: number;
  updatedBy: string | null;
  updatedAt: string | null;
}

export type CareStatus = "new" | "contacted" | "working" | "resolved";

/** A person who has left, in the care list. */
export interface CareRow {
  leadId: string;
  name: string;
  code: string | null;
  applicationId: string | null;
  orderName: string | null;
  departedOn: string | null;
  status: CareStatus;
  ownerUserId: string | null;
  owner: string | null;
  lastContactOn: string | null;
  nextContactOn: string | null;
  issue: string | null;
  due: boolean;
}

export interface CareNote {
  id: string;
  /** `update` is written by the CRM when the details change. */
  kind: "contact" | "note" | "update";
  contactedOn: string | null;
  text: string | null;
  changes: string[] | null;
  authorUsername: string;
  createdAt: string;
}

export interface CareRecord extends CareRow {
  /** The number in the recruitment record. `phone` is how to reach the person now. */
  leadPhone: string | null;
  phone: string | null;
  channel: string | null;
  contactDetail: string | null;
  /** Send it back as `expectedRevision`. 0: nothing saved yet. */
  revision: number;
  notes: CareNote[];
}

export interface CareQuery {
  offset: number;
  limit: number;
  search?: string;
  /** YYYY-MM */
  month?: string;
  /** A user id, or `none`. */
  owner?: string;
  status?: CareStatus;
  due?: boolean;
}

export interface SavedOrder {
  order_id: string;
  createdAt: string;
  order?: Order;
}

/** Which position of an order the person would like, and which one the factory chose. */
export interface PositionChoice {
  order_id: string;
  worker_position_id: string | null;
  factory_position_id: string | null;
  updatedBy: string;
  updatedAt: string;
}

/** Not a nomination: it keeps no slot. */
export interface ReserveRegistration {
  id: string;
  order_id: string;
  registeredAt: string;
  registeredBy: string;
  order?: Order;
}

export interface DocumentVersion {
  id: string;
  versionNumber: number;
  status: string;
  uploadedBy: string | null;
  createdAt: string;
  current: boolean;
}

export interface ThreadSummary extends Thread {
  lead?: Lead | null;
  lastMessage?: MessageRecord | null;
  messageCount: number;
  unscannedTextCount: number;
  /** Replies that failed or were never confirmed. */
  unsentCount?: number;
  /** Customer messages the signed-in person has not read. Only from `/connect`. */
  unreadCount?: number;
  /** Version of the contact's photo. Null when there is none. Only from `/connect`. */
  avatar?: string | null;
  /** This lead's conversations, this one included. There can be several on one channel. Only from `/connect`. */
  leadThreads?: Array<{ id: string; channel: string; displayName?: string | null }>;
}

export interface ThreadListResponse {
  data: ThreadSummary[];
  total: number;
}

export interface MessageListResponse {
  data: MessageRecord[];
  total: number;
}

export interface LeadListResponse {
  data: Lead[];
  total: number;
}

export type ImportBatchStatus =
  | "pending_review"
  | "applying"
  | "completed"
  | "cancelled"
  | "failed";

export type ImportRowDedupStatus = "new" | "duplicate" | "error";

export interface ImportBatch {
  id: string;
  filename: string;
  uploadedByUserId?: string | null;
  uploadedByUsername?: string | null;
  status: ImportBatchStatus;
  totalRows: number;
  willCreateRows: number;
  willSkipRows: number;
  appliedRows: number;
  errorRows: number;
  appliedAt?: string | null;
  completedAt?: string | null;
  /** When the pending batch was last re-checked against the live leads table. */
  resyncedAt?: string | null;
  errorSummary?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  // Async AI extraction progress on the imported free-text notes. Only the
  // GET /:id endpoint populates these (cheap join). The list endpoint omits
  // them to keep the leads-imports table response fast.
  aiPending?: number;
  aiProcessed?: number;
  aiTotal?: number;
}

export interface ImportBatchRow {
  id: string;
  batch_id: string;
  sourceRow: number;
  mappedFields: {
    fullName?: string;
    phone?: string;
    unusablePhone?: string;
    leadSource?: string;
    rawSourceLabel?: string;
    gender?: "male" | "female";
    birthYear?: number;
    heightCm?: number;
    experienceField?: string;
    jobNeeds?: string;
  };
  freeText?: string | null;
  dedupStatus: ImportRowDedupStatus;
  dedupReason?: string | null;
  duplicateOfLeadId?: string | null;
  applied: boolean;
  createdLeadId?: string | null;
  /** VN-language warnings raised during parsing (e.g. note too long, value dropped). */
  validationWarnings?: string[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImportBatchListResponse {
  data: ImportBatch[];
  total: number;
}

export interface ImportNotes {
  general?: string;
  specialRequest?: string;
  profile?: string;
  experience?: string;
}

export interface ImportNotesSuggestion {
  id: string;
  fieldName: string;
  value: unknown;
  confidence: "high" | "medium" | "low";
  source: string;
  reason: string | null;
  extractedAt: string;
}

export interface ImportNotesLeadGroup {
  leadId: string;
  leadName: string | null;
  leadPhone: string | null;
  importNotes: ImportNotes | null;
  suggestions: ImportNotesSuggestion[];
}

export interface ZaloNameEnrichmentWorkerStatus {
  enabled: boolean;
  running: boolean;
  batchSize: number;
  tickMs: number | null;
  lastRunStartedAt: string | null;
  lastRunEndedAt: string | null;
  lastRunUpdated: number;
  lastRunSkipped: number;
  lastRunErrors: number;
  lastRunBatches: number;
  /** Live counters — updated after each batch while running === true. */
  currentUpdated: number;
  currentSkipped: number;
  currentErrors: number;
  currentBatches: number;
}

export interface AiExtractionWorkerStatus {
  enabled: boolean;
  running: boolean;
  tickMs: number;
  intervalMs: number;
  batchSize: number;
  lastTickStartedAt: string | null;
  lastTickEndedAt: string | null;
  lastTickThreadsProcessed: number;
  lastTickImportedLeadsProcessed: number;
}

export interface ImportBatchRowListResponse {
  data: ImportBatchRow[];
  total: number;
}

/** Body for PATCH /leads/:id/dossier. `null` clears a key. */
export interface LeadDossierPatch {
  typed?: Partial<Record<"address" | "hometownProvince" | "dateOfBirth", string | null>>;
  softFields?: Record<string, unknown>;
}

/** GET /leads/:id/form-standard/readiness. */
export interface FormStandardReadiness {
  /** Required fields the QUALIFIED → MATCHING gate still finds unverified. */
  requiredMissing: Array<{ key: string; labelVi: string }>;
  requiredTotal: number;
  formExportedAt: string | null;
  signedFormDocumentId: string | null;
  /** Exported, signed copy not uploaded yet — "Đã xuất form · chờ ký". */
  awaitingSignature: boolean;
}

export interface LeadQualificationSnapshot {
  leadId: string;
  intakeData: Record<string, unknown>;
  verifiedData: Record<string, unknown>;
  mergedData: Record<string, unknown>;
}

export interface LeadTransitions {
  current: string;
  /** Forward moves ("Move to …"). */
  allowed: string[];
  /** The one-step "Back" move: the previous status on the pipeline line, or null. */
  previous?: string | null;
  isTerminal: boolean;
  /** Step 6 — gatekeeper-blocked transitions with operator-facing reasons. */
  blocked?: { status: string; reason: string }[];
}

/**
 * Per-field AI extraction provenance returned by GET /leads/:id/ai-suggestions.
 * Drives the FieldWithProvenance UI on the lead workbench.
 */
export interface AiSuggestion {
  fieldName: string;
  value: unknown;
  confidence: "high" | "medium" | "low";
  source: "ai_llm" | "deterministic" | "webhook" | "import";
  sourceMessageIds: string[] | null;
  reason: string | null;
  extractedAt: string;
  appliedToVerifiedAt: string | null;
}

/**
 * One ranked order returned by GET /matching/suggest-for-lead/:leadId.
 * Implements PDF automation #2 (auto-suggest 3-5 best orders during screening).
 */
export interface LeadOrderSuggestion {
  id: string;
  name: string;
  description: string | null;
  region: string | null;
  industry: string | null;
  salaryRange: string | null;
  heightMin: number | null;
  acceptsReturnees: boolean | null;
  matchScore: number;
  isEligible: boolean;
  conclusion: string;
  preliminaryFit: "promising" | "needs_review" | "insufficient_data" | "not_fit";
  suggestedAction: string;
  missingRequirements: string[];
  flags: string[];
  rejectReason?: string;
  requiresManagerApproval: boolean;
  /** The position that fits best, on an order that has several. */
  position: { id: string; name: string } | null;
}

/**
 * One ranked candidate for an order — the order-first matching result from
 * `GET /matching/suggest-candidates/:orderId`. The inverse of
 * LeadOrderSuggestion.
 */
export interface OrderSuggestedCandidate {
  candidateId: string;
  candidateCode: string;
  leadId: string;
  name: string;
  phone: string | null;
  gender: string | null;
  age: number | null;
  height: number | null;
  leadScore: number | null;
  leadClassification: string | null;
  matchScore: number;
  isEligible: boolean;
  conclusion: string;
  flags: string[];
  rejectReason?: string;
  requiresManagerApproval: boolean;
  /** The position that fits best, on an order that has several. */
  position?: { id: string; name: string } | null;
}

/** What staff choose. */
export type OrderStatus = "draft" | "open" | "paused" | "closed";
/** What people see: an open order can also be past its deadline or full. */
export type OrderState = OrderStatus | "expired" | "full";

/** One kind of work on an order, with its own criteria and number of people. */
export interface OrderPosition {
  id: string;
  name: string;
  quantity: number;
  status: "open" | "stopped";
  /** `full`: every slot of the position is given out. */
  state: "open" | "stopped" | "full";
  slots: number;
  genderRequired: string;
  ageRange: { min: number; max: number };
  heightMin: number | null;
  weightMin: number | null;
  educationLevel: string | null;
  maritalStatusRequired: string | null;
  experienceRequired: boolean;
  acceptsReturnees: boolean | null;
  excludedCandidateRegions: string[] | null;
  requirements: string | null;
  criteriaVersion: number;
}

export type OrderPositionPayload = Partial<Pick<OrderMutationPayload, "genderRequired" | "ageRange" | "heightMin" | "weightMin" | "educationLevel" | "maritalStatusRequired" | "experienceRequired" | "acceptsReturnees" | "excludedCandidateRegions" | "requirements">> & {
  name?: string;
  quantity?: number;
  status?: "open" | "stopped";
};

/** Someone on the reserve list of an order. */
export interface OrderReserve {
  id: string;
  leadId: string;
  name: string | null;
  code: string | null;
  leadStatus: string;
  registeredAt: string;
  registeredBy: string;
  /** Has an open application by now, so cannot be nominated here. */
  onOtherOrder: boolean;
}

/** Someone nominated to the order, now or before. */
export interface OrderPerson {
  applicationId: string;
  leadId: string;
  name: string | null;
  code: string | null;
  status: string;
  leadStatus: string;
  interviewDate: string | null;
  interviewResult: string | null;
  situation: InterviewSituation | null;
  situationNote: string | null;
  closedAs: ClosedAs | null;
  closedAt: string | null;
  rejectReason: string | null;
  departedOn: string | null;
  createdAt: string;
  revision: number;
  /** The slot that still counts. */
  slotId: string | null;
  slotAssignedAt: string | null;
  slotCarriedOver: boolean | null;
  slotNote: string | null;
  slotWaitReason: string | null;
  /** A contract, visa or flight is recorded. */
  hasMilestone: boolean;
  positionId: string | null;
  positionName: string | null;
  /** The factory still has to choose the position. */
  positionPending: boolean;
  factoryPositionId: string | null;
  /** The criteria changed after this person was checked. */
  needsRecheck: boolean;
}

export interface OrderHistoryEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  reason?: string;
  /** The document the order was read from. */
  filename?: string;
  /** The position that was changed. */
  position?: string;
  /** Missing for changes made before the values were kept. */
  changes?: Array<{ field: string; from: unknown; to: unknown }>;
}

/** Candidates still on an order. Rejected, withdrawn and failed ones are not counted. */
export interface OrderProgress {
  orderId: string;
  active: number;
  /** Interview arranged or held, no result yet. */
  interviewing: number;
  /** Passed the interview, no slot yet. */
  waiting: number;
  /** Given out and not released, also when the application has ended. */
  slots: number;
}

export type NotificationKind = "departure_due" | "departure_soon" | "departure_correction" | "interview_result" | "criteria_changed" | "slot_waiting" | "documents_expiring" | "care_due" | "issue_due" | "receipt_pending" | "exception_response" | "exception_decision" | "exception_answered";

export interface NotificationItem {
  leadId: string;
  leadName: string;
  /** YYYY-MM-DD */
  date: string;
  /** The order for an interview, the document type for a document, who asked for a correction, what a person abroad needs. */
  detail: string | null;
  count: number;
}

export interface NotificationGroup {
  kind: NotificationKind;
  /** Can be more than `items`, which the server limits. */
  total: number;
  items: NotificationItem[];
}

export interface NotificationSummary {
  groups: NotificationGroup[];
  /** Null for someone who has never opened the conversation screen. */
  unreadConversations: number | null;
}

export type OrderMaritalStatusRequired = "any" | "single" | "married" | "married_with_children";

/** Order-detail fields sourced from the real per-order spec .docx — see order-detail-page.tsx grouping. */
export interface OrderDetailFields {
  agentName?: string | null;
  dateReceived?: string | null;
  quantity?: number | null;
  factoryAddress?: string | null;
  factoryNameLocal?: string | null;
  referenceWebsite?: string | null;
  existingVnWorkers?: boolean | null;
  workShiftPattern?: string | null;
  housingMealsInfo?: string | null;
  overtimeInfo?: string | null;
  weightMin?: number | null;
  educationLevel?: string | null;
  maritalStatusRequired?: OrderMaritalStatusRequired | null;
  selectionMethod?: string | null;
  expectedDeparture?: string | null;
  contractLength?: string | null;
  allowances?: string | null;
  deductions?: string | null;
  /** What the worker is expected to pay, and what it covers. */
  expectedCost?: string | null;
  feeItems?: string | null;
  /** Who to contact about this order. */
  liaison?: string | null;
  excludedCandidateRegions?: string[] | null;
  /** The last day people can be nominated, YYYY-MM-DD. */
  deadline?: string | null;
  /** The planned interview day of this round. */
  interviewDate?: string | null;
}

/**
 * Admin-editable named group of provinces (e.g. "Miền Trung") — what an
 * operator picks from (by name) when filling Order.excludedCandidateRegions.
 * provinceKeys are canonical province keys resolved server-side; the FE
 * never needs to interpret them, only display/manage the group's name.
 */
export interface RegionGroup {
  id: string;
  name: string;
  provinceKeys: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface UpsertRegionGroupPayload {
  name: string;
  provinceNames: string[];
}

/** Canonical province taxonomy entry — used to build a region group without typos. */
export interface VietnamProvinceOption {
  key: string;
  name: string;
  macroRegion: "bac" | "trung" | "nam";
}

export interface Order extends OrderDetailFields {
  id: string;
  /** Shown as DH-01. */
  orderNumber: number;
  status: OrderStatus;
  /** Set by the order list and the order itself, not on an order inside another record. */
  state?: OrderState;
  /** Goes up when the criteria on the order change. */
  criteriaVersion?: number;
  /** Set together with `state`. Empty when the order is one kind of work. */
  positions?: OrderPosition[];
  /** The order this one is a new round of. */
  previousOrderId?: string | null;
  name: string;
  description?: string | null;
  region?: string | null;
  industry?: string | null;
  salaryRange?: string | null;
  salaryConfig?: { min: number; max: number; currency: string } | null;
  requirements?: string | null;
  genderRequired: string;
  ageRange?: { min: number; max: number } | null;
  heightMin?: number | null;
  acceptsReturnees?: boolean | null;
  experienceRequired: boolean;
  /** What was chosen before `status` existed. Read only. */
  recruitmentStatus?: "recruiting" | "recruitment_complete" | "cancelled" | null;
}

export interface OrderMutationPayload extends OrderDetailFields {
  name?: string;
  description?: string | null;
  region?: string | null;
  industry?: string | null;
  salaryRange?: string | null;
  salaryConfig?: { min: number; max: number; currency: string } | null;
  requirements?: string | null;
  genderRequired?: "male" | "female" | "both";
  ageRange?: { min: number; max: number } | null;
  heightMin?: number | null;
  acceptsReturnees?: boolean | null;
  experienceRequired?: boolean;
  status?: OrderStatus;
  /** Only when creating. */
  previousOrderId?: string | null;
  /** Why. Needed to reopen a closed order. */
  reason?: string;
}

/** Best-effort fields deterministically parsed from an uploaded per-order spec document. */
export interface OrderDocExtractedFields {
  name?: string;
  factoryNameLocal?: string;
  factoryAddress?: string;
  industry?: string;
  referenceWebsite?: string;
  description?: string;
  existingVnWorkers?: boolean;
  salaryRange?: string;
  workShiftPattern?: string;
  housingMealsInfo?: string;
  overtimeInfo?: string;
  quantity?: number;
  genderRequired?: "male" | "female" | "both";
  ageMin?: number;
  ageMax?: number;
  maritalStatusRequired?: OrderMaritalStatusRequired;
  heightMin?: number;
  weightMin?: number;
  educationLevel?: string;
  requirements?: string;
  selectionMethod?: string;
  expectedDeparture?: string;
}

export interface OrderDocFieldMeta {
  key: keyof OrderDocExtractedFields;
  label: string;
  matched: boolean;
}

export interface OrderDocExtractionResult {
  fields: OrderDocExtractedFields;
  fieldMeta: OrderDocFieldMeta[];
  /** Lines the extractor couldn't confidently place — surfaced instead of guessed. */
  unrecognizedLines: string[];
}

export interface OrderDocStagedUpload {
  pendingId: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
}

export interface MatchingResult {
  conclusion: string;
  totalScore: number;
  breakdown: {
    foundation: number;
    experience: number;
    risk: number;
    penalties: number;
  };
  flags: string[];
  isEligible: boolean;
  requiresManagerApproval: boolean;
  rejectReason?: string;
}

export interface LeadTriageEvaluation {
  mode: "lead_triage";
  leadId: string;
  orderId: string;
  dataQuality: {
    completeness: number;
    presentSignals: string[];
    source: string;
  };
  missingRequirements: string[];
  warnings: string[];
  preliminaryFit: "promising" | "needs_review" | "insufficient_data" | "not_fit";
  suggestedAction:
    | "qualify_for_candidate_matching"
    | "request_profile_completion"
    | "request_risk_review"
    | "disqualify_or_reconfirm";
  matching: MatchingResult;
}

export type Criterion = "age" | "height" | "gender" | "region" | "returnee" | "tattoo" | "health" | "history";
/** review: the requirement or the person's value has changed since it was requested. */
export type ExceptionState = "not_requested" | "pending" | "approved" | "rejected" | "review";
export type FactoryResponse = "accepted" | "conditional" | "declined" | "more";

export interface CriteriaException {
  id: string;
  revision: number;
  /** As they were when it was requested. */
  required: string | null;
  actual: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  requestedBy: string;
  requestedAt: string;
  response: FactoryResponse | null;
  responseSource: string | null;
  respondedBy: string | null;
  respondedAt: string | null;
  conditions: Array<{ text: string; evidence: string | null; verifiedBy: string | null; verifiedAt: string | null }>;
  decisionNote: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
}

/** One criterion the person does not meet now. */
export interface CriterionGap {
  criterion: Criterion;
  required: string | null;
  /** Null when nobody recorded it. */
  actual: string | null;
  negotiable: boolean;
  state: ExceptionState;
  exception: CriteriaException | null;
}

/** A person measured against an order, or against one position of it. */
export interface Assessment {
  position: { id: string; name: string; state: OrderPosition["state"] } | null;
  matching: MatchingResult;
  gaps: CriterionGap[];
  /** Why the person cannot be nominated as far as the criteria go, or null. */
  problem: string | null;
}

/** What happens next to one exception. */
export type ExceptionStep =
  | { step: "response"; response: FactoryResponse; source: string; conditions?: string[] }
  | { step: "verify"; condition: number; evidence: string }
  | { step: "approve"; note: string; mandatoryChecked: true }
  | { step: "reject"; note: string };

export interface CandidateSuggestion extends Order {
  matchScore: number;
  matching: MatchingResult;
}

export interface CandidateRef {
  id: string;
  code?: string | null;
  lifecycleStatus?: string | null;
  lead_id?: string;
  lead?: Lead;
  profile?: Record<string, unknown> | null;
}

export type ClosedAs = "failed" | "rejected" | "withdrawn" | "cancelled" | "transferred";
export type InterviewSituation = "no_show" | "postponed";

/** One place on an order. It counts until it is released. */
export interface OrderSlot {
  id: string;
  /** Given by the upgrade to someone who was already signing or later. */
  carriedOver: boolean;
  assignedAt: string;
  assignedBy: string | null;
  note: string | null;
  releasedAt: string | null;
  releasedBy: string | null;
  releaseReason: string | null;
}

export interface ApplicationRecord {
  id: string;
  lead_id: string;
  order_id: string;
  form_document_version_id?: string | null;
  candidate_id?: string | null;
  status: string;
  interviewDate?: string | null;
  interviewResult?: string | null;
  /** Why it ended, when it is closed. */
  rejectReason?: string | null;
  closedAs?: ClosedAs | null;
  closedAt?: string | null;
  closedBy?: string | null;
  /** A missed or postponed interview. The application stays open. */
  situation?: InterviewSituation | null;
  situationNote?: string | null;
  position_id?: string | null;
  position?: { id: string; name: string; criteriaVersion: number } | null;
  /** The factory still has to choose the position. There is no slot before that. */
  positionPending?: boolean;
  /** The version of the criteria `matchResult` was measured with. */
  criteriaVersion?: number | null;
  /** How the person matched when nominated, or at the last check. */
  matchResult?: { eligible: boolean; conclusion: string; score: number; rejectReason: string | null; flags: string[]; gaps?: Criterion[]; exceptions?: Criterion[]; checkedAt: string } | null;
  slots?: OrderSlot[];
  /** On the list of people waiting for a slot, and why. */
  slotWaitReason?: string | null;
  contractDate?: string | null;
  visaStatus?: VisaStatus | null;
  visaDate?: string | null;
  /** The planned flight. It does not mean that the person has left. */
  flightDate?: string | null;
  /** HH:MM */
  flightTime?: string | null;
  flightNumber?: string | null;
  /** The confirmed day the person left. */
  departedOn?: string | null;
  departureNote?: string | null;
  departureConfirmedBy?: string | null;
  /** Send it back as `expectedRevision`, so an outdated screen cannot overwrite. */
  revision: number;
  createdAt?: string;
  updatedAt?: string;
  lead?: Lead;
  order?: Order;
  candidate?: CandidateRef | null;
}

/** `requestId` is new for each save, so a repeated request is applied once. */
export interface ApplicationCommand {
  requestId: string;
  expectedRevision: number;
}

export type DepartureBlocker =
  | { code: "lead_status" | "application_status" | "contract" | "visa" }
  | { code: "form" | "documents" | "issues"; details: string[] };

export interface DepartureCheck {
  ready: boolean;
  blockers: DepartureBlocker[];
}

export interface ApplicationListResponse {
  data: ApplicationRecord[];
  total: number;
}

export interface CandidateListResponse {
  data: CandidateRef[];
  total: number;
}

export interface DocumentRecord {
  id: string;
  lead_id?: string | null;
  order_id?: string | null;
  candidate_id?: string | null;
  docType: string;
  status: string;
  fileUrl?: string | null;
  fileKey?: string | null;
  storageBucket?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
  candidate?: CandidateRef | null;
}

export interface DocumentListResponse {
  data: DocumentRecord[];
  total: number;
}

/**
 * Post-commit form-document extraction status for a lead. Drives the
 * "đang trích xuất" progress indicator in the lead information panel.
 */
export type FormExtractionStatus = "processing" | "done" | "failed" | null;

export interface FormStandardRegisterRow {
  documentId: string;
  activeVersionId?: string | null;
  documentStatus: string;
  fileUrl?: string | null;
  hasFile: boolean;
  updatedAt?: string;
  lead: {
    id: string;
    displayName?: string | null;
    fullName?: string | null;
    phone?: string | null;
    status?: string | null;
  };
  candidate?: {
    id: string;
    code?: string | null;
    lifecycleStatus?: string | null;
  } | null;
  application?: {
    id: string;
    status: string;
    formDocumentVersionId?: string | null;
    updatedAt?: string;
  } | null;
  order?: {
    id: string;
    name: string;
    region?: string | null;
    industry?: string | null;
  } | null;
}

export interface FormStandardRegisterResponse {
  data: FormStandardRegisterRow[];
  total: number;
}

/** Lead suggestion summary surfaced by the leadless analyze flow. */
export interface FormStandardLeadSuggestion {
  id: string;
  fullName: string | null;
  displayName: string | null;
  phone: string | null;
  status: string | null;
  archived?: boolean;
}

/**
 * Per-field dossier values surfaced by Verify. The same shape is used for
 * BOTH "from form" (AI-extracted from the uploaded file) and "current in
 * dossier" (read from CandidateProfile).
 *
 * Some keys are populated only on one side in practice:
 *  - `phone` lives on Lead (channel identity), never on the dossier.
 *  - `hometownProvince`, `experienceDetails`, `experienceYears` are dossier
 *    columns the AI doesn't extract today.
 */
export interface FormStandardExtractedFields {
  name: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  birthYear: number | null;
  heightCm: number | null;
  weightKg: number | null;
  hometownProvince: string | null;
  address: string | null;
  experienceDetails: string | null;
  experienceField: string | null;
  experienceYears: number | null;
  preferredRegions: string[] | null;
  desiredIndustry: string | null;
  desiredSalary: string | number | null;
}

export interface FormStandardSuggestions {
  phoneMatch: FormStandardLeadSuggestion | null;
  nameMatches: FormStandardLeadSuggestion[];
}

// ── Staging-first flow types ───────────────────────────────────────────────

/** Result of POST /documents/form-standard/upload-pending. */
export interface FormStandardStageResult {
  pendingId: string;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  /**
   * Present only when an optional capability was unavailable while staging.
   * The file is staged regardless — this says what the operator does not get.
   *
   * `doc_conversion_unavailable`: a .doc could not be converted to .docx
   * because Google Drive was unreachable, so it is stored as .doc. No Google
   * Docs editing (that path is .docx-only) and no AI pre-fill on Verify (text
   * extraction converts through Drive too).
   */
  conversionWarning?: "doc_conversion_unavailable";
}

/** Result of POST /documents/form-standard/pending/:id/edit-session. */
export interface PendingEditSessionOpenResult {
  sessionId: string; // aliased to pendingId server-side
  editUrl: string;
  filename: string;
  driveFileId: string;
  expiresAt: string;
}

/** Result of GET /documents/form-standard/pending/:id/edit-session/status. */
export interface PendingEditSessionStatus {
  status: "active" | "expired" | "none";
  lastSyncedAt: string | null;
  editUrl: string | null;
}

/** Result of POST /documents/form-standard/pending/:id/verify. */
export interface VerifyPendingResult {
  extracted: FormStandardExtractedFields | null;
  /** Soft form fields (family / marital / education / etc.) from the file. */
  extractedSoft: Record<string, unknown> | null;
  current: FormStandardExtractedFields | null;
  /** Soft form fields currently in the dossier (CandidateProfile.softFields). */
  currentSoft: Record<string, unknown> | null;
  /** Everybody with the phone in the file: two people may share one. */
  phoneMatches: FormStandardLeadSuggestion[];
  nameMatches: FormStandardLeadSuggestion[];
  /**
   * How the "from file" values were read. 'restored' = a FORM CHUẨN the CRM
   * exported, re-uploaded unchanged: the values are exact and no AI ran.
   * 'edited' = a CRM export changed after export, so AI re-read it.
   */
  roundTrip?: "restored" | "edited" | "other_lead" | "invalid" | "none";
  roundTripLeadId?: string | null;
}

/** Inline lead-create payload used inside CommitPendingFormPayload. */
export interface CreateNewLeadOnCommit {
  fullName?: string;
  displayName?: string;
  phone?: string;
  source: "zalo" | "facebook";
  leadSource?: LeadAcquisitionSource;
  /** Why this person shares a phone with somebody the CRM already has. */
  duplicatePhoneReason?: string;
}

/**
 * Body for POST /documents/form-standard/pending/:id/commit.
 *
 * `dossierFields` is the operator-resolved per-field outcome from the Verify
 * screen. Keys present only when the operator chose "use form value" or
 * "override". Fields where the operator kept the current dossier value are
 * omitted so the existing value stays untouched. Writes land on
 * CandidateProfile — NEVER the Lead.
 *
 * The blob may include a `softFields` sub-object for the closed-key
 * informational form fields (family / marital / etc.).
 */
export interface CommitPendingFormPayload {
  leadId?: string;
  createNewLead?: CreateNewLeadOnCommit;
  dossierFields?: Record<string, unknown>;
}

/** Allowed acquisition sources. Mirrors Lead.leadSource and CreateLeadDto.leadSource. */
export type LeadAcquisitionSource = "facebook" | "zalo" | "tiktok" | "website" | "gioi_thieu" | "direct";

/** Body for POST /leads — required source is the messaging channel (zalo/facebook). */
export interface CreateLeadPayload {
  displayName?: string;
  fullName?: string;
  phone?: string;
  source: "zalo" | "facebook";
  sourceUserId?: string;
  region?: string;
  status?: string;
  tags?: string[];
  leadSource?: LeadAcquisitionSource;
  aiExtractedData?: Record<string, unknown>;
}

export interface DocumentChecklistSummary {
  requiredDocTypes: string[];
  presentDocTypes: string[];
  missingDocTypes: string[];
  verifiedDocTypes: string[];
  rejectedDocTypes: string[];
  expiredDocTypes: string[];
  isComplete: boolean;
  items: Array<{
    docType: string;
    required: boolean;
    status: string;
    present: boolean;
    isExpired: boolean;
  }>;
  leadId?: string;
  candidateId?: string;
}

export type CostCurrency = "VND" | "TWD" | "USD";

/** Canonical codes (manifest VISA_STATUS_VALUES). */
export type VisaStatus = "none" | "in_progress" | "received" | "rejected";

/** Money received. Only a confirmed one counts. */
export interface Receipt {
  id: string;
  amount: number;
  reference: string | null;
  status: "pending" | "confirmed" | "rejected";
  /** The one total from before receipts were recorded one by one. */
  carriedOver: boolean;
  enteredBy: string | null;
  enteredAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectReason: string | null;
}

/** What was agreed and received for one application. */
export interface CostRecord {
  id: string;
  lead_id: string;
  application_id: string | null;
  orderType: string | null;
  /** Set by hand before there were receipts. Read only. */
  depositStatusMode: "auto" | "manual";
  depositStatus: string | null;
  depositRefunded: boolean;
  /** The confirmed receipts added up. */
  amountPaid: number | null;
  amountDue: number | null;
  currency: CostCurrency;
  agreementRevision: number;
  receipts?: Receipt[];
  order?: Order | null;
}

export interface PipelineRow {
  leadId: string;
  leadName?: string | null;
  /** Raw channel display name — used with getLeadDisplayName for the list label. */
  displayName?: string | null;
  /** Raw legal full name — fallback in getLeadDisplayName. */
  fullName?: string | null;
  phone?: string | null;
  source: string;
  currentStage: string;
  candidateId?: string | null;
  candidateCode?: string | null;
  applicationStatus?: string | null;
  applicationOrderName?: string | null;
  documents: {
    missingRequired: string[];
    expired: string[];
    total: number;
  };
  milestones?: Pick<ApplicationRecord, "contractDate" | "visaStatus" | "visaDate" | "flightDate" | "departedOn"> | null;
  blockers: string[];
  nextAction: string;
  updatedAt?: string;
}

export interface PipelineResponse {
  data: PipelineRow[];
  total: number;
  groups: Record<string, number>;
}

export interface AiQueryResult {
  threadId: string;
  messageCount: number;
  enabled: boolean;
  prompt: string;
  /**
   * AI provider response. The Gemini freeform path returns either a parsed
   * JSON object (when the model emitted structured output) or a plain string.
   * Callers must handle both shapes — passing the raw value to a JSX child
   * will throw "Objects are not valid as a React child" when it's an object.
   */
  result: string | Record<string, unknown> | null;
}

export interface CapabilityState {
  enabled: boolean;
  reason?: string;
}

export interface CapabilityRegistry {
  dashboard: CapabilityState;
  leads: CapabilityState;
  leadQualification: CapabilityState;
  aiExtraction: CapabilityState;
  matching: CapabilityState;
  orders: CapabilityState;
  applications: CapabilityState;
  documents: CapabilityState;
  trainingFinance: CapabilityState;
  candidatePortal: CapabilityState;
}
