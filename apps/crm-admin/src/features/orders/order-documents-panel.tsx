import { useState } from "react";
import { Badge, Button, FieldGroup, Input, Panel, Select } from "@social-crm/ui";
import { apiClient, useDeleteOrderDocumentMutation, useOrderDocumentsQuery, useUploadOrderDocumentMutation, type DocumentRecord } from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";

const ORDER_DOC_TYPES = ["other", "work_permit", "diploma"] as const;
const ORDER_DOCS_PAGE_SIZE = 20;

export function OrderDocumentsPanel(props: { orderId: string; canManageOrders: boolean }) {
  const { copy, formatDocumentType, formatDocumentStatus } = useI18n();
  const [offset, setOffset] = useState(0);
  const docsQuery = useOrderDocumentsQuery(props.orderId, { offset, limit: ORDER_DOCS_PAGE_SIZE });
  const uploadDoc = useUploadOrderDocumentMutation();
  const deleteDoc = useDeleteOrderDocumentMutation();
  const [addDocType, setAddDocType] = useState("other");
  const [addIssueDate, setAddIssueDate] = useState("");
  const [addExpiryDate, setAddExpiryDate] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const docs: DocumentRecord[] = docsQuery.data?.data ?? [];
  const total = docsQuery.data?.total ?? 0;

  function handleUpload() {
    if (!props.canManageOrders || !file) return;
    setUploadError("");
    uploadDoc.mutate(
      { orderId: props.orderId, file, docType: addDocType, issueDate: addIssueDate || undefined, expiryDate: addExpiryDate || undefined },
      {
        onSuccess: () => { setFile(null); setAddIssueDate(""); setAddExpiryDate(""); setOffset(0); },
        onError: (err: unknown) => {
          setUploadError(getRequestErrorMessage(err, { en: "Upload failed.", vi: "Tải lên thất bại." }));
        },
      },
    );
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleteError("");
    deleteDoc.mutate(
      { id: deleteTarget.id, orderId: props.orderId },
      {
        onSuccess: () => setDeleteTarget(null),
        onError: (err: unknown) => {
          setDeleteError(getRequestErrorMessage(err, { en: "Delete failed.", vi: "Xoá thất bại." }));
        },
      },
    );
  }

  async function handleOpen(doc: DocumentRecord) {
    setOpeningId(doc.id);
    try {
      const { url, isObjectUrl } = await apiClient.getDocumentUrl(doc.id);
      window.open(url, "_blank", "noopener,noreferrer");
      if (isObjectUrl) window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch {
      setUploadError(copy({ en: "Could not open this file.", vi: "Không mở được file này." }));
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <Panel
      title={copy({ en: "Order documents", vi: "Tài liệu đơn hàng" })}
      subtitle={copy({ en: "Contracts and supporting files for this order.", vi: "Hợp đồng và tài liệu liên quan đến đơn hàng." })}
    >
      {docs.length > 0 ? (
        <div className="mb-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {docs.map((doc) => (
            <div key={doc.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
              <span className="font-medium text-slate-800">{formatDocumentType(doc.docType)}</span>
              <Badge tone="neutral">{formatDocumentStatus(doc.status)}</Badge>
              {doc.issueDate ? <span className="text-slate-500">{copy({ en: "Issued", vi: "Phát hành" })}: {doc.issueDate}</span> : null}
              {doc.expiryDate ? <span className="text-slate-500">{copy({ en: "Expires", vi: "Hết hạn" })}: {doc.expiryDate}</span> : null}
              <div className="ml-auto flex items-center gap-3">
                {doc.fileUrl || doc.fileKey ? (
                  <button
                    type="button"
                    className="font-semibold text-blue-600 underline decoration-blue-300 underline-offset-4 hover:text-blue-700 disabled:opacity-50"
                    onClick={() => handleOpen(doc)}
                    disabled={openingId === doc.id}
                  >
                    {openingId === doc.id ? copy({ en: "Opening...", vi: "Đang mở..." }) : copy({ en: "Open file", vi: "Mở file" })}
                  </button>
                ) : null}
                {props.canManageOrders ? (
                  <button
                    type="button"
                    className="font-semibold text-red-600 underline decoration-red-300 underline-offset-4 hover:text-red-700"
                    onClick={() => { setDeleteError(""); setDeleteTarget(doc); }}
                  >
                    {copy({ en: "Delete", vi: "Xoá" })}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mb-4 text-sm text-slate-500">{copy({ en: "No documents yet.", vi: "Chưa có tài liệu." })}</p>
      )}

      {total > ORDER_DOCS_PAGE_SIZE ? (
        <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
          <span>
            {copy({ en: "Showing", vi: "Hiển thị" })} {docs.length ? offset + 1 : 0}–{offset + docs.length} {copy({ en: "of", vi: "trong" })} {total}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - ORDER_DOCS_PAGE_SIZE))}>
              {copy({ en: "Prev", vi: "Trước" })}
            </Button>
            <Button variant="secondary" size="sm" disabled={offset + ORDER_DOCS_PAGE_SIZE >= total} onClick={() => setOffset(offset + ORDER_DOCS_PAGE_SIZE)}>
              {copy({ en: "Next", vi: "Sau" })}
            </Button>
          </div>
        </div>
      ) : null}

      {props.canManageOrders ? (
        <>
          <FieldGroup columns={4}>
            <Select label={copy({ en: "Document type", vi: "Loại tài liệu" })} value={addDocType} onChange={(e) => setAddDocType(e.target.value)}>
              {ORDER_DOC_TYPES.map((t) => (
                <option key={t} value={t}>{formatDocumentType(t)}</option>
              ))}
            </Select>
            <Input label={copy({ en: "Issue date", vi: "Ngày phát hành" })} type="date" value={addIssueDate} onChange={(e) => setAddIssueDate(e.target.value)} />
            <Input label={copy({ en: "Expiry date", vi: "Ngày hết hạn" })} type="date" value={addExpiryDate} onChange={(e) => setAddExpiryDate(e.target.value)} />
            <div className="flex flex-col justify-end gap-1">
              <label className="text-xs font-medium text-slate-600">{copy({ en: "File", vi: "Tệp" })}</label>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>
          </FieldGroup>
          <div className="mt-3 flex items-center gap-3">
            <Button onClick={handleUpload} disabled={!file || uploadDoc.isPending}>
              {uploadDoc.isPending ? copy({ en: "Uploading...", vi: "Đang tải lên..." }) : copy({ en: "Upload document", vi: "Tải lên tài liệu" })}
            </Button>
            {uploadError ? <span className="text-sm text-red-600">{uploadError}</span> : null}
          </div>
        </>
      ) : null}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title={copy({ en: "Delete document?", vi: "Xoá tài liệu?" })}
        description={copy({
          en: "This permanently removes the file and its record. This cannot be undone.",
          vi: "Thao tác này sẽ xoá vĩnh viễn tệp và bản ghi. Không thể hoàn tác.",
        })}
        details={deleteTarget ? [{ label: copy({ en: "Type", vi: "Loại" }), value: formatDocumentType(deleteTarget.docType) }] : []}
        warning={deleteError || undefined}
        confirmLabel={copy({ en: "Delete", vi: "Xoá" })}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        pendingLabel={copy({ en: "Deleting...", vi: "Đang xoá..." })}
        isPending={deleteDoc.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Panel>
  );
}
