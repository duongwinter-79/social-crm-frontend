import { useI18n } from "@/i18n";
import type { Text } from "./format";
import type { NotificationState } from "./notifications";

const TEXT: Record<Exclude<NotificationState, "unsupported">, { label: Text; title: Text }> = {
  ask: {
    label: { en: "Turn on notifications", vi: "Bật thông báo" },
    title: {
      en: "Show a notification when a customer writes while you are in another window",
      vi: "Hiện thông báo khi khách nhắn tin mà bạn đang ở cửa sổ khác"
    }
  },
  on: {
    label: { en: "Notifications on", vi: "Đang bật thông báo" },
    title: {
      en: "You get a notification when a customer writes while you are in another window. Click to turn off",
      vi: "Bạn sẽ nhận thông báo khi khách nhắn tin mà bạn đang ở cửa sổ khác. Bấm để tắt"
    }
  },
  off: {
    label: { en: "Notifications off", vi: "Đang tắt thông báo" },
    title: { en: "Click to turn notifications on", vi: "Bấm để bật thông báo" }
  },
  blocked: {
    label: { en: "Notifications blocked", vi: "Thông báo đang bị chặn" },
    title: {
      en: "Your browser blocks notifications from this page. Click the icon beside the web address and allow them",
      vi: "Trình duyệt đang chặn thông báo từ trang này. Hãy bấm biểu tượng cạnh địa chỉ trang web rồi cho phép thông báo"
    }
  }
};

export function NotificationButton(props: { state: NotificationState; onToggle: () => void }) {
  const { copy } = useI18n();
  if (props.state === "unsupported") return null;
  const { label, title } = TEXT[props.state];
  return (
    <button
      type="button"
      className={`connect-bell is-${props.state}`}
      title={copy(title)}
      aria-disabled={props.state === "blocked" || undefined}
      onClick={props.state === "blocked" ? undefined : props.onToggle}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M10 2a5.25 5.25 0 0 0-5.25 5.25v2.6l-1.3 2.6A1 1 0 0 0 4.34 14h11.32a1 1 0 0 0 .9-1.45l-1.31-2.6v-2.7A5.25 5.25 0 0 0 10 2ZM8 15.25a2 2 0 0 0 4 0H8Z" />
        {props.state === "off" || props.state === "blocked" ? <path className="connect-bell-slash" d="M3 3l14 14" /> : null}
      </svg>
      <span>{copy(label)}</span>
    </button>
  );
}
