import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Badge, Button, DataTable, PaginationFooter, Panel, SectionHeader, Select } from "@social-crm/ui";
import {
  useApplyExcelImportMutation,
  useExcelImportQuery,
  useExcelImportRowsQuery,
  useOpenExcelMutation,
  usePreviewExcelMutation,
  type ExcelImport,
  type ExcelMapping,
  type ExcelSheetPreview
} from "@social-crm/api";
import { getRequestErrorMessage } from "@/app/request-notifications";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { useI18n } from "@/i18n";
import { showDay } from "../leads/person-data";
import { columnLetters, EXCEL_FIELDS, excelRemark, mappingProblem, REQUIRED_FIELDS } from "./excel-import";

const ROWS_PER_PAGE = 20;

/** "Nhập Excel": choose a file and its columns, check every row, then create the new people. */
export function ExcelImportPage() {
  const { copy } = useI18n();
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  const batch = useExcelImportQuery(id);
  return (
    <div className="space-y-4">
      <SectionHeader
        title={copy({ en: "Import Excel", vi: "Nhập Excel" })}
        description={copy({
          en: "Creates new people from any .xlsx file. People who are already in the CRM are never changed.",
          vi: "Tạo hồ sơ mới từ một tệp .xlsx bất kỳ. Những người đã có trong CRM sẽ được giữ nguyên, không bị thay đổi."
        })}
        action={<Link to="/leads" className="text-sm font-semibold text-indigo-600 hover:underline">{copy({ en: "Back to the candidates", vi: "Quay lại danh sách hồ sơ" })}</Link>}
      />
      {!id ? <ChooseFile onChecked={(checked) => setParams({ id: checked })} /> : null}
      {id && batch.data ? <CheckedRows key={id} batch={batch.data} onRestart={() => setParams({})} /> : null}
      {id && batch.isLoading ? <p role="status" className="text-sm text-slate-500">{copy({ en: "Loading…", vi: "Đang tải…" })}</p> : null}
      {id && batch.isError ? (
        <Panel>
          <Problem error={batch.error} />
          <Button variant="secondary" className="mt-3" onClick={() => setParams({})}>{copy({ en: "Choose a file again", vi: "Chọn lại tệp" })}</Button>
        </Panel>
      ) : null}
    </div>
  );
}

function Problem({ error }: { error: unknown }) {
  return (
    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
      {getRequestErrorMessage(error, { en: "Something went wrong. Please try again.", vi: "Đã có lỗi xảy ra. Bạn hãy thử lại." })}
    </p>
  );
}

function ChooseFile({ onChecked }: { onChecked: (id: string) => void }) {
  const { copy } = useI18n();
  const open = useOpenExcelMutation();
  const check = usePreviewExcelMutation();
  const [file, setFile] = useState<File | null>(null);
  const [sheet, setSheet] = useState<ExcelSheetPreview | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState<ExcelMapping>({});

  const chooseHeader = (from: ExcelSheetPreview, number: number) => {
    check.reset();
    setHeaderRow(number);
    setMapping(from.rows.find((row) => row.number === number)?.mapping ?? {});
  };
  const chooseSheet = (next: ExcelSheetPreview | null) => {
    setSheet(next);
    if (next) chooseHeader(next, next.headerRow);
  };
  const chooseFile = (next: File | null) => {
    setFile(next);
    chooseSheet(null);
    open.reset();
    if (next) open.mutate(next, { onSuccess: ({ sheets }) => chooseSheet(sheets[0] ?? null) });
  };

  const headings = sheet?.rows.find((row) => row.number === headerRow)?.cells ?? {};
  const example = sheet?.rows.find((row) => row.number > headerRow)?.cells ?? {};
  const columns = Array.from({ length: sheet?.width ?? 0 }, (_, i) => i + 1).filter((column) => headings[column] || example[column]);
  const problem = mappingProblem(mapping);

  return (
    <>
      <Panel title={copy({ en: "1. Choose the file", vi: "1. Chọn tệp" })}>
        <input
          type="file"
          accept=".xlsx"
          aria-label={copy({ en: "Excel file", vi: "Tệp Excel" })}
          disabled={open.isPending || check.isPending}
          onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
          className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:font-semibold file:text-indigo-700"
        />
        <p className="mt-2 text-[13px] text-slate-500">
          {copy({
            en: "An .xlsx file of up to 8 MB and 10,000 rows, without a password or macros. Hidden sheets are left out.",
            vi: "Tệp .xlsx có dung lượng tối đa 8 MB và 10.000 dòng, không đặt mật khẩu và không chứa macro. Các sheet đang ẩn sẽ không được đọc."
          })}
        </p>
        {open.isPending ? <p role="status" className="mt-2 text-sm text-slate-600">{copy({ en: "Reading the file…", vi: "Đang đọc tệp…" })}</p> : null}
        {open.isError ? <div className="mt-3"><Problem error={open.error} /></div> : null}
      </Panel>

      {sheet && file ? (
        <Panel
          title={copy({ en: "2. Choose the columns", vi: "2. Chọn cột dữ liệu" })}
          subtitle={copy({ en: "Known headings are filled in already. Please check them.", vi: "Hệ thống đã tự chọn những cột có tiêu đề quen thuộc. Bạn hãy kiểm tra lại trước khi tiếp tục." })}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Sheet" value={sheet.name} onChange={(event) => chooseSheet(open.data!.sheets.find((s) => s.name === event.target.value)!)}>
              {open.data!.sheets.map((s) => <option key={s.name} value={s.name}>{`${s.name} · ${copy({ en: `${s.totalRows} rows`, vi: `${s.totalRows} dòng` })}`}</option>)}
            </Select>
            <Select label={copy({ en: "Row with the headings", vi: "Dòng tiêu đề" })} value={headerRow} onChange={(event) => chooseHeader(sheet, Number(event.target.value))}>
              {sheet.rows.map((row) => (
                <option key={row.number} value={row.number}>
                  {`${copy({ en: "Row", vi: "Dòng" })} ${row.number}: ${Object.values(row.cells).filter(Boolean).slice(0, 4).join(", ").slice(0, 80)}`}
                </option>
              ))}
            </Select>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(EXCEL_FIELDS).map(([field, label]) => (
              <div key={field}>
                <Select
                  label={`${copy(label)}${REQUIRED_FIELDS.includes(field) ? " *" : ""}`}
                  value={mapping[field] ?? ""}
                  onChange={(event) => {
                    const { [field]: _, ...rest } = mapping;
                    check.reset();
                    setMapping(event.target.value ? { ...rest, [field]: Number(event.target.value) } : rest);
                  }}
                >
                  <option value="">{copy({ en: "Not in the file", vi: "Không có trong tệp" })}</option>
                  {columns.map((column) => <option key={column} value={column}>{`${columnLetters(column)}: ${headings[column] || copy({ en: "no heading", vi: "không có tiêu đề" })}`}</option>)}
                </Select>
                {mapping[field] && example[mapping[field]] ? (
                  <p className="mt-1 truncate text-xs text-slate-500">{copy({ en: "Example: ", vi: "Ví dụ: " })}{example[mapping[field]]}</p>
                ) : null}
              </div>
            ))}
          </div>
          {check.isError ? <div className="mt-4"><Problem error={check.error} /></div> : null}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button disabled={Boolean(problem) || check.isPending} onClick={() => check.mutate({ file, sheet: sheet.name, headerRow, mapping }, { onSuccess: ({ id }) => onChecked(id) })}>
              {check.isPending ? copy({ en: "Checking…", vi: "Đang kiểm tra…" }) : copy({ en: "Check the data", vi: "Kiểm tra dữ liệu" })}
            </Button>
            <span className="text-[13px] text-slate-600">{problem ? copy(problem) : copy({ en: "Nobody is created at this step.", vi: "Bước này chưa tạo hồ sơ nào." })}</span>
          </div>
        </Panel>
      ) : null}
    </>
  );
}

function CheckedRows({ batch, onRestart }: { batch: ExcelImport; onRestart: () => void }) {
  const { copy, formatChannel, formatEnum } = useI18n();
  const apply = useApplyExcelImportMutation();
  const [only, setOnly] = useState<"" | "ready" | "problem">("");
  const [page, setPage] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const rows = useExcelImportRowsQuery(batch.id, { offset: page * ROWS_PER_PAGE, limit: ROWS_PER_PAGE, only: only || undefined });
  const applied = batch.status === "applied";
  const expired = !applied && new Date(batch.expiresAt).getTime() <= Date.now();
  const left = batch.totalRows - batch.readyRows;

  return (
    <>
      <Panel title={applied ? copy({ en: "Done", vi: "Đã nhập xong" }) : copy({ en: "3. Check, then create", vi: "3. Kiểm tra rồi tạo hồ sơ" })} subtitle={`${batch.filename} · ${batch.sheet}`}>
        <div className="space-y-3 text-sm text-slate-700">
          <p role="status">
            {applied
              ? copy({
                  en: `${batch.createdRows} new records were created. ${left} rows were left out. The details from the file still have to be confirmed on each form.`,
                  vi: `Hệ thống đã tạo ${batch.createdRows} hồ sơ mới và bỏ qua ${left} dòng. Thông tin lấy từ tệp vẫn cần được xác nhận trong Form của từng người.`
                })
              : copy({
                  en: `${batch.readyRows} of ${batch.totalRows} rows can become new records. ${left} rows have a problem and will be left out.`,
                  vi: `Có ${batch.readyRows} trên ${batch.totalRows} dòng đủ điều kiện để tạo hồ sơ mới. ${left} dòng còn lại có vấn đề nên sẽ được bỏ qua.`
                })}
          </p>
          {apply.data?.changed ? (
            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
              {copy({
                en: `Nobody was created yet: ${apply.data.changed} phone numbers were added to the CRM since the check. Please look at the new numbers and confirm again.`,
                vi: `Hệ thống chưa tạo hồ sơ nào vì có ${apply.data.changed} số điện thoại vừa được thêm vào CRM sau lần kiểm tra trước. Bạn hãy xem lại số lượng mới rồi xác nhận lần nữa.`
              })}
            </p>
          ) : null}
          {expired ? <p role="alert" className="text-rose-700">{copy({ en: "This check is older than 24 hours. Please choose the file again.", vi: "Bản kiểm tra này đã quá 24 giờ. Bạn hãy chọn lại tệp." })}</p> : null}
          {apply.isError ? <Problem error={apply.error} /> : null}
          <div className="flex flex-wrap gap-2">
            {!applied && !expired && batch.readyRows ? (
              <Button disabled={apply.isPending} onClick={() => setConfirming(true)}>{copy({ en: `Create ${batch.readyRows} new records`, vi: `Tạo ${batch.readyRows} hồ sơ mới` })}</Button>
            ) : null}
            <Button variant="secondary" disabled={apply.isPending} onClick={onRestart}>{copy({ en: "Choose another file", vi: "Chọn tệp khác" })}</Button>
          </div>
        </div>
      </Panel>

      <DataTable>
        <div className="max-w-xs p-3">
          <Select aria-label={copy({ en: "Rows shown", vi: "Các dòng hiển thị" })} value={only} onChange={(event) => { setOnly(event.target.value as typeof only); setPage(0); }}>
            <option value="">{copy({ en: "All rows", vi: "Tất cả các dòng" })}</option>
            <option value="ready">{applied ? copy({ en: "Created", vi: "Đã tạo hồ sơ" }) : copy({ en: "Can be created", vi: "Có thể tạo hồ sơ" })}</option>
            <option value="problem">{copy({ en: "With a problem", vi: "Dòng có vấn đề" })}</option>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-[13px] text-slate-600">
              <tr>
                {[
                  copy({ en: "Row", vi: "Dòng" }), copy({ en: "Full name", vi: "Họ và tên" }), copy({ en: "Phone", vi: "Số điện thoại" }), copy({ en: "Source", vi: "Nguồn" }),
                  copy({ en: "Born", vi: "Ngày sinh" }), copy({ en: "Body", vi: "Thể trạng" }), copy({ en: "Result", vi: "Kết quả" })
                ].map((title) => <th key={title} className="px-3 py-2 font-semibold">{title}</th>)}
              </tr>
            </thead>
            <tbody>
              {(rows.data?.data ?? []).map(({ row, person, ready, lead_id }) => (
                <tr key={row} className="border-t border-slate-200 align-top">
                  <td className="px-3 py-2 text-slate-500">{row}</td>
                  <td className="px-3 py-2 font-medium text-slate-900">{person.fullName || "—"}</td>
                  <td className="px-3 py-2">{person.phone || "—"}</td>
                  <td className="px-3 py-2">
                    {formatChannel(person.leadSource)}
                    {person.sourceLabel ? <div className="max-w-[16ch] truncate text-xs text-slate-500" title={person.sourceLabel}>{person.sourceLabel}</div> : null}
                  </td>
                  <td className="px-3 py-2">{person.birthDate ? showDay(person.birthDate) : person.birthYear ?? "—"}</td>
                  <td className="px-3 py-2">
                    {[person.gender && formatEnum(person.gender), person.heightCm && `${person.heightCm} cm`, person.weightKg && `${person.weightKg} kg`].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone={ready ? "success" : "warning"}>
                      {!ready ? copy({ en: "Left out", vi: "Bỏ qua" }) : applied ? copy({ en: "Created", vi: "Đã tạo" }) : copy({ en: "Ready", vi: "Có thể tạo" })}
                    </Badge>
                    {[...person.problems, ...person.notes].map((remark) => (
                      <div key={remark.field + remark.code} className="mt-1 max-w-[42ch] text-[13px] text-slate-600">{copy(excelRemark(remark))}</div>
                    ))}
                    {lead_id ? <Link to={`/leads/${lead_id}`} className="mt-1 block text-[13px] font-semibold text-indigo-600 hover:underline">{copy({ en: "Open the record", vi: "Mở hồ sơ" })}</Link> : null}
                  </td>
                </tr>
              ))}
              {rows.data && !rows.data.data.length ? (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-500">{copy({ en: "No rows here.", vi: "Không có dòng nào trong nhóm này." })}</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {rows.isError ? <div className="p-3"><Problem error={rows.error} /></div> : null}
        <PaginationFooter
          page={page}
          pageSize={ROWS_PER_PAGE}
          total={rows.data?.total ?? 0}
          isFetching={rows.isFetching}
          itemLabel={copy({ en: "rows", vi: "dòng" })}
          pageLabel={copy({ en: "Page", vi: "Trang" })}
          previousLabel={copy({ en: "Previous", vi: "Trước" })}
          nextLabel={copy({ en: "Next", vi: "Sau" })}
          onPrevious={() => setPage(page - 1)}
          onNext={() => setPage(page + 1)}
        />
      </DataTable>

      <ConfirmationDialog
        open={confirming}
        title={copy({ en: `Create ${batch.readyRows} new records?`, vi: `Tạo ${batch.readyRows} hồ sơ mới?` })}
        description={copy({
          en: `The other ${left} rows are left out. People who are already in the CRM stay as they are.`,
          vi: `${left} dòng còn lại sẽ được bỏ qua. Những người đã có trong CRM được giữ nguyên.`
        })}
        confirmLabel={copy({ en: "Create the records", vi: "Tạo hồ sơ" })}
        pendingLabel={copy({ en: "Creating…", vi: "Đang tạo…" })}
        cancelLabel={copy({ en: "Cancel", vi: "Hủy" })}
        confirmVariant="primary"
        isPending={apply.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => apply.mutate(batch.id, { onSettled: () => { setConfirming(false); setPage(0); } })}
      />
    </>
  );
}
