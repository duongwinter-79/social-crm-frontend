import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button, EmptyState } from "@social-crm/ui";
import { useI18n } from "@/i18n";

/** One page that fails must not blank the whole app. Also reached when a new version replaced the files of an open tab. */
export class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("This page could not be shown.", error, info.componentStack);
  }

  render() {
    return this.state.failed ? <PageError /> : this.props.children;
  }
}

function PageError() {
  const { copy } = useI18n();
  return (
    <div role="alert" className="space-y-3 text-center">
      <EmptyState
        title={copy({ en: "This page could not be shown", vi: "Không hiển thị được trang này" })}
        description={copy({
          en: "The CRM may have been updated while this tab was open. Reload the page. If it happens again, tell the administrator.",
          vi: "Có thể CRM vừa được cập nhật trong lúc bạn đang mở thẻ này. Bạn hãy tải lại trang. Nếu lỗi vẫn còn, hãy báo cho quản trị viên."
        })}
      />
      <Button onClick={() => window.location.reload()}>{copy({ en: "Reload the page", vi: "Tải lại trang" })}</Button>
    </div>
  );
}
