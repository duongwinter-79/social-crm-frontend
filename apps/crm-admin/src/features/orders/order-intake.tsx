import { useState } from "react";
import { Badge, Button } from "@social-crm/ui";
import { useCancelOrderIntakePendingMutation, useStageOrderIntakeDocumentMutation, useVerifyOrderIntakePendingMutation, type OrderDocExtractedFields } from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { useI18n } from "@/i18n";

/** Reads an order document into the form below. Nothing is created until the form is saved. */
export function OrderIntake(props: { onExtracted: (pendingId: string, fields: OrderDocExtractedFields) => void; onCancelled: () => void }) {
  const { copy } = useI18n();
  const stage = useStageOrderIntakeDocumentMutation();
  const verify = useVerifyOrderIntakePendingMutation();
  const cancel = useCancelOrderIntakePendingMutation();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [read, setRead] = useState<{ pendingId: string; filename: string; unrecognizedLines: string[] } | null>(null);
  const isReading = stage.isPending || verify.isPending;

  async function upload() {
    if (!file) return;
    setError("");
    try {
      const staged = await stage.mutateAsync({ file });
      const result = await verify.mutateAsync(staged.pendingId);
      setRead({ pendingId: staged.pendingId, filename: staged.originalFilename, unrecognizedLines: result.unrecognizedLines });
      setFile(null);
      props.onExtracted(staged.pendingId, result.fields);
    } catch (err: unknown) {
      setError(getRequestErrorMessage(err, { en: "This document could not be read.", vi: "Không trích xuất được tài liệu này." }));
    }
  }

  function startOver() {
    if (read) cancel.mutate(read.pendingId);
    setRead(null);
    props.onCancelled();
  }

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
      <div className="text-sm font-semibold text-indigo-900">{copy({ en: "Fill in from the order document", vi: "Tải lên tài liệu đơn hàng để tự động điền" })}</div>
      <p className="mt-1 text-[13px] text-indigo-800">
        {copy({
          en: "Choose the Word file of the order. The boxes below are filled in for you to check and correct before saving.",
          vi: "Chọn file Word thông tin chi tiết của đơn hàng. Các ô bên dưới sẽ được điền sẵn để bạn kiểm tra và sửa trước khi lưu.",
        })}
      </p>
      {read ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Badge tone="success">{read.filename}</Badge>
          <span className="text-[13px] text-indigo-800">{copy({ en: "The boxes below have been filled in. Check them before saving.", vi: "Các ô bên dưới đã được điền sẵn. Hãy kiểm tra trước khi lưu." })}</span>
          <Button variant="secondary" size="sm" onClick={startOver} disabled={cancel.isPending}>{copy({ en: "Remove what was filled in", vi: "Bỏ dữ liệu đã điền" })}</Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            type="file"
            aria-label={copy({ en: "Order document", vi: "Tài liệu đơn hàng" })}
            accept=".pdf,.doc,.docx"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
          />
          <Button onClick={upload} disabled={!file || isReading}>{isReading ? copy({ en: "Reading…", vi: "Đang trích xuất…" }) : copy({ en: "Fill in", vi: "Trích xuất dữ liệu" })}</Button>
          {error ? <span className="text-sm text-red-600">{error}</span> : null}
        </div>
      )}
      {read?.unrecognizedLines.length ? (
        <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[13px] text-amber-900">
          <div className="font-semibold">{copy({ en: "These lines could not be read. Check them by hand:", vi: "Không trích xuất được các dòng sau. Hãy kiểm tra thủ công:" })}</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">{read.unrecognizedLines.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </div>
      ) : null}
    </div>
  );
}
