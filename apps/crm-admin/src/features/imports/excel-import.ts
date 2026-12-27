import type { ExcelImportRow } from "@social-crm/api";

type Copy = { en: string; vi: string };

/** What a column of the file can hold, in the order of the page. The first two are needed. */
export const EXCEL_FIELDS: Record<string, Copy> = {
  fullName: { en: "Full name", vi: "Họ và tên" },
  phone: { en: "Phone", vi: "Số điện thoại" },
  source: { en: "Source", vi: "Nguồn" },
  birthDate: { en: "Date or year of birth", vi: "Ngày sinh hoặc năm sinh" },
  gender: { en: "Gender", vi: "Giới tính" },
  heightCm: { en: "Height (cm)", vi: "Chiều cao (cm)" },
  weightKg: { en: "Weight (kg)", vi: "Cân nặng (kg)" },
  address: { en: "Address", vi: "Địa chỉ" },
  occupation: { en: "Occupation", vi: "Nghề nghiệp" },
  description: { en: "Work done", vi: "Mô tả công việc" },
  period: { en: "Time worked", vi: "Thời gian làm việc" },
  company: { en: "Company", vi: "Công ty" },
  location: { en: "Country worked in", vi: "Quốc gia làm việc" }
};
export const REQUIRED_FIELDS = ["fullName", "phone"];

const PROBLEMS: Record<string, Copy> = {
  missing: { en: "is missing", vi: "đang để trống" },
  too_long: { en: "is too long", vi: "quá dài" },
  bad_phone: { en: "is not valid, or its first 0 was lost", vi: "không hợp lệ hoặc bị mất số 0 ở đầu" },
  unreadable: { en: "cannot be read", vi: "không đọc được" },
  formula: { en: "is a formula. Please paste it as a value", vi: "đang là công thức, bạn hãy dán lại dưới dạng giá trị" },
  error_cell: { en: "holds an Excel error", vi: "đang bị lỗi trong Excel" },
  duplicate_in_sheet: { en: "is in the file more than once", vi: "xuất hiện nhiều lần trong tệp" },
  duplicate_in_crm: { en: "already has a record in the CRM", vi: "đã có hồ sơ trong CRM" },
  unknown_source: { en: "is not a known channel and counts as Excel", vi: "không thuộc các kênh đã biết nên được tính là Excel" },
  unusual: { en: "is unusual. Please check it", vi: "có giá trị khác thường, bạn hãy kiểm tra lại" }
};

/** "Số điện thoại đã có hồ sơ trong CRM." */
export function excelRemark({ field, code }: ExcelImportRow["person"]["problems"][number]): Copy {
  const [name, what] = [EXCEL_FIELDS[field] ?? { en: field, vi: field }, PROBLEMS[code] ?? { en: "needs a check", vi: "cần được kiểm tra lại" }];
  return { en: `${name.en} ${what.en}.`, vi: `${name.vi} ${what.vi}.` };
}

/** 1 is A, 27 is AA. */
export function columnLetters(column: number): string {
  let letters = "";
  for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26)) letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;
  return letters;
}

/** Why the columns cannot be used yet, or null. */
export function mappingProblem(mapping: Record<string, number>): Copy | null {
  if (REQUIRED_FIELDS.some((field) => !mapping[field])) return { en: "Choose the columns with the full name and the phone.", vi: "Bạn hãy chọn cột chứa họ tên và cột chứa số điện thoại." };
  const columns = Object.values(mapping);
  if (new Set(columns).size !== columns.length) return { en: "Each column can be used only once.", vi: "Mỗi cột trong tệp chỉ dùng được cho một thông tin." };
  return null;
}
