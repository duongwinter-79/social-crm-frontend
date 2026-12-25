import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  InfoCard,
  Input,
  PaginationFooter,
  SectionHeader,
  Select,
  useImeSafeInput
} from "@social-crm/ui";
import {
  useSendZaloMessageMutation,
  useSessionStore,
  useThreadDetailQuery,
  useThreadMessagesQuery,
  useThreadsQuery,
  type MessageRecord,
  type ThreadSummary
} from "@social-crm/api";
import { createReturnState, saveRouteScroll, useRestoreRouteScroll, type NavigationReturnState } from "@/app/navigation-state";
import { applySearchParamUpdates, readPageIndex, readStringOption, type SearchParamValue } from "@/app/search-params";
import { InitialsAvatar } from "@/components/lead-visuals";
import { MessageImageAttachment } from "@/components/message-image-attachment";
import { RefreshButton } from "@/components/refresh-button";
import { useI18n } from "@/i18n";
import { UiText } from "@/ui-text/ui-text";

const PAGE_SIZE = 20;
/** Zalo's text message limit; mirrors ZALO_TEXT_MAX_LENGTH on the backend. */
const ZALO_TEXT_MAX_LENGTH = 2000;
const MESSAGE_LIMIT = 50;
const CHANNEL_OPTIONS = ["zalo", "facebook", "miniapp"] as const;
const CHANNEL_FILTER_OPTIONS = ["all", ...CHANNEL_OPTIONS] as const;
const ANALYZE_STATUS_OPTIONS = ["pending", "analyzing", "completed", "needs_phone"] as const;
const CONVERSATION_PARAM_DEFAULTS = {
  page: 1,
  q: "",
  channel: "zalo",
  analyzeStatus: "",
  threadId: ""
};

function formatDateTime(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function previewText(value?: string | null) {
  if (!value?.trim()) return "-";
  return value.length > 120 ? `${value.slice(0, 120)}...` : value;
}

function textValue(value: unknown, fallback = "-") {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
}

function toneForAnalyzeStatus(status?: string) {
  if (status === "completed") return "success" as const;
  if (status === "analyzing") return "warning" as const;
  if (status === "needs_phone") return "danger" as const;
  return "neutral" as const;
}

type CopyFn = ReturnType<typeof useI18n>["copy"];
type FormatFieldLabelFn = ReturnType<typeof useI18n>["formatFieldLabel"];
type FormatFieldValueFn = ReturnType<typeof useI18n>["formatFieldValue"];
type FormatConfidenceFn = ReturnType<typeof useI18n>["formatConfidence"];
type FormatExtractionSourceSummaryFn = ReturnType<typeof useI18n>["formatExtractionSourceSummary"];

function getLeadName(thread: ThreadSummary | null | undefined, fallback: string) {
  const lead = thread?.lead;
  if (lead) return lead.displayName?.trim() || thread?.externalId || fallback;
  return thread?.externalId || fallback;
}

function recordEntries(record?: Record<string, unknown> | null) {
  if (!record) return [];
  return Object.entries(record).filter(([, value]) => value !== null && value !== undefined && value !== "");
}

function formatAnalyzeStatus(status: string, copy: CopyFn) {
  if (status === "completed") return copy({ en: "Completed", vi: "Đã phân tích" });
  if (status === "analyzing") return copy({ en: "Analyzing", vi: "Đang phân tích" });
  if (status === "needs_phone") return copy({ en: "Needs phone", vi: "Thiếu số điện thoại" });
  return copy({ en: "Pending", vi: "Chờ xử lý" });
}

function formatMessageDirection(direction: string, copy: CopyFn) {
  return direction === "inbound"
    ? copy({ en: "Candidate", vi: "Ứng viên" })
    : copy({ en: "Sao Mai", vi: "Sao Mai" });
}

function formatMessageType(type: string, copy: CopyFn) {
  if (type === "image") return copy({ en: "Image", vi: "Hình ảnh" });
  if (type === "text") return copy({ en: "Text", vi: "Tin nhắn" });
  return type;
}

function formatSourceValue(value: unknown, formatExtractionSourceSummary: FormatExtractionSourceSummaryFn) {
  if (typeof value !== "string") return textValue(value);
  const [provider, model] = value.split(":");
  if (["gemini", "groq", "openrouter"].includes(provider.toLowerCase())) {
    return model ? `AI (${model})` : "AI";
  }
  return formatExtractionSourceSummary(value);
}

function formatExtractedValue(
  key: string,
  value: unknown,
  formatFieldValue: FormatFieldValueFn,
  formatConfidence: FormatConfidenceFn,
  formatExtractionSourceSummary: FormatExtractionSourceSummaryFn
) {
  if (key === "confidence" && typeof value === "string") return formatConfidence(value);
  if (key === "source") return formatSourceValue(value, formatExtractionSourceSummary);
  if (key === "extractedAt" && typeof value === "string") return formatDateTime(value);
  return formatFieldValue(key, value);
}

function ThreadCard(props: {
  thread: ThreadSummary;
  selected: boolean;
  onSelect: () => void;
  copy: CopyFn;
}) {
  const leadName = getLeadName(props.thread, props.copy({ en: "Zalo user", vi: "Người dùng Zalo" }));
  const { formatChannel } = useI18n();
  const lastMessage = props.thread.lastMessage;

  return (
    <button
      type="button"
      onClick={props.onSelect}
      aria-pressed={props.selected}
      className={`block w-full border-b border-l-[3px] border-b-slate-200 px-3 py-2.5 text-left transition-colors ${
        props.selected ? "border-l-indigo-500 bg-indigo-50" : "border-l-transparent bg-white hover:bg-slate-50"
      }`}
    >
      <div className="flex items-center gap-2">
        <InitialsAvatar name={leadName} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold text-slate-900">{leadName}</span>
            <span className="shrink-0 text-xs text-slate-500">{formatDateTime(lastMessage?.createdAt ?? props.thread.lastMessageAt)}</span>
          </div>
          <div className="truncate text-[13px] text-slate-500">{props.thread.lead?.phone || props.thread.externalId || props.copy({ en: "No phone", vi: "Chưa có số điện thoại" })}</div>
        </div>
      </div>
      <div className="mt-1.5 line-clamp-1 text-sm font-medium text-slate-700">{previewText(lastMessage?.content)}</div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[13px] text-slate-500">
        <span>
          {formatChannel(props.thread.channel)} · {props.thread.messageCount} {props.copy({ en: "messages", vi: "tin nhắn" })}
          {props.thread.unscannedTextCount > 0 ? (
            <span className="font-semibold text-amber-700">
              {" · "}{props.thread.unscannedTextCount} {props.copy({ en: "unscanned", vi: "chưa quét AI" })}
            </span>
          ) : null}
        </span>
        <Badge tone={toneForAnalyzeStatus(props.thread.analyzeStatus)}>{formatAnalyzeStatus(props.thread.analyzeStatus, props.copy)}</Badge>
      </div>
    </button>
  );
}

function MessageBubble(props: { message: MessageRecord; copy: CopyFn }) {
  const inbound = props.message.direction === "inbound";
  const isImage = props.message.type === "image";

  return (
    <div className={`flex ${inbound ? "justify-start" : "justify-end"}`}>
      <div className={`max-w-[82%] rounded-3xl border px-3.5 py-2.5 ${
        inbound ? "rounded-tl border-slate-200 bg-white" : "rounded-tr border-[#c9e0fb] bg-[#dcebfb]"
      }`}>
        <MessageImageAttachment
          message={props.message}
          alt={props.copy({ en: "Zalo image", vi: "Ảnh từ Zalo" })}
          openTitle={props.copy({ en: "Open full image", vi: "Mở ảnh đầy đủ" })}
        />
        {!isImage ? (
          <div className="whitespace-pre-wrap text-[15px] leading-normal text-slate-900">
            {props.message.content || props.copy({ en: "(empty message)", vi: "(tin nhắn trống)" })}
          </div>
        ) : !props.message.mediaUrl ? (
          <div className="whitespace-pre-wrap text-[15px] leading-normal text-slate-900">
            {props.copy({ en: "[Image - no URL]", vi: "[Ảnh chưa có đường dẫn]" })}
          </div>
        ) : null}
        <div className="mt-1 text-[13px] text-slate-600">
          {[
            formatMessageDirection(props.message.direction, props.copy),
            props.message.type === "text" ? null : formatMessageType(props.message.type, props.copy),
            formatDateTime(props.message.sentAt ?? props.message.createdAt),
            props.message.aiScannedAt ? props.copy({ en: "AI scanned", vi: "AI đã quét" }) : props.copy({ en: "Pending AI", vi: "Chờ AI quét" })
          ].filter(Boolean).join(" · ")}
        </div>
        {props.message.rawPayload ? (
          <details className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-slate-500">
              {props.copy({ en: "Raw webhook payload", vi: "Dữ liệu webhook gốc" })}
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto text-xs text-slate-600">
              {JSON.stringify(props.message.rawPayload, null, 2)}
            </pre>
          </details>
        ) : null}
      </div>
    </div>
  );
}
function ExtractedDataPanel(props: {
  title: string;
  empty: string;
  data?: Record<string, unknown> | null;
  formatFieldLabel: FormatFieldLabelFn;
  formatFieldValue: FormatFieldValueFn;
  formatConfidence: FormatConfidenceFn;
  formatExtractionSourceSummary: FormatExtractionSourceSummaryFn;
}) {
  const entries = recordEntries(props.data);

  return (
    <InfoCard
      label={props.title}
      value={
        entries.length ? (
          <div className="grid gap-2">
            {entries.slice(0, 8).map(([key, value]) => (
              <div key={key} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                <span className="text-[13px] font-medium text-slate-400">{props.formatFieldLabel(key)}</span>
                <span className="max-w-[60%] text-right text-sm text-slate-700">
                  {formatExtractedValue(
                    key,
                    value,
                    props.formatFieldValue,
                    props.formatConfidence,
                    props.formatExtractionSourceSummary
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : props.empty
      }
    />
  );
}

function ChevronDownIcon(props: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`h-4 w-4 transition-transform ${props.open ? "rotate-180" : ""}`}
    >
      <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  );
}

/**
 * Admin-only composer that sends a text from the OA to this thread's Zalo user.
 * The backend derives the recipient from the thread and audits every send;
 * Zalo's own rejection (e.g. the user hasn't messaged recently) surfaces through
 * the global request-error toast.
 */
function ZaloAdminComposer(props: { threadId: string; copy: CopyFn }) {
  const [text, setText] = useState("");
  const sendMutation = useSendZaloMessageMutation();
  const ime = useImeSafeInput<HTMLTextAreaElement>(text, (event) => setText(event.target.value));
  const trimmed = text.trim();
  const canSend = trimmed.length > 0 && !sendMutation.isPending;

  useEffect(() => {
    setText("");
  }, [props.threadId]);

  function submit() {
    if (!canSend) return;
    sendMutation.mutate(
      { threadId: props.threadId, text: trimmed },
      { onSuccess: () => setText("") }
    );
  }

  return (
    <form
      className="flex flex-col gap-1.5 border-t border-slate-200 bg-white px-3.5 py-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-semibold text-indigo-700">
          {props.copy({ en: "Send as Zalo OA (admin)", vi: "Gửi bằng Zalo OA (quản trị)" })}
        </span>
        <span>{text.length}/{ZALO_TEXT_MAX_LENGTH}</span>
      </div>
      <div className="flex items-end gap-2">
        <textarea
        className="min-h-[46px] flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 max-md:text-base"
          rows={1}
        value={ime.value}
        maxLength={ZALO_TEXT_MAX_LENGTH}
        placeholder={props.copy({ en: "Type a message to this Zalo user…", vi: "Nhập tin nhắn gửi người dùng Zalo này…" })}
        onChange={ime.onChange}
        onCompositionStart={ime.onCompositionStart}
        onCompositionEnd={ime.onCompositionEnd}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            submit();
          }
        }}
        disabled={sendMutation.isPending}
        />
        <Button type="submit" disabled={!canSend} className="min-h-[46px] min-w-[68px]">
          {sendMutation.isPending
            ? props.copy({ en: "Sending…", vi: "Đang gửi…" })
            : props.copy({ en: "Send", vi: "Gửi" })}
        </Button>
      </div>
      <span className="text-xs text-slate-500">
        {props.copy({
          en: "Zalo only delivers to users who messaged the OA recently. Ctrl+Enter to send.",
          vi: "Zalo chỉ gửi được cho người dùng đã nhắn OA gần đây. Ctrl+Enter để gửi."
        })}
      </span>
    </form>
  );
}

function ConversationDetailPanel(props: {
  selectedThread: ThreadSummary | null;
  expanded: boolean;
  onToggle: () => void;
  onBackToList: () => void;
  leadReturnState: NavigationReturnState;
  location: { pathname: string; search: string };
  copy: CopyFn;
  formatEnum: (value: string) => string;
  formatFieldLabel: FormatFieldLabelFn;
  formatFieldValue: FormatFieldValueFn;
  formatConfidence: FormatConfidenceFn;
  formatExtractionSourceSummary: FormatExtractionSourceSummaryFn;
}) {
  const thread = props.selectedThread;
  const canToggle = Boolean(thread);
  const title = thread
    ? getLeadName(thread, props.copy({ en: "Zalo user", vi: "Người dùng Zalo" }))
    : props.copy({ en: "Conversation detail", vi: "Chi tiết hội thoại" });
  const subtitle = thread
    ? `${props.formatEnum(thread.channel)} • ${thread.messageCount} ${props.copy({ en: "messages", vi: "tin nhắn" })} • ${formatDateTime(thread.lastMessageAt)}`
    : undefined;

  return (
    <div className="shrink-0 border-b border-slate-200 px-3.5 py-2.5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={props.onBackToList} className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 lg:hidden">
          {props.copy({ en: "List", vi: "Danh sách" })}
        </button>
        {thread ? (
          <span className="max-md:hidden">
            <InitialsAvatar name={title} />
          </span>
        ) : null}
        <button
          type="button"
          onClick={canToggle ? props.onToggle : undefined}
          disabled={!canToggle}
          className="min-w-0 flex-1 rounded-xl text-left outline-none transition focus-visible:ring-2 focus-visible:ring-indigo-300 disabled:cursor-default"
          aria-expanded={canToggle ? props.expanded : undefined}
        >
          <h2 className="truncate text-[17px] font-bold leading-tight text-slate-900">{title}</h2>
          {subtitle ? <p className="truncate text-[13px] text-slate-500">{subtitle}</p> : null}
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {thread?.lead ? (
            <Link
              to={`/leads/${thread.lead.id}`}
              state={props.leadReturnState}
              onClick={() => saveRouteScroll(props.location)}
              className="inline-flex min-h-[34px] items-center rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 hover:bg-indigo-50 max-md:min-h-[44px]"
            >
              <span className="max-md:hidden">{props.copy({ en: "Open lead", vi: "Mở ứng viên" })}</span>
              <span className="md:hidden">{props.copy({ en: "Lead", vi: "Ứng viên" })}</span>
            </Link>
          ) : null}
          {canToggle ? (
            <button
              type="button"
              onClick={props.onToggle}
              className="flex h-[34px] w-[34px] items-center justify-center rounded-xl max-md:h-11 max-md:w-11 border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              aria-expanded={props.expanded}
              aria-label={props.expanded
                ? props.copy({ en: "Collapse conversation summary", vi: "Thu gọn thông tin hội thoại" })
                : props.copy({ en: "Expand conversation summary", vi: "Mở rộng thông tin hội thoại" })}
            >
              <ChevronDownIcon open={props.expanded} />
            </button>
          ) : null}
        </div>
      </header>

      {!thread ? (
        <div className="mt-4">
          <EmptyState
            title={<UiText id="conversations.detail.empty.title" />}
            description={<UiText id="conversations.detail.empty.desc" />}
          />
        </div>
      ) : props.expanded ? (
        <div className="mt-3 grid max-h-[45vh] gap-3 overflow-y-auto md:grid-cols-3">
          <InfoCard label={props.copy({ en: "Lead phone", vi: "Số điện thoại" })} value={thread.lead?.phone || props.copy({ en: "Missing", vi: "Thiếu" })} />
          <InfoCard label={props.copy({ en: "External user", vi: "Mã người dùng Zalo" })} value={thread.externalId || "-"} />
          <InfoCard label={props.copy({ en: "Analyze status", vi: "Trạng thái phân tích" })} value={<Badge tone={toneForAnalyzeStatus(thread.analyzeStatus)}>{formatAnalyzeStatus(thread.analyzeStatus, props.copy)}</Badge>} />
          <ExtractedDataPanel
            title={props.copy({ en: "AI extracted data", vi: "Dữ liệu AI trích xuất" })}
            empty={props.copy({ en: "No extracted fields yet", vi: "Chưa có trường trích xuất" })}
            data={thread.lead?.aiExtractedData}
            formatFieldLabel={props.formatFieldLabel}
            formatFieldValue={props.formatFieldValue}
            formatConfidence={props.formatConfidence}
            formatExtractionSourceSummary={props.formatExtractionSourceSummary}
          />
          <ExtractedDataPanel
            title={props.copy({ en: "Verified profile data", vi: "Dữ liệu đã xác minh" })}
            empty={props.copy({ en: "No verified profile data", vi: "Chưa có dữ liệu xác minh" })}
            data={thread.lead?.verifiedProfileData}
            formatFieldLabel={props.formatFieldLabel}
            formatFieldValue={props.formatFieldValue}
            formatConfidence={props.formatConfidence}
            formatExtractionSourceSummary={props.formatExtractionSourceSummary}
          />
          <InfoCard
            label={props.copy({ en: "Source", vi: "Nguồn" })}
            value={props.formatEnum(thread.lead?.source || thread.channel)}
            hint={thread.lead?.status ? `${props.copy({ en: "Lead status", vi: "Trạng thái ứng viên" })}: ${props.formatEnum(thread.lead.status)}` : undefined}
          />
        </div>
      ) : null}
    </div>
  );
}

export function ConversationsPage() {
  const {
    copy,
    formatEnum,
    formatFieldLabel,
    formatFieldValue,
    formatConfidence,
    formatExtractionSourceSummary
  } = useI18n();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("q") ?? "";
  const channel = readStringOption(searchParams, "channel", CHANNEL_FILTER_OPTIONS, "zalo");
  const analyzeStatus = readStringOption(searchParams, "analyzeStatus", ANALYZE_STATUS_OPTIONS);
  const page = readPageIndex(searchParams);
  const selectedThreadId = searchParams.get("threadId") ?? "";
  const deferredSearch = useDeferredValue(search);
  const leadReturnState = createReturnState(location, copy({ en: "Conversations", vi: "Hội thoại" }));

  const updateConversationParams = (
    updates: Record<string, SearchParamValue>,
    options: { replace?: boolean } = {}
  ) => {
    setSearchParams(
      (current) => applySearchParamUpdates(current, updates, CONVERSATION_PARAM_DEFAULTS),
      { replace: options.replace }
    );
  };

  const threadsQuery = useThreadsQuery({
    offset: page * PAGE_SIZE,
    limit: PAGE_SIZE,
    channel: channel === "all" ? undefined : channel,
    analyzeStatus: analyzeStatus || undefined,
    search: deferredSearch || undefined
  });

  const threads = threadsQuery.data?.data ?? [];
  const total = threadsQuery.data?.total ?? 0;
  useRestoreRouteScroll(location, !threadsQuery.isLoading);
  const selectedThreadDetailQuery = useThreadDetailQuery(selectedThreadId || undefined);
  const selectedThread = useMemo(() => {
    return threads.find((thread) => thread.id === selectedThreadId)
      ?? selectedThreadDetailQuery.data
      ?? (!selectedThreadId ? threads[0] ?? null : null);
  }, [selectedThreadId, selectedThreadDetailQuery.data, threads]);
  const [detailExpanded, setDetailExpanded] = useState(false);
  // Phones and small tablets show one pane at a time. A link that names a
  // conversation opens on it; otherwise the list comes first.
  const [chatOpen, setChatOpen] = useState(() => Boolean(selectedThreadId));

  useEffect(() => {
    if (threadsQuery.isLoading) return;
    if (!selectedThreadId && threads.length) {
      updateConversationParams({ threadId: threads[0].id }, { replace: true });
    }
  }, [selectedThreadId, threads, threadsQuery.isLoading]);

  useEffect(() => {
    setDetailExpanded(false);
  }, [selectedThread?.id]);

  const { user } = useSessionStore();
  const isAdmin = Boolean(user?.roles?.includes("admin"));
  const messagesQuery = useThreadMessagesQuery(selectedThread?.id, {
    offset: 0,
    limit: MESSAGE_LIMIT
  });
  const messages = [...(messagesQuery.data?.data ?? [])].reverse();

  // Open each conversation at its newest message, like any chat window.
  const messagesRef = useRef<HTMLDivElement>(null);
  const newestMessageId = messages[messages.length - 1]?.id;
  useEffect(() => {
    const pane = messagesRef.current;
    if (pane) pane.scrollTop = pane.scrollHeight;
  }, [newestMessageId, chatOpen]);

  const stats = useMemo(() => {
    return {
      loaded: threads.length,
      needsPhone: threads.filter((thread) => thread.analyzeStatus === "needs_phone").length,
      unscanned: threads.reduce((sum, thread) => sum + thread.unscannedTextCount, 0),
      linkedLeads: threads.filter((thread) => Boolean(thread.lead)).length
    };
  }, [threads]);

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100vh-85px)] lg:min-h-[520px]">
      <div className={chatOpen ? "max-lg:hidden" : undefined}>
        <SectionHeader title={<UiText id="conversations.inbox.title" />} description={<UiText id="conversations.inbox.desc" />} />
      </div>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[360px_minmax(0,1fr)]">
        <section data-crm-component="panel" aria-label={copy({ en: "Conversation list", vi: "Danh sách hội thoại" })} className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card ${chatOpen ? "max-lg:hidden" : ""}`}>
          <div className="shrink-0 space-y-2 border-b border-slate-200 p-3">
            <Input
              aria-label={copy({ en: "Search", vi: "Tìm kiếm" })}
              value={search}
              onChange={(event) => {
                const value = event.target.value;
                startTransition(() => {
                  updateConversationParams({ q: value, page: null, threadId: null }, { replace: true });
                });
              }}
              placeholder={copy({ en: "Name, phone or Zalo id", vi: "Tên, số điện thoại hoặc mã Zalo" })}
            />
            <div className="grid grid-cols-2 gap-2">
              <Select
                aria-label={copy({ en: "Channel", vi: "Kênh" })}
                value={channel}
                onChange={(event) => {
                  updateConversationParams({ channel: event.target.value, page: null, threadId: null });
                }}
              >
                <option value="all">{copy({ en: "All channels", vi: "Tất cả kênh" })}</option>
                {CHANNEL_OPTIONS.map((value) => (
                  <option key={value} value={value}>{formatEnum(value)}</option>
                ))}
              </Select>
              <Select
                aria-label={copy({ en: "Extraction status", vi: "Trạng thái trích xuất" })}
                value={analyzeStatus}
                onChange={(event) => {
                  updateConversationParams({ analyzeStatus: event.target.value, page: null, threadId: null });
                }}
              >
                <option value="">{copy({ en: "AI status", vi: "Trạng thái AI" })}</option>
                {ANALYZE_STATUS_OPTIONS.map((value) => (
                  <option key={value} value={value}>{formatAnalyzeStatus(value, copy)}</option>
                ))}
              </Select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] leading-snug text-slate-500">
                {[
                  copy({ en: `${total} conversations`, vi: `${total} hội thoại` }),
                  copy({ en: `${stats.linkedLeads} linked to a lead`, vi: `${stats.linkedLeads} đã liên kết ứng viên` }),
                  copy({ en: `${stats.needsPhone} without a phone`, vi: `${stats.needsPhone} thiếu số điện thoại` }),
                  copy({ en: `${stats.unscanned} messages waiting for AI`, vi: `${stats.unscanned} tin nhắn chờ AI` })
                ].join(" · ")}
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    updateConversationParams({
                      q: null,
                      channel: null,
                      analyzeStatus: null,
                      page: null,
                      threadId: null
                    });
                  }}
                >
                  {copy({ en: "Reset", vi: "Đặt lại" })}
                </Button>
                <RefreshButton
                  label={copy({ en: "Refresh conversations", vi: "Tải lại hội thoại" })}
                  refreshingLabel={copy({ en: "Refreshing conversations", vi: "Đang tải lại hội thoại" })}
                  isRefreshing={threadsQuery.isFetching}
                  onRefresh={() => void threadsQuery.refetch()}
                />
              </div>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {threads.length ? (
              threads.map((thread) => (
                <ThreadCard
                  key={thread.id}
                  thread={thread}
                  selected={selectedThread?.id === thread.id}
                  onSelect={() => {
                    updateConversationParams({ threadId: thread.id });
                    setChatOpen(true);
                  }}
                  copy={copy}
                />
              ))
            ) : (
              <EmptyState
                title={<UiText id="conversations.threads.empty.title" />}
                description={<UiText id="conversations.threads.empty.desc" />}
              />
            )}
          </div>
          <PaginationFooter
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            isFetching={threadsQuery.isFetching}
            itemLabel={copy({ en: "threads", vi: "hội thoại" })}
            pageLabel={copy({ en: "Page", vi: "Trang" })}
            previousLabel={copy({ en: "Previous", vi: "Trước" })}
            nextLabel={copy({ en: "Next", vi: "Sau" })}
            onPrevious={() => updateConversationParams({ page: Math.max(1, page), threadId: null })}
            onNext={() => updateConversationParams({ page: page + 2, threadId: null })}
            className="shrink-0"
          />
        </section>

        <section data-crm-component="panel" aria-label={copy({ en: "Conversation", vi: "Nội dung hội thoại" })} className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card max-lg:h-[calc(100dvh-140px)] ${chatOpen ? "" : "max-lg:hidden"}`}>
          <ConversationDetailPanel
            onBackToList={() => setChatOpen(false)}
            selectedThread={selectedThread}
            expanded={detailExpanded}
            onToggle={() => setDetailExpanded((value) => !value)}
            leadReturnState={leadReturnState}
            location={location}
            copy={copy}
            formatEnum={formatEnum}
            formatFieldLabel={formatFieldLabel}
            formatFieldValue={formatFieldValue}
            formatConfidence={formatConfidence}
            formatExtractionSourceSummary={formatExtractionSourceSummary}
          />

          <div ref={messagesRef} aria-busy={messagesQuery.isFetching} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 ">
              {messages.length ? (
                messages.map((message) => (
                  <MessageBubble key={message.id} message={message} copy={copy} />
                ))
              ) : (
                <EmptyState
                  title={copy({ en: "No messages loaded", vi: "Chưa tải được tin nhắn" })}
                  description={copy({
                    en: "Select a thread with stored webhook messages or refresh after a new inbound event.",
                    vi: "Chọn luồng có tin nhắn webhook đã lưu hoặc tải lại sau khi có sự kiện mới."
                  })}
                />
              )}
            </div>
            {isAdmin && selectedThread?.channel === "zalo" ? (
              <ZaloAdminComposer threadId={selectedThread.id} copy={copy} />
            ) : null}
        </section>
      </div>
    </div>
  );
}
