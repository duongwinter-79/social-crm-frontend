import { useEffect, useId, useRef, useState } from "react";
import type {
  CompositionEvent,
  InputHTMLAttributes,
  PropsWithChildren,
  ReactNode,
  RefObject,
  SelectHTMLAttributes
} from "react";
import { useImeSafeInput } from "./use-ime-safe-input";

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function Button(
  props: PropsWithChildren<{
    onClick?: () => void;
    type?: "button" | "submit";
    disabled?: boolean;
    variant?: "primary" | "secondary" | "ghost" | "danger";
    size?: "sm" | "md";
    className?: string;
  }>
) {
  const { children, variant = "primary", size = "md", className, ...rest } = props;
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-xl text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 disabled:shadow-none max-md:min-h-[44px]";
  const variants = {
    primary: "border border-indigo-600 bg-indigo-600 text-white shadow-control hover:border-indigo-700 hover:bg-indigo-700",
    secondary: "border border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-indigo-50",
    ghost: "border border-transparent bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900",
    danger: "border border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100"
  };
  const sizes = {
    sm: "min-h-[34px] px-3 py-1 text-[13px]",
    md: "min-h-[38px] px-3.5 py-1.5 text-sm"
  };

  return (
    <button data-crm-component="button" data-crm-variant={variant} className={cx(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </button>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }) {
  const { label, hint, className, value, onChange, onCompositionStart, onCompositionEnd, ...rest } = props;
  // Controlled text inputs are made IME-safe so Vietnamese (and other composing
  // IMEs) compose correctly even when the value comes from lagging state. Leave
  // uncontrolled inputs (no `value`) untouched.
  const ime = useImeSafeInput(typeof value === "string" ? value : undefined, onChange);
  const controlled = typeof value === "string";
  return (
    // `min-w-0` + `w-full min-w-0` let the field shrink with its column. Without
    // them an <input> keeps its intrinsic ~20-character width as a hard
    // minimum, so a row of fields in a narrow grid track overflows sideways.
    <label data-crm-component="input" className="flex min-w-0 flex-col gap-1.5 text-sm text-slate-600">
      {label ? <span className="text-[13px] font-semibold text-slate-600">{label}</span> : null}
      <input
        className={cx(
          "w-full min-w-0 min-h-[36px] rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 max-md:min-h-[44px] max-md:text-base",
          className
        )}
        {...rest}
        {...(controlled
          ? {
              value: ime.value,
              onChange: ime.onChange,
              onCompositionStart: (event: CompositionEvent<HTMLInputElement>) => {
                ime.onCompositionStart();
                onCompositionStart?.(event);
              },
              onCompositionEnd: (event: CompositionEvent<HTMLInputElement>) => {
                ime.onCompositionEnd(event);
                onCompositionEnd?.(event);
              }
            }
          : { value, onChange, onCompositionStart, onCompositionEnd })}
      />
      {hint ? <span className="text-xs leading-5 text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const { label, className, children, ...rest } = props;
  return (
    <label data-crm-component="select" className="flex min-w-0 flex-col gap-1.5 text-sm text-slate-600">
      {label ? <span className="text-[13px] font-semibold text-slate-600">{label}</span> : null}
      <select
        className={cx(
          "w-full min-w-0 min-h-[36px] rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-sm text-slate-900 outline-none transition hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 max-md:min-h-[44px] max-md:text-base",
          className
        )}
        {...rest}
      >
        {children}
      </select>
    </label>
  );
}

export function FieldGroup(props: PropsWithChildren<{ className?: string; columns?: 1 | 2 | 3 | 4 }>) {
  const gridClass =
    props.columns === 4
      ? "md:grid-cols-2 xl:grid-cols-4"
      : props.columns === 3
        ? "md:grid-cols-2 xl:grid-cols-3"
        : props.columns === 2
          ? "md:grid-cols-2"
          : "";

  return <div className={cx("grid gap-4", gridClass, props.className)}>{props.children}</div>;
}

export function Field(props: PropsWithChildren<{ label: string; hint?: string; className?: string }>) {
  return (
    <div data-crm-component="field" className={cx("flex flex-col gap-1.5", props.className)}>
      <div className="text-[13px] font-semibold text-slate-600">{props.label}</div>
      {props.children}
      {props.hint ? <div className="text-xs leading-5 text-slate-500">{props.hint}</div> : null}
    </div>
  );
}

export function Panel(props: PropsWithChildren<{ title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string }>) {
  const { title, subtitle, action, className, children } = props;
  return (
    <section data-crm-component="panel" className={cx("rounded-2xl border border-slate-200 bg-white p-4 shadow-card", className)}>
      {title || action ? (
        <header className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title ? <h2 className="text-[17px] font-bold leading-snug text-slate-900">{title}</h2> : null}
            {subtitle ? <p className="mt-0.5 text-[13px] leading-5 text-slate-500">{subtitle}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** Page head: the title with its actions right beside it, and an optional line of context. */
export function SectionHeader(props: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div data-crm-component="section-header">
      {props.eyebrow ? <div className="mb-0.5 text-[13px] font-semibold text-indigo-600">{props.eyebrow}</div> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-[22px] font-bold leading-tight text-slate-900 md:text-2xl">{props.title}</h1>
        {props.action}
      </div>
      {props.description ? <p className="mt-1 max-w-3xl text-[13px] leading-5 text-slate-500">{props.description}</p> : null}
    </div>
  );
}

export function StatCard(props: { label: string; value: string | number; hint?: string }) {
  return (
    <div data-crm-component="stat-card" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
      <div className="text-[13px] font-semibold text-slate-500">{props.label}</div>
      <div className="mt-2 text-[26px] font-bold leading-tight text-slate-900">{props.value}</div>
      {props.hint ? <div className="mt-1 text-[13px] text-slate-500">{props.hint}</div> : null}
    </div>
  );
}

export function MetricCard(props: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  className?: string;
}) {
  const accentClass =
    props.tone === "accent"
      ? "border-indigo-100 bg-indigo-50 text-indigo-700"
      : props.tone === "success"
        ? "border-emerald-100 bg-emerald-50 text-emerald-700"
        : props.tone === "warning"
          ? "border-amber-100 bg-amber-50 text-amber-700"
          : props.tone === "danger"
            ? "border-rose-100 bg-rose-50 text-rose-700"
            : "border-slate-200 bg-white text-slate-900";

  return (
    <div data-crm-component="metric-card" data-crm-tone={props.tone ?? "neutral"} className={cx("rounded-2xl border px-4 py-3", accentClass, props.className)}>
      <div className="text-[13px] font-semibold">{props.label}</div>
      <div className="mt-1 text-[26px] font-bold leading-tight">{props.value}</div>
      {props.hint ? <div className="mt-1 text-xs text-slate-600">{props.hint}</div> : null}
    </div>
  );
}

export function InfoCard(props: { label: string; value: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div data-crm-component="info-card" className={cx("rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5", props.className)}>
      <div className="text-[13px] font-medium text-slate-500">{props.label}</div>
      <div className="mt-1 text-[15px] font-semibold text-slate-900">{props.value}</div>
      {props.hint ? <div className="mt-1 text-xs leading-5 text-slate-500">{props.hint}</div> : null}
    </div>
  );
}

export function Badge(props: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "danger" | "accent" }) {
  const tone = props.tone ?? "neutral";
  const tones = {
    neutral: "bg-slate-100 text-slate-700 before:bg-slate-500",
    success: "bg-emerald-50 text-emerald-700 before:bg-emerald-500",
    warning: "bg-amber-100 text-amber-700 before:bg-amber-500",
    danger: "bg-rose-50 text-rose-700 before:bg-rose-500",
    accent: "bg-indigo-100 text-indigo-700 before:bg-indigo-500"
  };
  // The leading dot repeats the tone as a shape, so status never rests on text colour alone.
  return (
    <span
      data-crm-component="badge"
      data-crm-tone={tone}
      className={cx("inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-0.5 text-[13px] font-semibold leading-5 before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:content-['']", tones[tone])}
    >
      <span className="min-w-0">{props.children}</span>
    </span>
  );
}

export function EmptyState(props: { title: ReactNode; description: ReactNode }) {
  return (
    <div data-crm-component="empty-state" className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
      <h3 className="text-base font-bold text-slate-900">{props.title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">{props.description}</p>
    </div>
  );
}

export function InfoStrip(props: PropsWithChildren<{ className?: string }>) {
  return (
    <div data-crm-component="info-strip" className={cx("rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600", props.className)}>
      {props.children}
    </div>
  );
}

export function Toolbar(props: PropsWithChildren<{ className?: string; compact?: boolean }>) {
  return (
    <div
      data-crm-component="toolbar"
      className={cx(
        "rounded-2xl border border-slate-200 bg-white shadow-card",
        props.compact ? "px-3.5 py-3" : "px-4 py-3.5",
        props.className
      )}
    >
      {props.children}
    </div>
  );
}

export function ToolbarActions(props: PropsWithChildren<{ className?: string }>) {
  return <div className={cx("flex flex-wrap items-end gap-2", props.className)}>{props.children}</div>;
}

export function DataTable(props: PropsWithChildren<{ className?: string }>) {
  return (
    <div data-crm-component="data-table" className={cx("overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card", props.className)}>
      <div className="overflow-x-auto">{props.children}</div>
    </div>
  );
}

export function PaginationFooter(props: {
  page: number;
  pageSize: number;
  total: number;
  isFetching?: boolean;
  itemLabel?: string;
  pageLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
  onPrevious: () => void;
  onNext: () => void;
  className?: string;
}) {
  const start = props.total === 0 ? 0 : props.page * props.pageSize + 1;
  const end = Math.min((props.page + 1) * props.pageSize, props.total);
  const hasPrevious = props.page > 0;
  const hasNext = (props.page + 1) * props.pageSize < props.total;
  const itemLabel = props.itemLabel ?? "items";
  const pageLabel = props.pageLabel ?? "Page";

  return (
    <div data-crm-component="pagination" className={cx("flex flex-col gap-3 border-t border-slate-200 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between", props.className)}>
      <div className="text-[13px] text-slate-500">
        {pageLabel} {props.page + 1} · {start}-{end} / {props.total} {itemLabel}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={props.onPrevious} disabled={!hasPrevious || props.isFetching}>
          {props.previousLabel ?? "Previous"}
        </Button>
        <Button variant="secondary" size="sm" onClick={props.onNext} disabled={!hasNext || props.isFetching}>
          {props.nextLabel ?? "Next"}
        </Button>
      </div>
    </div>
  );
}

export function DescriptionList(props: { items: Array<{ label: string; value: ReactNode }>; columns?: 2 | 3 | 4; className?: string }) {
  const columns = props.columns ?? 2;
  const gridClass =
    columns === 4
      ? "md:grid-cols-2 xl:grid-cols-4"
      : columns === 3
        ? "md:grid-cols-2 xl:grid-cols-3"
        : "md:grid-cols-2";

  return (
    <div data-crm-component="description-list" className={cx("grid gap-x-6 gap-y-3", gridClass, props.className)}>
      {props.items.map((item) => (
        <div key={item.label} className="min-w-0 pb-1">
          <div className="text-[13px] text-slate-500">{item.label}</div>
          <div className="mt-0.5 break-words text-[15px] font-medium text-slate-900">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

/** Spread `buttonProps` on the button that opens the drawer; focus returns to it on close. */
export type ShellMenuControl = {
  open: boolean;
  buttonProps: {
    ref: RefObject<HTMLButtonElement | null>;
    type: "button";
    onClick: () => void;
    "aria-expanded": boolean;
    "aria-controls": string;
  };
};

export function ShellFrame(
  props: PropsWithChildren<{
    sidebar: ReactNode;
    header: ReactNode;
    /** Small-screen bottom navigation. `menu` opens the full sidebar as a drawer. */
    mobileNav?: (menu: ShellMenuControl) => ReactNode;
    /** Changes on navigation (e.g. the route path): closes the small-screen menu. */
    navKey?: string;
    closeMenuLabel?: string;
  }>
) {
  // Below lg the sidebar is a drawer opened from the bottom navigation. Stacked
  // above the page it would fill a phone's first screen before any content.
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // Navigating from the drawer lands on the new page with the drawer shut.
  useEffect(() => setMenuOpen(false), [props.navKey]);

  useEffect(() => {
    if (!menuOpen) {
      // Hand focus back to the button that opened it, but not on first render.
      if (wasOpen.current) menuButtonRef.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    closeButtonRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    // Growing past lg turns the drawer into the fixed sidebar; drop the open state.
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onDesktop = () => desktop.matches && setMenuOpen(false);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onDesktop);
    };
  }, [menuOpen]);

  return (
    <div data-crm-shell="frame" className="min-h-screen bg-slate-50 text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[222px_minmax(0,1fr)]">
        {menuOpen ? (
          <div aria-hidden="true" className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden" onClick={() => setMenuOpen(false)} />
        ) : null}
        {/*
          lg+: pinned to the viewport (sticky top:0 + height:100vh) and scrolls
          internally so a tall nav stays reachable on short viewports.
          Below lg: an off-canvas drawer, hidden (and out of the tab order)
          until the menu button opens it. The visible scrollbar is suppressed
          via `.admin-shell-sidebar-scroll` (see admin-shell.css).
        */}
        <aside
          id={drawerId}
          data-crm-shell="sidebar"
          className={cx(
            "admin-shell-sidebar-scroll fixed inset-y-0 left-0 z-50 w-[min(86vw,300px)] overflow-y-auto bg-slate-950 text-slate-200 transition-transform duration-200",
            "lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-auto lg:translate-x-0 lg:self-start",
            menuOpen ? "translate-x-0" : "-translate-x-full max-lg:invisible"
          )}
        >
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label={props.closeMenuLabel ?? "Close menu"}
            className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400 lg:hidden"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          {props.sidebar}
        </aside>
        <div className={cx("min-w-0", props.mobileNav ? "max-lg:pb-[calc(58px+env(safe-area-inset-bottom))]" : null)}>
          <div data-crm-shell="header" className="sticky top-0 z-30 border-b border-slate-200 bg-white">{props.header}</div>
          <main data-crm-shell="content" className="px-3 py-3.5 md:px-[21px] md:py-4">{props.children}</main>
        </div>
      </div>
      {props.mobileNav ? (
        <div data-crm-shell="mobile-bar" className="fixed inset-x-0 bottom-0 z-30 bg-slate-950 pb-[env(safe-area-inset-bottom)] text-slate-200 lg:hidden">
          {props.mobileNav({
            open: menuOpen,
            buttonProps: {
              ref: menuButtonRef,
              type: "button",
              onClick: () => setMenuOpen(true),
              "aria-expanded": menuOpen,
              "aria-controls": drawerId
            }
          })}
        </div>
      ) : null}
    </div>
  );
}
