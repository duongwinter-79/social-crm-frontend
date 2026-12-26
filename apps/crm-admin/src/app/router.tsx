import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams, Link } from "react-router-dom";
import { ShellFrame, type ShellMenuControl } from "@social-crm/ui";
import { apiClient, hasPermission, startSessionLifecycle, useHealthQuery, useSessionStore, type Permission, type UserRole } from "@social-crm/api";
import { LoginPage } from "@/features/auth/login-page";
import { useI18n } from "@/i18n";
import { useUiText } from "@/ui-text/ui-text-provider";
import { UiText } from "@/ui-text/ui-text";
import { UiTextInlineEditor } from "@/ui-text/ui-text-inline-editor";
import { UiTextReviewDrafts } from "@/ui-text/ui-text-review-drafts";
import { useTemplate } from "@/templates/template-provider";
import { LiveInboxProvider, useLiveInbox } from "@/features/conversations/live-inbox";
import { NotificationBell } from "@/features/notifications/notification-bell";
import "./admin-shell.css";

const DashboardPage = lazy(() => import("@/features/dashboard/dashboard-page").then((m) => ({ default: m.DashboardPage })));
const LeadsPage = lazy(() => import("@/features/leads/leads-page").then((m) => ({ default: m.LeadsPage })));
const ConversationsPage = lazy(() => import("@/features/conversations/conversations-page").then((m) => ({ default: m.ConversationsPage })));
const LeadWorkbenchPage = lazy(() => import("@/features/leads/lead-workbench-page").then((m) => ({ default: m.LeadWorkbenchPage })));
const CandidateDossierPage = lazy(() => import("@/features/leads/candidate-dossier-page").then((m) => ({ default: m.CandidateDossierPage })));
const OrdersPage = lazy(() => import("@/features/orders/orders-page").then((m) => ({ default: m.OrdersPage })));
const OrderDetailPage = lazy(() => import("@/features/orders/order-detail-page").then((m) => ({ default: m.OrderDetailPage })));
const TrainingFinanceDetailPage = lazy(() => import("@/features/training-finance/training-finance-detail-page").then((m) => ({ default: m.TrainingFinanceDetailPage })));
const AdminPage = lazy(() => import("@/features/admin/admin-page").then((m) => ({ default: m.AdminPage })));
const UiTemplatesPage = lazy(() => import("@/features/admin/ui-templates-page").then((m) => ({ default: m.UiTemplatesPage })));
const UiTextOverridesPage = lazy(() => import("@/features/admin/ui-text-overrides-page").then((m) => ({ default: m.UiTextOverridesPage })));
const CarePage = lazy(() => import("@/features/care/care-page").then((m) => ({ default: m.CarePage })));
const CareDetailPage = lazy(() => import("@/features/care/care-detail-page").then((m) => ({ default: m.CareDetailPage })));
const RegionGroupsPage = lazy(() => import("@/features/admin/region-groups-page").then((m) => ({ default: m.RegionGroupsPage })));
const AuditPage = lazy(() => import("@/features/admin/audit-page").then((m) => ({ default: m.AuditPage })));
const ImportPage = lazy(() => import("@/features/imports/import-page").then((m) => ({ default: m.ImportPage })));
const ExcelImportPage = lazy(() => import("@/features/imports/excel-import-page").then((m) => ({ default: m.ExcelImportPage })));
const ExtractPage = lazy(() => import("@/features/imports/extract-page").then((m) => ({ default: m.ExtractPage })));

type IconName = "dashboard" | "leads" | "conversations" | "orders" | "care" | "import" | "extract" | "regions" | "audit" | "admin";

type NavGroupId = "daily" | "admin";

type NavItem = {
  to: string;
  group: NavGroupId;
  icon: IconName;
  label: { en: string; vi: string };
  hint: { en: string; vi: string };
  labelKey?: string;
  hintKey?: string;
};

const navItems: NavItem[] = [
  { to: "/dashboard", group: "daily", icon: "dashboard", label: { en: "Dashboard", vi: "Tổng quan" }, hint: { en: "Overview and triage", vi: "Tổng quan và sàng lọc" } },
  { to: "/leads", group: "daily", icon: "leads", label: { en: "Candidates", vi: "Hồ sơ ứng viên" }, hint: { en: "Inbox and workbench", vi: "Hộp tiếp nhận và xử lý hồ sơ" } },
  { to: "/conversations", group: "daily", icon: "conversations", label: { en: "Conversations", vi: "Hội thoại" }, hint: { en: "Zalo and Facebook messages", vi: "Tin nhắn Zalo và Facebook" } },
  { to: "/orders", group: "daily", icon: "orders", label: { en: "Orders", vi: "Đơn hàng" }, hint: { en: "Demand & order-first matching", vi: "Đơn hàng & ghép ứng viên" } },
  { to: "/care", group: "daily", icon: "care", label: { en: "Care after departure", vi: "Chăm sóc sau xuất cảnh" }, hint: { en: "Contact with people abroad", vi: "Liên hệ với người lao động đã xuất cảnh" } },
  { to: "/import", group: "admin", icon: "import", label: { en: "Import the basic file", vi: "Nhập file cơ bản" }, hint: { en: "Only for the file “DATA CƠ BẢN”", vi: "Chỉ dùng cho file “DATA CƠ BẢN”" } },
  { to: "/extract", group: "admin", icon: "extract", label: { en: "Extract notes", vi: "Trích xuất ghi chú" }, hint: { en: "Operator-gated AI extraction", vi: "AI trích xuất, nhân sự duyệt" } },
  { to: "/region-groups", group: "admin", icon: "regions", label: { en: "Region groups", vi: "Nhóm khu vực" }, hint: { en: "Province groups for order exclusions", vi: "Nhóm tỉnh để loại trừ theo đơn" } },
  { to: "/audit", group: "admin", icon: "audit", label: { en: "Audit & sessions", vi: "Nhật ký & phiên" }, hint: { en: "Read-only oversight", vi: "Giám sát chỉ đọc" } },
  { to: "/admin", group: "admin", icon: "admin", label: { en: "Admin", vi: "Quản trị" }, hint: { en: "System controls", vi: "Điều khiển hệ thống" } }
];

const navGroups: Array<{ id: NavGroupId; label: { en: string; vi: string } }> = [
  { id: "daily", label: { en: "Daily work", vi: "Công việc hằng ngày" } },
  { id: "admin", label: { en: "Data and system", vi: "Dữ liệu và hệ thống" } }
];

// The bottom bar on phones holds the four daily screens; "More" opens the full menu.
const mobileNavItems: Array<{ to: string; icon: IconName; label: { en: string; vi: string } }> = [
  { to: "/dashboard", icon: "dashboard", label: { en: "Dashboard", vi: "Tổng quan" } },
  { to: "/leads", icon: "leads", label: { en: "Leads", vi: "Ứng viên" } },
  { to: "/conversations", icon: "conversations", label: { en: "Chats", vi: "Hội thoại" } },
  { to: "/orders", icon: "orders", label: { en: "Orders", vi: "Đơn hàng" } }
];

const roleLabels: Record<UserRole, { en: string; vi: string }> = {
  admin: { en: "Administrator", vi: "Quản trị viên" },
  recruiter: { en: "Recruiter", vi: "Nhân viên tuyển dụng" },
  document_staff: { en: "Document staff", vi: "Nhân viên hồ sơ" },
  finance_staff: { en: "Finance staff", vi: "Nhân viên tài chính" },
  staff: { en: "Staff", vi: "Nhân viên" },
  user: { en: "User", vi: "Người dùng" }
};

const iconPaths: Record<IconName, ReactNode> = {
  dashboard: <><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></>,
  leads: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
  conversations: <><path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" /><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" /></>,
  orders: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13a20 20 0 0 0 20 0M12 12h.01" /></>,
  care: <><path d="M20.8 5.6a5.4 5.4 0 0 0-7.7 0L12 6.7l-1.1-1.1a5.4 5.4 0 0 0-7.7 7.7L12 22l8.8-8.7a5.4 5.4 0 0 0 0-7.7z" /></>,
  import: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M12 18v-6M9 15l3-3 3 3" /></>,
  extract: <><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" /><path d="M7 8h8M7 12h10M7 16h6" /></>,
  regions: <><path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" /></>,
  audit: <><path d="M3 12a9 9 0 1 0 9-9 9.8 9.8 0 0 0-6.7 2.7L3 8" /><path d="M3 3v5h5M12 7v5l4 2" /></>,
  admin: <><path d="M20 7h-9M14 17H5" /><circle cx="17" cy="17" r="3" /><circle cx="7" cy="7" r="3" /></>
};

function NavIcon(props: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {iconPaths[props.name]}
    </svg>
  );
}

const navTextKeys: Record<string, { label: string; hint: string }> = {
  "/dashboard": { label: "shell.nav.dashboard.label", hint: "shell.nav.dashboard.hint" },
  "/leads": { label: "shell.nav.leads.label", hint: "shell.nav.leads.hint" },
  "/conversations": { label: "shell.nav.conversations.label", hint: "shell.nav.conversations.hint" },
  "/orders": { label: "shell.nav.orders.label", hint: "shell.nav.orders.hint" },
  "/import": { label: "shell.nav.import.label", hint: "shell.nav.import.hint" },
  "/extract": { label: "shell.nav.extract.label", hint: "shell.nav.extract.hint" }
};

function isActivePath(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(`${to}/`);
}

/** Unread conversations, on the menu item that opens them. */
function UnreadCount(props: { to: string }) {
  const { copy } = useI18n();
  const { unread } = useLiveInbox();
  if (props.to !== "/conversations" || !unread) return null;
  return (
    <span className="admin-shell-navcount">
      {unread > 99 ? "99+" : unread}
      <span className="sr-only">{copy({ en: " unread", vi: " chưa đọc" })}</span>
    </span>
  );
}

function SidebarNavItem(props: { item: NavItem; active: boolean }) {
  const { copy } = useI18n();
  const { text } = useUiText();
  const keys = navTextKeys[props.item.to];
  return (
    <Link
      to={props.item.to}
      className={`admin-shell-navitem ${props.active ? "is-active" : ""}`}
      aria-current={props.active ? "page" : undefined}
      title={keys ? text(keys.hint) : copy(props.item.hint)}
    >
      <span className="admin-shell-navicon" aria-hidden="true">
        <NavIcon name={props.item.icon} />
      </span>
      <span className="admin-shell-navtitle">{keys ? <UiText id={keys.label} /> : copy(props.item.label)}</span>
      <UnreadCount to={props.item.to} />
    </Link>
  );
}

function MobileNav(props: { menu: ShellMenuControl; pathname: string }) {
  const { copy } = useI18n();
  const inMenu = !mobileNavItems.some((item) => isActivePath(props.pathname, item.to));
  return (
    <nav className="admin-shell-mobile-nav" aria-label={copy({ en: "Main navigation", vi: "Điều hướng chính" })}>
      {mobileNavItems.map((item) => {
        const active = isActivePath(props.pathname, item.to);
        return (
          <Link key={item.to} to={item.to} className={`admin-shell-mobile-item ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
            <NavIcon name={item.icon} />
            <span>{copy(item.label)}</span>
            <UnreadCount to={item.to} />
          </Link>
        );
      })}
      <button {...props.menu.buttonProps} className={`admin-shell-mobile-item ${inMenu ? "is-active" : ""}`}>
        <NavIcon name="admin" />
        <span>{copy({ en: "More", vi: "Khác" })}</span>
      </button>
    </nav>
  );
}

/** Finds candidates from any screen: opens the lead list filtered by the typed name or phone. */
function HeaderSearch() {
  const { copy } = useI18n();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = inputRef.current?.value.trim();
    if (!value) return;
    navigate(`/leads?${new URLSearchParams({ q: value })}`);
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.blur();
  };

  return (
    <form role="search" className="admin-shell-search" onSubmit={submit}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
      <input
        ref={inputRef}
        type="text"
        enterKeyHint="search"
        aria-label={copy({ en: "Find a candidate", vi: "Tìm ứng viên" })}
        placeholder={copy({ en: "Find by name or phone", vi: "Tìm tên hoặc số điện thoại" })}
      />
      <kbd aria-hidden="true">/</kbd>
    </form>
  );
}

function HeaderCrumbs(props: { pathname: string }) {
  const { copy } = useI18n();
  const section = navItems.find((item) => isActivePath(props.pathname, item.to));
  const sectionKeys = section ? navTextKeys[section.to] : undefined;
  const sectionLabel = section ? (sectionKeys ? <UiText id={sectionKeys.label} /> : copy(section.label)) : null;
  if (section && props.pathname === section.to) {
    return <div className="admin-shell-crumbs"><span aria-current="page">{sectionLabel}</span></div>;
  }
  return (
    <nav className="admin-shell-crumbs" aria-label={copy({ en: "Breadcrumb", vi: "Đường dẫn trang" })}>
      {section ? (
        <>
          <Link to={section.to}>{sectionLabel}</Link>
          <span aria-hidden="true" className="admin-shell-crumb-sep">›</span>
        </>
      ) : null}
      <span aria-current="page">{titleForPath(props.pathname, copy)}</span>
    </nav>
  );
}

function titleForPath(pathname: string, copy: (value: { en: string; vi: string }) => string) {
  if (pathname.match(/^\/leads\/[^/]+\/dossier$/)) return copy({ en: "Candidate dossier", vi: "Hồ sơ ứng viên" });
  if (pathname === "/leads/excel") return copy({ en: "Import Excel", vi: "Nhập Excel" });
  if (pathname.startsWith("/leads/")) return copy({ en: "Lead workbench", vi: "Bàn xử lý ứng viên" });
  if (pathname === "/ui-text-overrides") return copy({ en: "UI text overrides", vi: "Tùy chỉnh chữ hiển thị" });
  if (pathname === "/ui-templates") return copy({ en: "UI templates", vi: "Mẫu giao diện" });
  if (pathname.startsWith("/care/")) return copy({ en: "Care details", vi: "Chi tiết chăm sóc" });
  if (pathname.startsWith("/orders/")) return copy({ en: "Order details", vi: "Chi tiết đơn hàng" });
  if (pathname === "/applications/detail") return copy({ en: "Application file detail", vi: "Chi tiết hồ sơ ứng tuyển" });
  if (pathname.match(/^\/applications\/[^/]+\/edit$/)) return copy({ en: "Form editor", vi: "Chỉnh sửa hồ sơ ứng tuyển" });
  return copy({ en: "Workspace", vi: "Khu vực làm việc" });
}

function ProtectedLayout() {
  const location = useLocation();
  const { user } = useSessionStore();
  const health = useHealthQuery();
  const { lang, setLang, copy } = useI18n();
  const { previewOverrides, isPreviewing, clearPreview, isEditMode, setEditMode } = useUiText();
  const template = useTemplate();
  const isAdmin = Boolean(user?.roles?.includes("admin"));
  const [reviewOpen, setReviewOpen] = useState(false);

  useEffect(() => {
    if (isEditMode && isAdmin) {
      document.body.setAttribute("data-uitext-editing", "");
    } else {
      document.body.removeAttribute("data-uitext-editing");
    }
    return () => document.body.removeAttribute("data-uitext-editing");
  }, [isEditMode, isAdmin]);
  const visibleNavItems = navItems.filter((item) => {
    if (item.to === "/admin" || item.to === "/import" || item.to === "/extract") {
      return user?.roles?.includes("admin");
    }
    // Partial-admin capabilities: show only to holders (admin included via ADMIN_ALL).
    if (item.to === "/care") return hasPermission(user, "manage_care");
    if (item.to === "/region-groups") return hasPermission(user, "manage_region_groups");
    if (item.to === "/audit") return hasPermission(user, "view_audit");
    return true;
  });
  const profileInitials = (user?.username ?? "SM")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  const profileRole = user?.roles?.[0];
  const healthy = health.data?.status === "ok";
  const today = new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());

  return (
    <ShellFrame
      navKey={location.pathname}
      closeMenuLabel={copy({ en: "Close menu", vi: "Đóng menu" })}
      mobileNav={(menu) => <MobileNav menu={menu} pathname={location.pathname} />}
      sidebar={
        <div className="admin-shell-sidebar">
          <div className="admin-shell-brand" data-crm-shell="brand">
            <div className="admin-shell-brand-mark" aria-hidden="true">
              <img src={template.brand.logoUrl ?? "/sao-mai-logo.png"} alt="" />
            </div>
            <div className="admin-shell-brand-copy">
              <div className="admin-shell-brand-title">{template.brand.name ?? <>SAO <b>MAI</b></>}</div>
              <div className="admin-shell-brand-text">{template.brand.tagline ?? "HR GROUP · CRM"}</div>
            </div>
          </div>

          <nav className="admin-shell-nav" data-crm-shell="nav" aria-label={copy({ en: "All screens", vi: "Tất cả màn hình" })}>
            {navGroups.map((group) => {
              const items = visibleNavItems.filter((item) => item.group === group.id);
              if (!items.length) return null;
              return (
                <div key={group.id} className="admin-shell-navsection">
                  <div className="admin-shell-navlabel">{copy(group.label)}</div>
                  {items.map((item) => (
                    <SidebarNavItem key={item.to} item={item} active={isActivePath(location.pathname, item.to)} />
                  ))}
                </div>
              );
            })}
          </nav>

          <div className="admin-shell-footer">
            <div className="admin-shell-profile">
              <span className="admin-shell-profile-avatar" aria-hidden="true">
                {profileInitials}
              </span>
              <div className="admin-shell-profile-copy">
                <div className="admin-shell-profile-name">{user?.username ?? copy({ en: "Signed-in user", vi: "Người dùng" })}</div>
                {profileRole ? <div className="admin-shell-profile-role">{roleLabels[profileRole] ? copy(roleLabels[profileRole]) : profileRole}</div> : null}
              </div>
            </div>
            <button type="button" className="admin-shell-signout" onClick={() => apiClient.logout()}>
              {copy({ en: "Sign out", vi: "Đăng xuất" })}
            </button>
          </div>
        </div>
      }
      header={
        <div className="admin-shell-header">
          <div className="admin-shell-header-top">
            <HeaderCrumbs pathname={location.pathname} />
            <div className="admin-shell-header-meta">
              <HeaderSearch />
              <NotificationBell />
              <span className="admin-shell-date">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
                {today}
              </span>
              {isAdmin ? (
                <button
                  type="button"
                  className={`admin-shell-edit ${isEditMode ? "is-active" : ""}`}
                  onClick={() => setEditMode(!isEditMode)}
                  aria-pressed={isEditMode}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
                  <span>{isEditMode ? copy({ en: "Editing text", vi: "Đang sửa chữ" }) : copy({ en: "Edit text", vi: "Sửa chữ" })}</span>
                </button>
              ) : null}
              <div className="admin-shell-lang-toggle" role="group" aria-label={copy({ en: "Language", vi: "Ngôn ngữ" })}>
                <button type="button" aria-pressed={lang === "en"} className={`admin-shell-lang-button ${lang === "en" ? "is-active" : ""}`} onClick={() => setLang("en")}>
                  EN
                </button>
                <button type="button" aria-pressed={lang === "vi"} className={`admin-shell-lang-button ${lang === "vi" ? "is-active" : ""}`} onClick={() => setLang("vi")}>
                  VN
                </button>
              </div>
              <span className={`admin-shell-health ${healthy ? "is-ok" : ""}`} role="status">
                {healthy ? copy({ en: "Backend online", vi: "API hoạt động" }) : copy({ en: "Backend status unknown", vi: "Chưa rõ trạng thái API" })}
              </span>
            </div>
          </div>
            {isPreviewing ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900">
                <span>
                  {copy({ en: "UI text preview is active.", vi: "Đang xem thử nội dung giao diện." })}{" "}
                  <strong>{Object.keys(previewOverrides).length}</strong>{" "}
                  {copy({ en: "draft override(s) are visible only in this browser session.", vi: "bản nháp chỉ hiển thị trong phiên trình duyệt này." })}
                </span>
                <span className="flex items-center gap-3">
                  <button type="button" className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100" onClick={() => setReviewOpen(true)}>
                    {copy({ en: "Review drafts", vi: "Xem lại bản nháp" })}
                  </button>
                  <button type="button" className="font-semibold text-amber-900 underline decoration-amber-400 underline-offset-4" onClick={clearPreview}>
                    {copy({ en: "Exit preview", vi: "Thoát xem thử" })}
                  </button>
                </span>
              </div>
            ) : null}
            {isAdmin && template.isPreviewing ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900">
                <span>
                  {copy({ en: "Template preview:", vi: "Đang xem thử mẫu:" })} <strong>{template.preview?.name}</strong>{" "}
                  {copy({ en: "is visible only in this browser session.", vi: "chỉ hiển thị trong phiên trình duyệt này." })}
                </span>
                <span className="flex items-center gap-3">
                  <Link to="/ui-templates" className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100">
                    {copy({ en: "Open editor", vi: "Mở trình chỉnh sửa" })}
                  </Link>
                  <button type="button" className="font-semibold text-amber-900 underline decoration-amber-400 underline-offset-4" onClick={template.clearPreview}>
                    {copy({ en: "Exit preview", vi: "Thoát xem thử" })}
                  </button>
                </span>
              </div>
            ) : null}
            {template.safeMode ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky-200 bg-sky-50 px-4 py-2 text-[13px] text-sky-900">
                <span>{copy({ en: "Safe mode: template custom CSS and JS are switched off in this browser session.", vi: "Chế độ an toàn: CSS và JS tùy chỉnh của mẫu đang tắt trong phiên trình duyệt này." })}</span>
                <button type="button" className="font-semibold text-sky-900 underline decoration-sky-400 underline-offset-4" onClick={() => template.setSafeMode(false)}>
                  {copy({ en: "Turn off safe mode", vi: "Tắt chế độ an toàn" })}
                </button>
              </div>
            ) : null}
            {isAdmin && !template.safeMode && template.scriptErrors.length > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rose-200 bg-rose-50 px-4 py-2 text-[13px] text-rose-800">
                <span>
                  {copy({ en: "The active template's JavaScript reported", vi: "JavaScript của mẫu đang dùng báo" })} <strong>{template.scriptErrors.length}</strong>{" "}
                  {copy({ en: "error(s). Users can keep working; details are in the editor and the browser console.", vi: "lỗi. Người dùng vẫn làm việc bình thường; chi tiết có trong trình chỉnh sửa và console trình duyệt." })}
                </span>
                <Link to="/ui-templates" className="font-semibold text-rose-800 underline decoration-rose-300 underline-offset-4">
                  {copy({ en: "Open editor", vi: "Mở trình chỉnh sửa" })}
                </Link>
              </div>
            ) : null}
        </div>
      }
    >
      <Outlet />
      {isAdmin ? <UiTextInlineEditor /> : null}
      {isAdmin ? <UiTextReviewDrafts open={reviewOpen} onClose={() => setReviewOpen(false)} /> : null}
    </ShellFrame>
  );
}

// A signed-in user never sits on the login page (including a tab that adopts
// another tab's sign-in), so nothing session-scoped runs where passwords are typed.
function LoginRoute() {
  const accessToken = useSessionStore((state) => state.accessToken);
  return accessToken ? <Navigate to="/dashboard" replace /> : <LoginPage />;
}

function RequireAuth() {
  const accessToken = useSessionStore((state) => state.accessToken);
  const userId = useSessionStore((state) => state.user?.userId);
  // Another tab's sign-in can replace the person here; their screens start afresh.
  return accessToken ? (
    <LiveInboxProvider key={userId}>
      <ProtectedLayout />
    </LiveInboxProvider>
  ) : (
    <Navigate to="/login" replace />
  );
}

function RequireAdmin(props: { children: ReactNode }) {
  const user = useSessionStore((state) => state.user);
  return user?.roles?.includes("admin") ? <>{props.children}</> : <Navigate to="/dashboard" replace />;
}

function RequirePermission(props: { permission: Permission; children: ReactNode }) {
  const user = useSessionStore((state) => state.user);
  return hasPermission(user, props.permission) ? <>{props.children}</> : <Navigate to="/dashboard" replace />;
}

function RedirectToLeadWorkbench() {
  const { leadId } = useParams();
  // "new" was the Journey create-from-form mode; the leads page hosts it now.
  return <Navigate to={leadId && leadId !== "new" ? `/leads/${leadId}` : "/leads"} replace />;
}

function RouteFallback() {
  const { copy } = useI18n();
  return (
    <div role="status" className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center text-sm font-medium text-slate-600">
      {copy({ en: "Loading this screen…", vi: "Đang mở màn hình…" })}
    </div>
  );
}

function LazyRoute(props: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{props.children}</Suspense>;
}

export function AppRouter() {
  // Cross-tab logout sync, idle timeout, visibility-aware session check.
  // An idle sign-out also revokes the refresh session, so F5 cannot restore it.
  useEffect(() => startSessionLifecycle({ onIdleTimeout: () => apiClient.revokeServerSession() }), []);

  // On first load there is no in-memory access token. Try the httpOnly refresh
  // cookie once; show a tiny loading state until we know if a session exists.
  const [bootstrapping, setBootstrapping] = useState(true);
  useEffect(() => {
    let cancelled = false;
    apiClient.bootstrapSession().finally(() => {
      if (!cancelled) setBootstrapping(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (bootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Restoring session…
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<RequirePermission permission="view_leads"><LazyRoute><DashboardPage /></LazyRoute></RequirePermission>} />
        <Route path="/leads" element={<RequirePermission permission="view_leads"><LazyRoute><LeadsPage /></LazyRoute></RequirePermission>} />
        <Route path="/leads/excel" element={<RequirePermission permission="edit_leads"><LazyRoute><ExcelImportPage /></LazyRoute></RequirePermission>} />
        <Route path="/leads/:leadId/dossier" element={<RequirePermission permission="view_leads"><LazyRoute><CandidateDossierPage /></LazyRoute></RequirePermission>} />
        <Route path="/leads/:leadId" element={<RequirePermission permission="view_leads"><LazyRoute><LeadWorkbenchPage /></LazyRoute></RequirePermission>} />
        <Route path="/conversations" element={<RequirePermission permission="view_leads"><LazyRoute><ConversationsPage /></LazyRoute></RequirePermission>} />
        {/* The Journey surface is merged into the lead workbench: form intake
            is a modal on Hồ sơ & Form, matching lives in Ứng tuyển, finance in
            Tiến độ & Tài chính, departure in Xuất cảnh. Legacy URLs redirect. */}
        <Route path="/pipeline" element={<Navigate to="/leads" replace />} />
        <Route path="/journey" element={<Navigate to="/leads" replace />} />
        <Route path="/journey/new" element={<Navigate to="/leads" replace />} />
        <Route path="/journey/:leadId" element={<RedirectToLeadWorkbench />} />
        {/* Standalone matching console retired — order-first matching lives on
            the Orders page, candidate-first inside the Journey workbench. */}
        <Route path="/matching" element={<Navigate to="/orders" replace />} />
        <Route path="/orders" element={<RequirePermission permission="view_leads"><LazyRoute><OrdersPage /></LazyRoute></RequirePermission>} />
        <Route path="/orders/:orderId" element={<RequirePermission permission="view_leads"><LazyRoute><OrderDetailPage /></LazyRoute></RequirePermission>} />
        <Route path="/care" element={<RequirePermission permission="manage_care"><LazyRoute><CarePage /></LazyRoute></RequirePermission>} />
        <Route path="/care/:leadId" element={<RequirePermission permission="manage_care"><LazyRoute><CareDetailPage /></LazyRoute></RequirePermission>} />
        {/* Applications list, standalone form-intake, and the form-editor are
            all subsumed by the lead workbench (form intake is a modal on the
            Hồ sơ & Form section). Redirect legacy URLs. */}
        <Route path="/applications" element={<Navigate to="/leads" replace />} />
        <Route path="/applications/upload" element={<Navigate to="/leads" replace />} />
        <Route path="/applications/detail" element={<Navigate to="/leads" replace />} />
        <Route path="/applications/:leadId/edit" element={<RedirectToLeadWorkbench />} />
        <Route path="/documents" element={<Navigate to="/leads" replace />} />
        {/* Training-finance ledger is subsumed by the lead workbench Tiến độ &
            Tài chính section; the per-record detail stays reachable. */}
        <Route path="/training-finance" element={<Navigate to="/leads" replace />} />
        <Route path="/training-finance/:recordId" element={<RequirePermission permission="view_finance"><LazyRoute><TrainingFinanceDetailPage /></LazyRoute></RequirePermission>} />
        <Route path="/import" element={<RequireAdmin><LazyRoute><ImportPage /></LazyRoute></RequireAdmin>} />
        <Route path="/extract" element={<RequireAdmin><LazyRoute><ExtractPage /></LazyRoute></RequireAdmin>} />
        <Route path="/admin" element={<RequireAdmin><LazyRoute><AdminPage /></LazyRoute></RequireAdmin>} />
        <Route path="/ui-text-overrides" element={<RequireAdmin><LazyRoute><UiTextOverridesPage /></LazyRoute></RequireAdmin>} />
        <Route path="/ui-templates" element={<RequireAdmin><LazyRoute><UiTemplatesPage /></LazyRoute></RequireAdmin>} />
        <Route path="/region-groups" element={<RequirePermission permission="manage_region_groups"><LazyRoute><RegionGroupsPage /></LazyRoute></RequirePermission>} />
        <Route path="/audit" element={<RequirePermission permission="view_audit"><LazyRoute><AuditPage /></LazyRoute></RequirePermission>} />
      </Route>
    </Routes>
  );
}
