import { useState } from "react";
import { Badge, Button } from "@social-crm/ui";
import { apiClient, useDocumentVersionsQuery } from "@social-crm/api";
import { useI18n } from "@/i18n";
import { useWhen } from "./lead-archive";

/** Every confirmed version of the form file. Older ones can be opened, not changed. */
export function FormVersions({ documentId }: { documentId: string }) {
  const { copy } = useI18n();
  const when = useWhen();
  const query = useDocumentVersionsQuery(documentId);
  const [problem, setProblem] = useState<"blocked" | "failed" | null>(null);

  const open = async (versionId: string) => {
    // Opened before the request, or the browser blocks it as a pop-up.
    const tab = window.open("", "_blank");
    setProblem(tab ? null : "blocked");
    if (!tab) return;
    try {
      const { url, isObjectUrl } = await apiClient.getDocumentVersionUrl(documentId, versionId);
      tab.location.href = url;
      if (isObjectUrl) window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch {
      tab.close();
      setProblem("failed");
    }
  };

  if (!query.data?.length) return null;
  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">{copy({ en: "Confirmed versions of the form", vi: "Các bản Form đã xác nhận" })}</h3>
      <ul className="mt-1 divide-y divide-slate-100">
        {query.data.map((version) => (
          <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900">{copy({ en: `Version ${version.versionNumber}`, vi: `Bản ${version.versionNumber}` })}</span>
              {version.current ? <Badge tone="success">{copy({ en: "In use", vi: "Đang dùng" })}</Badge> : null}
              <span className="text-slate-500">{[version.uploadedBy, when(version.createdAt)].filter(Boolean).join(" · ")}</span>
            </span>
            <Button variant="secondary" size="sm" onClick={() => void open(version.id)}>{copy({ en: "Open", vi: "Xem" })}</Button>
          </li>
        ))}
      </ul>
      {problem ? (
        <p role="alert" className="text-sm text-rose-700">
          {problem === "blocked"
            ? copy({ en: "The browser blocked the new tab. Allow pop-ups for this site, then try again.", vi: "Trình duyệt đã chặn thẻ mới. Bạn hãy cho phép trang này mở cửa sổ bật lên rồi thử lại." })
            : copy({ en: "The file could not be opened.", vi: "Không mở được file." })}
        </p>
      ) : null}
    </div>
  );
}
