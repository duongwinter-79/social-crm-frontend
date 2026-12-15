import type { NotificationState } from "./notifications";

const TEXT: Record<Exclude<NotificationState, "unsupported">, { label: string; title: string }> = {
  ask: { label: "Turn on notifications", title: "Show a notification when a customer writes while you are in another window" },
  on: { label: "Notifications on", title: "You get a notification when a customer writes while you are in another window. Click to turn off" },
  off: { label: "Notifications off", title: "Click to turn notifications on" },
  blocked: {
    label: "Notifications blocked",
    title: "Your browser blocks notifications from Connect. Click the icon beside the web address and allow them"
  }
};

export function NotificationButton(props: { state: NotificationState; onToggle: () => void }) {
  if (props.state === "unsupported") return null;
  const { label, title } = TEXT[props.state];
  return (
    <button
      type="button"
      className={`connect-bell is-${props.state}`}
      title={title}
      aria-disabled={props.state === "blocked" || undefined}
      onClick={props.state === "blocked" ? undefined : props.onToggle}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 2a5.25 5.25 0 0 0-5.25 5.25v2.6l-1.3 2.6A1 1 0 0 0 4.34 14h11.32a1 1 0 0 0 .9-1.45l-1.31-2.6v-2.7A5.25 5.25 0 0 0 10 2ZM8 15.25a2 2 0 0 0 4 0H8Z" />
        {props.state === "off" || props.state === "blocked" ? <path className="connect-bell-slash" d="M3 3l14 14" /> : null}
      </svg>
      <span>{label}</span>
    </button>
  );
}
