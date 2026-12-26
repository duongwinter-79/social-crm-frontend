export function RefreshButton(props: {
  label: string;
  refreshingLabel: string;
  isRefreshing?: boolean;
  onRefresh: () => void;
}) {
  const title = props.isRefreshing ? props.refreshingLabel : props.label;

  return (
    <button
      type="button"
      onClick={props.onRefresh}
      disabled={props.isRefreshing}
      title={title}
      aria-label={title}
      className="group inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 max-md:h-11 max-md:w-11 disabled:cursor-wait disabled:opacity-70"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={`h-4 w-4 ${props.isRefreshing ? "animate-spin" : "transition-transform group-hover:rotate-45"}`}
      >
        <path
          d="M20 12a8 8 0 1 1-2.34-5.66"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
        <path
          d="M20 4v5h-5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    </button>
  );
}
