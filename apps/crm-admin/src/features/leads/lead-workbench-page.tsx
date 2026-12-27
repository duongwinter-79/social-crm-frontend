import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getLeadDisplayName, getLeadFullNameLabel } from "@/lib/lead-display";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  DescriptionList,
  EmptyState,
  InfoCard,
  InfoStrip,
  Input,
  Panel,
  ToolbarActions
} from "@social-crm/ui";
import {
  useAiQueryMutation,
  useApplicationsQuery,
  useCandidateByLeadQuery,
  useFormStandardRegisterQuery,
  useLeadAiSuggestionsQuery,
  useDismissLeadAiSuggestionMutation,
  useLeadDetailQuery,
  useLeadPriorityMutation,
  useLeadQualificationQuery,
  useLeadTransitionsQuery,
  useProcessThreadExtractionMutation,
  useRestoreLeadMutation,
  useTransitionLeadMutation,
  useUpdateLeadMutation,
  useUpdateLeadQualificationMutation,
  useVerifyDocumentMutation,
  usePermissions
} from "@social-crm/api";
import { InitialsAvatar, ScoreRing, StageTag } from "@/components/lead-visuals";
import { LeadStatusLine } from "./lead-status-line";
import { CandidateWorkbench } from "@/features/candidate-workbench/candidate-workbench";
import { useTemplate } from "@/templates/template-provider";
import {
  LAYOUT_GRID_CLASS,
  blockSpanClass,
  layoutTabLabel,
  visibleLeadDetailsTabs,
  type LeadDetailsBlockId
} from "@/templates/lead-details-layout";
import { DossierModal } from "./dossier-modal";
import { LeadArchiveDialog, LeadArchivedNotice } from "./lead-archive";
import { LeadDuplicatesNotice } from "./lead-duplicates";
import { FormVersions } from "./form-versions";
import { ReviewsPanel } from "../reviews/reviews-panel";
import { LeadHistoryPanel } from "./lead-history-panel";
import { LeadNotesPanel } from "./lead-notes-panel";
import { LeadOrdersPanel } from "./lead-orders-panel";
import { LeadPausedNotice, LeadWorkDialog, type LeadWorkAction } from "./lead-work-dialogs";
import { nextStepTeam } from "./next-step-team";
import { FormChuanEntryPanel } from "./form-chuan-entry-panel";
import { useI18n } from "../../i18n";
import { UiText } from "@/ui-text/ui-text";
import { createReturnState, resolveReturnState, type ResolvedReturnState } from "@/app/navigation-state";
import {
  findPhoneMergeCandidate,
} from "./field-with-provenance";
import { threadLabel } from "../conversations/format";
import { LeadConversationInline } from "./lead-conversation-inline";
import { LeadAiSnapshotCard } from "./lead-ai-snapshot-card";
import { FormExtractionProgress } from "./form-extraction-progress";
import { useFormExtractionWatcher } from "./use-form-extraction-watcher";
import { LeadDocumentsPanel } from "./lead-documents-panel";
import { ApplicationPhasePanel } from "@/features/journey/application-phase-panel";
import { FormIntakeModal } from "@/features/journey/form-intake-modal";
import { pickPlacement } from "@/features/milestones/milestones";
import { PlacementProgress } from "@/features/milestones/placement-progress";

function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4">
      <path d="M15 18 9 12l6-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <path d="M10 12h10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}

function resolveReturnLabel(
  returnState: ResolvedReturnState,
  copy: (value: { en: string; vi: string }) => string
) {
  if (returnState.from.startsWith("/conversations")) {
    return copy({ en: "Conversations", vi: "Hội thoại" });
  }
  if (returnState.from.startsWith("/leads")) {
    return copy({ en: "Leads", vi: "Danh sách ứng viên" });
  }
  return returnState.fromLabel;
}

function ReturnNavigation(props: {
  label: string;
  toConversations: boolean;
  onBack: () => void;
  copy: (value: { en: string; vi: string }) => string;
}) {
  return (
    // Pinned from lg only (just under the page header): on a phone a pinned button floats over the form's
    // inputs as the page scrolls, and the browser's own back is at hand there.
    <div className="z-20 flex w-fit lg:sticky lg:top-[62px]">
      <button
        type="button"
        onClick={props.onBack}
        className="group inline-flex max-w-[min(100vw-2rem,360px)] items-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-left text-[13px] font-semibold text-slate-700 shadow-card transition max-md:min-h-[44px] hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center text-slate-500 group-hover:text-indigo-700">
          <ArrowLeftIcon />
        </span>
        <span className="truncate">
          {props.copy({ en: `Back to ${props.label}`, vi: props.toConversations ? "Về hội thoại" : "Quay lại" })}
        </span>
      </button>
    </div>
  );
}

export function LeadWorkbenchPage() {
  const { copy, formatLeadStatus, formatEnum, formatChannel, formatDocumentStatus, yesNoUnknown } = useI18n();
  const { leadId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const returnState = resolveReturnState(location.state, {
    from: "/leads",
    fromLabel: copy({ en: "Leads", vi: "Danh sách ứng viên" })
  });
  const returnLabel = resolveReturnLabel(returnState, copy);
  const toConversation = createReturnState(location, copy({ en: "Lead", vi: "Hồ sơ" }), location.state);
  const leadQuery = useLeadDetailQuery(leadId);
  const candidateQuery = useCandidateByLeadQuery(leadId);
  const transitionsQuery = useLeadTransitionsQuery(leadId);
  const qualificationQuery = useLeadQualificationQuery(leadId);
  const suggestionsQuery = useLeadAiSuggestionsQuery(leadId);
  // Journey-merge data: application and staged form power the Ứng tuyển section.
  const applicationsQuery = useApplicationsQuery({ offset: 0, limit: 50, leadId }, { enabled: Boolean(leadId) });
  const formQuery = useFormStandardRegisterQuery(leadId ? { offset: 0, limit: 1, leadId } : undefined, { enabled: Boolean(leadId) });
  const updateLead = useUpdateLeadMutation();
  const transitionLead = useTransitionLeadMutation();
  const restoreLead = useRestoreLeadMutation();
  const priority = useLeadPriorityMutation();
  const qualificationMutation = useUpdateLeadQualificationMutation(leadId);
  const confirmForm = useVerifyDocumentMutation();
  const dismissSuggestion = useDismissLeadAiSuggestionMutation(leadId);
  const aiMutation = useAiQueryMutation();
  const runExtraction = useProcessThreadExtractionMutation();
  const { canEditLeads, canManageDocuments, canVerifyDocuments, canTransitionLeadStatus, canViewLeadPii, isAdmin } = usePermissions();
  const { leadDetailsLayout } = useTemplate();
  // Page-level, not tab-scoped — see useFormExtractionWatcher for why the
  // poll/toast/refresh must survive the operator switching away from the
  // "extraction" tab.
  useFormExtractionWatcher(leadId);

  // Two-step disqualification: clicking "Move to disqualified" opens an inline
  // reason form; the operator types a reason and confirms. Backend rejects the
  // patch without a reason.
  const [disqualifyDraft, setDisqualifyDraft] = useState<string | null>(null);

  const [prompt, setPrompt] = useState("Summarize this conversation and identify any signals that the lead is high potential.");
  const [conversationVisible, setConversationVisible] = useState(false);
  // The AI block sits collapsed above the form; per-field "Dùng" means an
  // operator rarely needs to open it at all.
  const [aiVisible, setAiVisible] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [workAction, setWorkAction] = useState<LeadWorkAction | null>(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [qualificationForm, setQualificationForm] = useState({
    birthYear: "",
    gender: "",
    hasPassport: "",
    height: "",
    weight: "",
    experienceLevel: "",
    experienceYears: "",
    hasStrongSkills: "",
    experienceField: "",
    desiredIndustry: "",
    readyToDepartInMonths: "",
    understandsJobNature: "",
    preferredRegion: "",
    desiredSalary: "",
    lateCancellationCount: "",
    noShowCount: "",
    unreasonableCancellationCount: "",
    inconsistentInfoCount: "",
    hasWorkedAbroad: "",
    hasCleanHistoryAbroad: "",
    tattooStatus: "",
    healthMeetsCriteria: "",
    hasRiskHistory: "",
    note: ""
  });

  useEffect(() => {
    if (!qualificationQuery.data) return;
    const verified = qualificationQuery.data.verifiedData ?? {};
    const seeded = {
      // Prefer canonical `birthYear`; fall back to deriving from legacy `age`
      // (= currentYear - age) so older saved verified blobs still pre-fill the
      // form correctly. Operator can type a 4-digit year here.
      birthYear: readString(
        verified.birthYear ?? (typeof verified.age === 'number' ? new Date().getFullYear() - verified.age : undefined),
      ),
      gender: readString(verified.gender),
      hasPassport: readBooleanString(verified.hasPassport),
      height: readString(verified.height),
      weight: readString(verified.weight),
      experienceLevel: readString(verified.experienceLevel),
      experienceYears: readString(verified.experienceYears),
      hasStrongSkills: readBooleanString(verified.hasStrongSkills),
      experienceField: readString(verified.experienceField),
      desiredIndustry: readString(verified.desiredIndustry),
      readyToDepartInMonths: readString(verified.readyToDepartInMonths),
      understandsJobNature: readBooleanString(verified.understandsJobNature),
      preferredRegion: Array.isArray(verified.preferredRegion) ? verified.preferredRegion.join(", ") : readString(verified.preferredRegion),
      desiredSalary: readString(verified.desiredSalary),
      lateCancellationCount: readString(verified.lateCancellationCount),
      noShowCount: readString(verified.noShowCount),
      unreasonableCancellationCount: readString(verified.unreasonableCancellationCount),
      inconsistentInfoCount: readString(verified.inconsistentInfoCount),
      hasWorkedAbroad: readBooleanString(verified.hasWorkedAbroad),
      hasCleanHistoryAbroad: readBooleanString(verified.hasCleanHistoryAbroad),
      tattooStatus: readString(verified.tattooStatus),
      healthMeetsCriteria: readBooleanString(verified.healthMeetsCriteria),
      hasRiskHistory: readString(verified.hasRiskHistory),
      note: readQualificationNote(verified)
    };
    setQualificationForm(seeded);
  }, [qualificationQuery.data]);

  const lead = leadQuery.data;
  const candidate = candidateQuery.data;
  const form = formQuery.data?.data?.[0] ?? null;
  // Standard-form gate summary for the dossier panel: the form must be
  // uploaded and verified before the lead can advance to matching.
  const formHasFile = Boolean(form?.hasFile);
  const formWaits = formHasFile && form?.documentStatus === "submitted";
  const formVerified = formHasFile && form?.documentStatus === "verified";
  const formStatusTone = formVerified ? ("success" as const) : formHasFile ? ("warning" as const) : ("neutral" as const);
  const formStatusLabel = form && formHasFile
    ? formatDocumentStatus(form.documentStatus)
    : copy({ en: "Form missing", vi: "Chưa có form" });
  // The latest conversation first. A person can have several, also on one channel.
  const threads = useMemo(() => [...(lead?.threads ?? [])].sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "")), [lead]);
  const [chosenThreadId, setChosenThreadId] = useState("");
  const thread = threads.find((item) => item.id === chosenThreadId) ?? threads[0];
  const selectedThreadId = thread?.id ?? "";
  // How many AI values are still waiting on an operator — the strip's label.
  // getActiveAiSuggestions drops only superseded and dismissed rows, so a
  // verified suggestion is still "active"; counting those would leave the
  // strip claiming work that is already done.
  const aiSuggestionCount =
    suggestionsQuery.data?.filter((s) => !s.appliedToVerifiedAt).length ?? 0;

  const phoneMergeConflictId = findPhoneMergeCandidate(suggestionsQuery.data);

  if (!lead) {
    return <Panel title={<UiText id="lead.workbench.title" />}><EmptyState title={<UiText id="lead.workbench.not-loaded.title" />} description={<UiText id="lead.workbench.not-loaded.desc" />} /></Panel>;
  }

  // Lead details as blocks. The template's layout (templates/lead-details-layout.ts)
  // decides which tab each one sits in, its order and width, and whether it
  // is shown; with no template it is the built-in arrangement.
  //
  // "Thông tin cơ bản" was removed here. Every field it edited now
  // lives on the FORM CHUẨN panel, which already owned all three
  // writes (lead identity, qualification, dossier) and sequenced
  // them. Keeping it meant the same lead data had two editors with
  // two different sets of labels and two save buttons.
  const blocks: Record<LeadDetailsBlockId, ReactNode> = {
    // The AI data used to be a sidebar section of its own, but
    // the form already offers "Dùng" inline on every field that
    // has an unverified value. It lives here, collapsed, so the
    // one screen still reaches it without being a second place
    // to go looking.
    aiExtraction: (
      <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40">
        <button
          type="button"
          onClick={() => setAiVisible((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        >
          <span className="text-sm font-semibold text-indigo-900">
            {aiSuggestionCount > 0
              ? copy({
                  en: `${aiSuggestionCount} AI values not verified yet`,
                  vi: `${aiSuggestionCount} giá trị AI chưa xác minh`
                })
              : copy({ en: "AI extraction", vi: "Dữ liệu AI" })}
          </span>
          <span className="text-xs font-medium text-indigo-700">
            {aiVisible ? copy({ en: "Hide", vi: "Ẩn" }) : copy({ en: "Show", vi: "Xem" })}
          </span>
        </button>
        {aiVisible ? (
          <div className="space-y-4 border-t border-indigo-100 p-4">
            <FormExtractionProgress leadId={leadId} />
            <LeadAiSnapshotCard
              lead={lead}
              suggestions={suggestionsQuery.data ?? []}
              qualification={qualificationQuery.data}
              onVerifyAll={(patch, identityPatch) => {
                if (Object.keys(patch).length > 0) {
                  qualificationMutation.mutate(patch);
                }
                // Identity fields (fullName/phone) are Lead-level, not qualification.
                // "Verify all" verifies EVERY actionable field in the snapshot card,
                // identity included — so persist them via updateLead (which mirrors
                // them into lead_field_state as verified). A phone collision surfaces
                // as an error on this mutation while the qualification save still
                // succeeds independently.
                if (identityPatch && Object.keys(identityPatch).length > 0) {
                  const idPatch: { fullName?: string; phone?: string } = {};
                  if (typeof identityPatch.fullName === "string") idPatch.fullName = identityPatch.fullName;
                  if (typeof identityPatch.phone === "string") idPatch.phone = identityPatch.phone;
                  if (Object.keys(idPatch).length > 0) {
                    updateLead.mutate({ id: leadId, patch: idPatch });
                  }
                }
              }}
              onRerunExtraction={(scanMode) => {
                if (selectedThreadId) {
                  runExtraction.mutate({ leadId, threadId: selectedThreadId, scanMode });
                }
              }}
              onDismissSuggestion={(fn) => dismissSuggestion.mutate(fn)}
              isDismissing={dismissSuggestion.isPending}
              isVerifyAllPending={qualificationMutation.isPending}
              isRerunPending={runExtraction.isPending}
              extractionStatus={runExtraction.backgroundStatus}
              className="border-indigo-200/80"
            />
          </div>
        ) : null}
      </div>
    ),
    formChuan: (
      <FormChuanEntryPanel
        leadId={leadId}
        lead={lead}
        qualification={qualificationQuery.data}
        profile={(candidate?.profile as Record<string, unknown> | null | undefined) ?? null}
        canEdit={canEditLeads}
        canViewPii={canViewLeadPii}
      />
    ),
    dossierStatus: (
      <Panel
        title={<UiText id="lead.workbench.dossier.title" />}
        subtitle={<UiText id="lead.workbench.dossier.subtitle" />}
        action={<Badge tone={formStatusTone}>{formStatusLabel}</Badge>}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <InfoCard
            label={copy({ en: "Candidate", vi: "Ứng viên" })}
            value={candidate?.code ?? candidate?.id ?? copy({ en: "Not created yet", vi: "Chưa tạo" })}
            hint={candidate?.profile
              ? copy({ en: "Open the dossier to review form fields and document evidence.", vi: "Mở hồ sơ để xem dữ liệu từ form và bằng chứng tài liệu." })
              : copy({ en: "Upload and verify the standard worker form to create the candidate dossier.", vi: "Tải lên và xác minh form lao động chuẩn để tạo hồ sơ ứng viên." })}
          />
          <InfoCard
            label={copy({ en: "Standard worker form", vi: "Form lao động chuẩn" })}
            value={formStatusLabel}
            hint={form?.updatedAt
              ? `${copy({ en: "Last updated:", vi: "Cập nhật:" })} ${form.updatedAt}`
              : copy({ en: "No form file on record yet.", vi: "Chưa có file form nào được lưu." })}
          />
        </div>

        {formWaits ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span className="min-w-0 flex-1 basis-64">
              {copy({
                en: "The form is waiting to be confirmed. This also happens when its details are edited after a confirmation. Check the details, then confirm the form.",
                vi: "Form đang chờ xác nhận. Điều này cũng xảy ra khi thông tin trong Form được sửa sau lần xác nhận trước. Hãy kiểm tra lại thông tin rồi xác nhận Form."
              })}
            </span>
            {canVerifyDocuments ? (
              <Button size="sm" disabled={confirmForm.isPending} onClick={() => confirmForm.mutate({ id: form!.documentId, action: "approve" })}>
                {copy({ en: "Confirm the form", vi: "Xác nhận Form" })}
              </Button>
            ) : (
              <span className="text-[13px]">{copy({ en: "Document staff can confirm it.", vi: "Nhân viên hồ sơ có quyền xác nhận." })}</span>
            )}
          </div>
        ) : !formVerified ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm leading-6 text-indigo-900">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-indigo-500">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M12 8h.01M12 11v5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
            </svg>
            <span>
              {copy({
                en: "Standard worker form is required before the lead can advance to matching.",
                vi: "Form lao động chuẩn là bắt buộc trước khi ứng viên có thể chuyển sang bước ghép đơn."
              })}
            </span>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          {canManageDocuments ? (
            <Button onClick={() => setFormModalOpen(true)}>
              {form?.hasFile
                ? <UiText id="journey.workbench.form.manage" />
                : <UiText id="journey.workbench.form.upload" />}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            onClick={() => setDossierOpen(true)}
            disabled={!candidate?.profile}
          >
            {copy({ en: "Open dossier", vi: "Mở hồ sơ" })}
          </Button>
        </div>
        {form?.hasFile ? <FormVersions documentId={form.documentId} /> : null}
      </Panel>
    ),
    documents: <LeadDocumentsPanel leadId={leadId} />,
    // "Ứng tuyển" and "Tiến độ & Tài chính" were two sections for one
    // job: getting this lead onto an order and through to departure.
    // Both read the same application, so splitting them
    // just made the operator click twice.
    applicationPhase: (
      <Panel
        title={<UiText id="lead.workbench.application.title" />}
        subtitle={<UiText id="lead.workbench.application.subtitle" />}
      >
        {/* The server refuses all of this until the person is continued. */}
        <fieldset disabled={Boolean(lead.pausedAt)} className="min-w-0">
          <ApplicationPhasePanel
            leadId={leadId}
            leadStatus={lead.status}
            candidate={candidate ?? null}
          />
        </fieldset>
      </Panel>
    ),
    trainingFinance: <PlacementProgress leadId={leadId} paused={Boolean(lead.pausedAt)} />,
    reviews: <ReviewsPanel leadId={leadId} readOnly={lead.status === "departed" || Boolean(lead.archivedAt)} />,
    orderInterest: <LeadOrdersPanel leadId={leadId} />,
    consultingNotes: <LeadNotesPanel leadId={leadId} />,
    workHistory: <LeadHistoryPanel leadId={leadId} />,
    summary: (
      <Panel title={<UiText id="lead.workbench.summary.title" />} subtitle={<UiText id="lead.workbench.summary.subtitle" />}>
        <DescriptionList
          items={[
            { label: copy({ en: "Lead ID", vi: "Mã ứng viên tiềm năng" }), value: lead.id },
            { label: copy({ en: "Candidate", vi: "Ứng viên" }), value: candidate?.code ?? candidate?.id ?? copy({ en: "Not created", vi: "Chưa tạo" }) },
            { label: copy({ en: "Source", vi: "Nguồn" }), value: lead.source },
            { label: copy({ en: "Phone", vi: "Điện thoại" }), value: lead.phone || copy({ en: "No phone", vi: "Chưa có số điện thoại" }) },
            { label: copy({ en: "Region", vi: "Khu vực" }), value: lead.region || copy({ en: "No region", vi: "Chưa có khu vực" }) },
            { label: copy({ en: "Created", vi: "Tạo lúc" }), value: lead.createdAt || copy({ en: "Unknown", vi: "Chưa rõ" }) },
            { label: copy({ en: "Updated", vi: "Cập nhật lúc" }), value: lead.updatedAt || copy({ en: "Unknown", vi: "Chưa rõ" }) }
          ]}
        />
      </Panel>
    ),
    verifiedSnapshot: (
      <Panel title={<UiText id="lead.workbench.verified-snapshot.title" />} subtitle={<UiText id="lead.workbench.verified-snapshot.subtitle" />}>
        <DescriptionList
          items={[
            { label: copy({ en: "Passport", vi: "Hộ chiếu" }), value: yesNoUnknown(qualificationForm.hasPassport) },
            { label: copy({ en: "Worked abroad", vi: "Từng đi nước ngoài" }), value: yesNoUnknown(qualificationForm.hasWorkedAbroad) },
            { label: copy({ en: "Health fit", vi: "Sức khỏe đạt yêu cầu" }), value: yesNoUnknown(qualificationForm.healthMeetsCriteria) },
            { label: copy({ en: "Risk history", vi: "Lịch sử rủi ro" }), value: qualificationForm.hasRiskHistory ? formatEnum(qualificationForm.hasRiskHistory) : copy({ en: "Unknown", vi: "Chưa rõ" }) }
          ]}
        />
      </Panel>
    ),
    // Conversation and the ad-hoc AI question moved here from the
    // old "Trích xuất AI" section: both are chronology, not data
    // entry, and this is the chronology section.
    conversation: (
      <Panel
        title={<UiText id="lead.workbench.conversation.title" />}
        subtitle={<UiText id="lead.workbench.conversation.subtitle" />}
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="text-sm text-slate-600">
            {selectedThreadId
              ? copy({ en: "Conversation is hidden by default to keep this workbench focused.", vi: "Hội thoại được ẩn mặc định để trang xử lý gọn hơn." })
              : copy({ en: "No primary conversation thread is linked to this lead.", vi: "Chưa có luồng hội thoại chính được liên kết với hồ sơ này." })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => setConversationVisible((value) => !value)}
              disabled={!selectedThreadId}
            >
              {conversationVisible
                ? copy({ en: "Hide conversation", vi: "Ẩn hội thoại" })
                : copy({ en: "Show conversation", vi: "Xem hội thoại" })}
            </Button>
            {selectedThreadId ? (
              <Button
                variant="ghost"
                onClick={() => navigate(`/conversations?threadId=${selectedThreadId}`, { state: toConversation })}
              >
                {copy({ en: "Open full page", vi: "Mở trang hội thoại" })}
              </Button>
            ) : null}
          </div>
        </div>

        {conversationVisible ? (
          <div className="mt-4 space-y-3">
            {threads.length > 1 ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label={copy({ en: "This person's conversations", vi: "Các hội thoại của người này" })}>
                {threads.map((item) => (
                  <Button key={item.id} size="sm" variant={item === thread ? "primary" : "secondary"} aria-pressed={item === thread} onClick={() => setChosenThreadId(item.id)}>
                    {threadLabel(item, threads)}
                  </Button>
                ))}
              </div>
            ) : null}
            <LeadConversationInline thread={thread} />
          </div>
        ) : null}

        {thread ? (
          <div className="mt-4 grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs md:grid-cols-3">
            <div>
              <span className="text-slate-400">{copy({ en: "Status", vi: "Trạng thái AI" })}: </span>
              <Badge tone="warning">{thread.analyzeStatus}</Badge>
            </div>
            <div>
              <span className="text-slate-400">{copy({ en: "Last message", vi: "Tin nhắn cuối" })}: </span>
              <span className="text-slate-600">{thread.lastMessageAt ?? "—"}</span>
            </div>
            <div>
              <span className="text-slate-400">{copy({ en: "Last AI scan", vi: "AI quét gần nhất" })}: </span>
              <span className="text-slate-600">{thread.lastAiExtractedAt ?? "—"}</span>
            </div>
          </div>
        ) : null}
      </Panel>
    ),
    aiQuestion: (
      <Panel
        title={<UiText id="lead.workbench.ai-question.title" />}
        subtitle={<UiText id="lead.workbench.ai-question.subtitle" />}
      >
        <div className="space-y-3">
          <InfoStrip className="border-indigo-100 bg-indigo-50/70 text-indigo-900">
            <div className="text-sm leading-6">
              {copy({
                // Was "above" — the AI block now lives on the worker
                // profile section, not in this one.
                en: "For saved structured extraction, open the AI data strip on the worker profile.",
                vi: "Muốn cập nhật dữ liệu trích xuất đã lưu, mở khối Dữ liệu AI ở mục Hồ sơ lao động."
              })}
            </div>
          </InfoStrip>
          <Input label={copy({ en: "Question", vi: "Câu hỏi" })} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => { if (selectedThreadId) aiMutation.mutate({ threadId: selectedThreadId, prompt }); }} disabled={!selectedThreadId || aiMutation.isPending}>
              {aiMutation.isPending ? copy({ en: "Running AI query...", vi: "Đang hỏi AI..." }) : copy({ en: "Run query", vi: "Hỏi AI" })}
            </Button>
            <span className="text-sm text-slate-500">{selectedThreadId ? copy({ en: `Using thread ${selectedThreadId}`, vi: `Đang dùng luồng hội thoại ${selectedThreadId}` }) : copy({ en: "No thread available", vi: "Không có luồng hội thoại" })}</span>
          </div>
          {aiMutation.data ? renderAiQueryResult(aiMutation.data.result, copy) : null}
        </div>
      </Panel>
    )
  };

  // The forward step the banner leads with: the first allowed move that is not a drop-out.
  const nextStatus = (transitionsQuery.data?.allowed ?? []).find(
    (status) => status !== transitionsQuery.data?.previous && status !== "disqualified" && !status.toLowerCase().includes("failed")
  );

  const team = nextStepTeam(lead.status, pickPlacement(applicationsQuery.data?.data ?? []));

  return (
    <div className="space-y-4">
      <ReturnNavigation
        label={returnLabel}
        toConversations={returnState.from.startsWith("/conversations")}
        onBack={() => navigate(returnState.from)}
        copy={copy}
      />

      <section className="rounded-2xl border border-slate-200 bg-white shadow-card" data-crm-component="lead-identity">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-3.5">
            <InitialsAvatar name={getLeadDisplayName(lead)} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h1 className="text-xl font-bold leading-tight text-slate-900">{getLeadDisplayName(lead)}</h1>
                <StageTag status={lead.status} />
                {lead.priorityAt ? <Badge tone="danger">{copy({ en: "Priority", vi: "Ưu tiên xử lý riêng" })}</Badge> : null}
              </div>
              {lead.priorityReason ? (
                <div className="mt-1 break-words text-sm text-slate-700">{copy({ en: "Why priority: ", vi: "Lý do ưu tiên: " })}{lead.priorityReason}</div>
              ) : null}
              <div className="mt-1 text-sm text-slate-500">
                {[
                  getLeadFullNameLabel(lead),
                  lead.region || copy({ en: "No region", vi: "Chưa có khu vực" }),
                  formatChannel(lead.leadSource ?? lead.source),
                  lead.phone || copy({ en: "No phone", vi: "Chưa có số điện thoại" })
                ].filter(Boolean).join(" · ")}
              </div>
              <div className="mt-0.5 text-[13px] text-slate-500">
                {candidate
                  ? `${copy({ en: "Candidate", vi: "Mã ứng viên" })} ${candidate.code ?? candidate.id}`
                  : copy({ en: "No candidate created yet", vi: "Chưa tạo hồ sơ ứng viên" })}
              </div>
            </div>
          </div>
          <div className="border-slate-200 md:border-l md:pl-5">
            <ScoreRing
              size="lg"
              score={lead.leadScore}
              label={lead.leadClassification ? formatEnum(lead.leadClassification) : copy({ en: "Unclassified", vi: "Chưa phân loại" })}
              caption={copy({ en: "Lead score", vi: "Điểm ứng viên" })}
            />
          </div>
          {threads[0] ? (
            <Link
              to={`/conversations?threadId=${threads[0].id}`}
              state={toConversation}
              className="ml-auto inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-indigo-600 bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-control hover:bg-indigo-700 max-md:ml-0 max-md:min-h-[44px]"
            >
              {copy({ en: "Open conversation", vi: "Mở hội thoại" })}
              {threads.length > 1 ? ` (${threads.length})` : ""}
            </Link>
          ) : null}
        </div>
        <div className="border-t border-slate-200 px-2 pt-1">
          <LeadStatusLine status={lead.status} />
        </div>
      </section>

      {phoneMergeConflictId ? (
        <InfoStrip className="border-rose-300 bg-rose-50 text-rose-900">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone="danger">{copy({ en: "Phone already in use", vi: "Trùng số điện thoại" })}</Badge>
            <span>
              {copy({
                en: "AI extracted a phone number that already belongs to another lead. The phone column was NOT auto-applied.",
                vi: "AI đã trích xuất số điện thoại trùng với một ứng viên khác. Số điện thoại chưa được tự động áp dụng."
              })}
            </span>
            <Link to={`/leads/${phoneMergeConflictId}`} className="font-semibold underline">{copy({ en: "Open that record", vi: "Mở hồ sơ đang dùng số này" })}</Link>
          </div>
        </InfoStrip>
      ) : null}

      <LeadDuplicatesNotice key={leadId} lead={lead} />

      {lead.archivedAt ? <LeadArchivedNotice lead={lead} onRestore={() => setArchiveOpen(true)} /> : null}

      {lead.pausedAt && !lead.archivedAt ? <LeadPausedNotice lead={lead} onResume={() => setWorkAction("resume")} /> : null}

      {!lead.archivedAt && !lead.pausedAt && (canTransitionLeadStatus || (transitionsQuery.data?.blocked ?? []).length) ? (
      <section className="rounded-2xl border border-indigo-200 bg-indigo-50 px-3.5 py-3" data-crm-component="lead-next-step">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-indigo-700">{copy({ en: "Next step", vi: "Việc cần làm" })}</div>
            <div className="text-[17px] font-bold leading-snug text-slate-900">
              {nextStatus === "departed"
                ? copy({ en: "Schedule the flight, then confirm the departure", vi: "Lên lịch bay, sau đó xác nhận đã xuất cảnh" })
                : nextStatus
                ? copy({ en: `Move to ${formatLeadStatus(nextStatus)}`, vi: `Đưa hồ sơ sang bước ${formatLeadStatus(nextStatus)}` })
                : copy({ en: "No forward step is available from here", vi: "Hồ sơ hiện chưa có bước tiếp theo" })}
            </div>
            {nextStatus && team ? (
              <div className="mt-0.5 text-sm text-slate-600">
                {copy({ en: "Responsible: ", vi: "Bộ phận phụ trách: " })}<span className="font-semibold text-slate-800">{copy(team)}</span>
              </div>
            ) : null}
            {nextStatus === "departed" ? (
              <div className="mt-0.5 text-sm text-slate-600">
                {copy({ en: "Both are in the Flight section of this page.", vi: "Cả hai việc này nằm ở phần Lịch bay của trang này." })}
              </div>
            ) : null}
            {(transitionsQuery.data?.blocked ?? []).filter((b) => b.status !== "departed").map((b) => (
              <div key={b.status} className="mt-0.5 text-sm text-slate-600">
                {copy({ en: `${formatLeadStatus(b.status)} is locked: `, vi: `Chưa thể chuyển sang ${formatLeadStatus(b.status)}: ` })}
                <span className="font-semibold text-slate-800">{b.reason}</span>
              </div>
            ))}
          </div>
          <ToolbarActions>
            {/* Back: undo the last step (one place along the status line). */}
            {canTransitionLeadStatus && transitionsQuery.data?.previous ? (
              <span
                data-crm-action="status-back"
                title={copy({
                  en: "Move the lead back one step on the status line",
                  vi: "Đưa ứng viên lùi lại một bước trên thanh trạng thái"
                })}
              >
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => transitionLead.mutate({ id: leadId, status: transitionsQuery.data!.previous! })}
                  disabled={transitionLead.isPending}
                >
                  {`← ${copy({ en: "Back to", vi: "Quay lại" })} ${formatLeadStatus(transitionsQuery.data.previous)}`}
                </Button>
              </span>
            ) : null}
            {/* Departed is not a plain move: it is confirmed in the Flight section. */}
            {canTransitionLeadStatus && (transitionsQuery.data?.allowed ?? [])
              .filter((next) => next !== "departed")
              // Already offered as Back (Rớt đơn's only move is back to Đang ghép đơn).
              .filter((next) => next !== transitionsQuery.data?.previous)
              .map((next) => {
              const blocker = (transitionsQuery.data?.blocked ?? []).find((b) => b.status === next);
              const isBlocked = Boolean(blocker);
              const isDisqualify = next === "disqualified";
              const isDanger = next.toLowerCase().includes("failed") || isDisqualify;
              return (
                <span key={next} title={blocker?.reason ?? ""} className={isBlocked ? "cursor-not-allowed" : undefined}>
                  <Button
                    variant={isDanger ? "danger" : next === nextStatus ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => {
                      if (isDisqualify) {
                        // Two-step: open the inline reason form instead of transitioning immediately.
                        setDisqualifyDraft("");
                        return;
                      }
                      transitionLead.mutate({ id: leadId, status: next });
                    }}
                    disabled={transitionLead.isPending || isBlocked}
                  >
                    {copy({ en: "Move to", vi: "Chuyển sang" })} {formatLeadStatus(next)}
                    {isBlocked ? " 🔒" : ""}
                  </Button>
                </span>
              );
            })}
          </ToolbarActions>
        </div>
      </section>
      ) : null}

      {(isAdmin || canEditLeads || canTransitionLeadStatus) && !lead.archivedAt ? (
        <details>
          <summary className="w-fit cursor-pointer rounded-lg px-1 text-sm font-semibold text-slate-700">{copy({ en: "Lead actions", vi: "Thao tác hồ sơ" })}</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {canTransitionLeadStatus && !lead.pausedAt ? (
              <Button variant="secondary" size="sm" onClick={() => setWorkAction("pause")}>{copy({ en: "Pause", vi: "Tạm dừng hồ sơ" })}</Button>
            ) : null}
            {canEditLeads ? (
              <Button variant="secondary" size="sm" onClick={() => setWorkAction("priority")}>
                {lead.priorityAt ? copy({ en: "Change priority reason", vi: "Sửa lý do ưu tiên" }) : copy({ en: "Priority handling", vi: "Ưu tiên xử lý riêng" })}
              </Button>
            ) : null}
            {canEditLeads && lead.priorityAt ? (
              <Button variant="secondary" size="sm" disabled={priority.isPending} onClick={() => priority.mutate({ id: leadId, reason: null })}>
                {copy({ en: "Remove priority", vi: "Bỏ ưu tiên riêng" })}
              </Button>
            ) : null}
            {isAdmin ? <Button variant="secondary" size="sm" onClick={() => setArchiveOpen(true)}>{copy({ en: "Archive lead", vi: "Lưu trữ hồ sơ" })}</Button> : null}
          </div>
        </details>
      ) : null}

      {disqualifyDraft !== null && !lead.archivedAt && !lead.pausedAt ? (
        <InfoStrip className="border-rose-300 bg-rose-50 text-rose-900">
          <div className="flex w-full flex-col gap-3">
            <div className="flex items-center gap-2">
              <Badge tone="danger">{copy({ en: "Confirm disqualification", vi: "Xác nhận loại ứng viên" })}</Badge>
              <span className="text-sm font-medium">
                {copy({
                  en: "Provide a reason so the team can review or roll this back later.",
                  vi: "Hãy nêu lý do để cả nhóm có thể xem lại hoặc khôi phục sau này."
                })}
              </span>
            </div>
            <Input
              label={copy({ en: "Reason", vi: "Lý do" })}
              value={disqualifyDraft}
              onChange={(event) => setDisqualifyDraft(event.target.value)}
              placeholder={copy({
                en: "e.g. wrong phone, abandoned conversation, ineligible age…",
                vi: "VD: sai số điện thoại, không phản hồi, không đủ tuổi…"
              })}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="danger"
                size="sm"
                disabled={transitionLead.isPending || disqualifyDraft.trim().length === 0}
                onClick={() => {
                  transitionLead.mutate(
                    { id: leadId, status: "disqualified", disqualifiedReason: disqualifyDraft.trim() },
                    { onSuccess: () => setDisqualifyDraft(null) }
                  );
                }}
              >
                {transitionLead.isPending
                  ? copy({ en: "Disqualifying…", vi: "Đang loại…" })
                  : copy({ en: "Confirm disqualify", vi: "Xác nhận loại" })}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setDisqualifyDraft(null)} disabled={transitionLead.isPending}>
                {copy({ en: "Cancel", vi: "Hủy" })}
              </Button>
            </div>
          </div>
        </InfoStrip>
      ) : null}

      {lead.status === "disqualified" ? (
        <InfoStrip className="border-rose-300 bg-rose-50 text-rose-900">
          <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="danger">{copy({ en: "Lead disqualified", vi: "Hồ sơ đã bị loại" })}</Badge>
                {lead.previousStatus ? (
                  <span className="text-xs">
                    {copy({ en: "Previous status:", vi: "Trạng thái trước:" })}{" "}
                    <span className="font-semibold">{formatLeadStatus(lead.previousStatus)}</span>
                  </span>
                ) : null}
              </div>
              <div className="mt-1 text-sm leading-6">
                <span className="font-semibold">{copy({ en: "Reason:", vi: "Lý do:" })}</span>{" "}
                {lead.disqualifiedReason || copy({ en: "(no reason recorded)", vi: "(không có lý do được ghi nhận)" })}
              </div>
              <div className="mt-0.5 text-xs text-rose-700/80">
                {lead.disqualifiedByUsername ? (
                  <>
                    {copy({ en: "By", vi: "Bởi" })}{" "}
                    <span className="font-semibold">{lead.disqualifiedByUsername}</span>
                  </>
                ) : null}
                {lead.disqualifiedAt ? (
                  <>
                    {lead.disqualifiedByUsername ? " · " : ""}
                    {copy({ en: "On", vi: "Vào" })}{" "}
                    <span className="font-mono">{new Date(lead.disqualifiedAt).toLocaleString()}</span>
                  </>
                ) : null}
              </div>
            </div>
            <span
              title={
                lead.previousStatus
                  ? copy({
                      en: `Restore to ${lead.previousStatus}`,
                      vi: `Khôi phục về ${formatLeadStatus(lead.previousStatus)}`
                    })
                  : copy({
                      en: "No previous status recorded — cannot restore automatically",
                      vi: "Không có trạng thái trước — không thể khôi phục tự động"
                    })
              }
            >
              {isAdmin ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={restoreLead.isPending || !lead.previousStatus || Boolean(lead.archivedAt)}
                  onClick={() => restoreLead.mutate(leadId)}
                >
                  {restoreLead.isPending
                    ? copy({ en: "Restoring…", vi: "Đang khôi phục…" })
                    : lead.previousStatus
                      ? copy({
                          en: `Restore to ${formatLeadStatus(lead.previousStatus)}`,
                          vi: `Khôi phục về ${formatLeadStatus(lead.previousStatus)}`
                        })
                      : copy({ en: "Restore unavailable", vi: "Không thể khôi phục" })}
                </Button>
              ) : (
                <span className="text-xs text-slate-500">
                  {copy({ en: "Admin only", vi: "Chỉ admin có thể khôi phục" })}
                </span>
              )}
            </span>
          </div>
        </InfoStrip>
      ) : null}

      <CandidateWorkbench
        // Template authoring is full-admin only (ui-templates is @Roles(Admin)).
        tabsAction={
          isAdmin ? (
            <Link to="/ui-templates?tab=layout" className="text-[13px] font-semibold text-indigo-600 hover:underline">
              {copy({ en: "Customize layout", vi: "Tùy chỉnh bố cục" })}
            </Link>
          ) : null
        }
        // Opens on the layout's first tab (Worker profile in the built-in layout).
        sections={visibleLeadDetailsTabs(leadDetailsLayout).map((tab) => ({
          key: tab.id,
          label: tab.builtIn ? undefined : layoutTabLabel(tab.label, copy),
          content: (
            <div className={LAYOUT_GRID_CLASS} data-crm-tab={tab.id}>
              {tab.blocks.map((block) => (
                <div key={block.id} className={blockSpanClass(block.width)} data-crm-block={block.id} data-crm-width={block.width}>
                  {blocks[block.id]}
                </div>
              ))}
            </div>
          )
        }))}
      />

      {workAction ? <LeadWorkDialog lead={lead} action={workAction} onClose={() => setWorkAction(null)} /> : null}
      {archiveOpen ? <LeadArchiveDialog lead={lead} onClose={() => setArchiveOpen(false)} /> : null}
      {dossierOpen ? (
        <DossierModal
          name={getLeadDisplayName(lead)}
          profile={candidate?.profile}
          onClose={() => setDossierOpen(false)}
        />
      ) : null}
      {formModalOpen ? (
        <FormIntakeModal
          leadId={leadId}
          onClose={() => setFormModalOpen(false)}
          onViewDossier={() => {
            setFormModalOpen(false);
            setDossierOpen(true);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * AI freeform query results can be either a plain string (when Gemini returns
 * unstructured text) or an arbitrary JSON object (when it returns structured
 * data, e.g. `{ extracted, summary, hasRequiredInfo }`).
 *
 * Rendering a raw object as a React child throws "Objects are not valid as a
 * React child" and unmounts the page. This helper handles both shapes:
 *   - string  → rendered inline
 *   - object  → if a `summary`/`text`/`answer` string field exists, surfaced
 *               as the headline; the full payload sits in a collapsible
 *               <details> as pretty-printed JSON
 *   - other   → fallback to JSON dump
 */
function renderAiQueryResult(
  result: string | Record<string, unknown> | null | undefined,
  copy: (value: { en: string; vi: string }) => string,
) {
  if (result === null || result === undefined) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
        <div className="mb-2 text-[13px] font-semibold text-slate-400">AI</div>
        {copy({ en: "No response.", vi: "Không có phản hồi." })}
      </div>
    );
  }

  if (typeof result === "string") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-700">
        <div className="mb-2 text-[13px] font-semibold text-slate-400">AI</div>
        {result}
      </div>
    );
  }

  // Object — pull a headline summary if the model included one
  const headline =
    pickStringField(result, "summary") ??
    pickStringField(result, "text") ??
    pickStringField(result, "answer") ??
    pickStringField(result, "content");

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-700">
      <div className="mb-2 text-[13px] font-semibold text-slate-400">AI</div>
      {headline ? <div className="mb-3 whitespace-pre-wrap">{headline}</div> : null}
      <details className="rounded-2xl border border-slate-200 bg-white px-3 py-2">
        <summary className="cursor-pointer text-[13px] font-semibold text-slate-500">
          {copy({ en: "Full response (JSON)", vi: "Phản hồi đầy đủ (JSON)" })}
        </summary>
        <pre className="mt-2 max-h-72 overflow-auto text-xs leading-5 text-slate-600">
          {JSON.stringify(result, null, 2)}
        </pre>
      </details>
    </div>
  );
}

function pickStringField(obj: Record<string, unknown>, key: string): string | null {
  const v = obj[key];
  return typeof v === "string" && v.trim().length > 0 ? v : null;
}

function readString(value: unknown) {
  return value == null ? "" : String(value);
}

function readBooleanString(value: unknown) {
  return typeof value === "boolean" ? String(value) : "";
}

function readQualificationNote(verified: Record<string, unknown>) {
  const meta = verified._qualificationMeta as Record<string, unknown> | undefined;
  return typeof meta?.note === "string" ? meta.note : "";
}

function parseNumber(value: string) {
  return value.trim() ? Number(value) : undefined;
}

function parseBoolean(value: string) {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

function buildQualificationPatch(form: Record<string, string>) {
  return {
    // Canonical key as of 2026-05-28 — backend resolver treats birthYear/age
    // as semantic aliases; the form stops sending `age` so the lossy
    // `currentYear - age` derivation in syncProfileFromVerifiedLeadData is
    // skipped in favour of the operator's precise year.
    birthYear: parseNumber(form.birthYear),
    gender: form.gender || undefined,
    hasPassport: parseBoolean(form.hasPassport),
    height: parseNumber(form.height),
    weight: parseNumber(form.weight),
    experienceLevel: form.experienceLevel || undefined,
    experienceYears: parseNumber(form.experienceYears),
    hasStrongSkills: parseBoolean(form.hasStrongSkills),
    experienceField: form.experienceField || undefined,
    desiredIndustry: form.desiredIndustry || undefined,
    readyToDepartInMonths: parseNumber(form.readyToDepartInMonths),
    understandsJobNature: parseBoolean(form.understandsJobNature),
    preferredRegion: form.preferredRegion ? form.preferredRegion.split(",").map((item) => item.trim()).filter(Boolean) : undefined,
    desiredSalary: form.desiredSalary || undefined,
    lateCancellationCount: parseNumber(form.lateCancellationCount),
    noShowCount: parseNumber(form.noShowCount),
    unreasonableCancellationCount: parseNumber(form.unreasonableCancellationCount),
    inconsistentInfoCount: parseNumber(form.inconsistentInfoCount),
    hasWorkedAbroad: parseBoolean(form.hasWorkedAbroad),
    hasCleanHistoryAbroad: parseBoolean(form.hasCleanHistoryAbroad),
    tattooStatus: form.tattooStatus || undefined,
    healthMeetsCriteria: parseBoolean(form.healthMeetsCriteria),
    hasRiskHistory: form.hasRiskHistory || undefined,
    note: form.note || undefined
  };
}
