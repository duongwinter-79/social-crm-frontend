import type { ComparisonField } from "@social-crm/api/connect";
import type { Copy, Text } from "./format";

const LABELS: Record<string, Text> = {
  fullName: { en: "Full name", vi: "Họ và tên" },
  phone: { en: "Phone", vi: "Số điện thoại" },
  birthYear: { en: "Birth year", vi: "Năm sinh" },
  gender: { en: "Gender", vi: "Giới tính" },
  heightCm: { en: "Height", vi: "Chiều cao" },
  weightKg: { en: "Weight", vi: "Cân nặng" },
  experienceField: { en: "Work experience", vi: "Kinh nghiệm làm việc" },
  desiredIndustry: { en: "Wanted industry", vi: "Ngành nghề mong muốn" },
  preferredRegions: { en: "Preferred region", vi: "Khu vực mong muốn" },
  desiredSalary: { en: "Wanted salary or overtime", vi: "Mức lương hoặc tăng ca mong muốn" }
};

const VALUES: Record<string, Text> = {
  male: { en: "Male", vi: "Nam" },
  female: { en: "Female", vi: "Nữ" },
  co_khi: { en: "Mechanical", vi: "Cơ khí" },
  dien_tu: { en: "Electronics", vi: "Điện tử" },
  cong_xuong: { en: "Factory", vi: "Công xưởng" },
  kho_bai: { en: "Warehouse", vi: "Kho bãi" },
  nong_nghiep: { en: "Farming", vi: "Nông nghiệp" },
  khong_co: { en: "None", vi: "Không có" },
  dai_bac: { en: "Taipei", vi: "Đài Bắc" },
  dai_trung: { en: "Taichung", vi: "Đài Trung" },
  dai_nam: { en: "Tainan", vi: "Đài Nam" },
  cao_hung: { en: "Kaohsiung", vi: "Cao Hùng" },
  khac: { en: "Other", vi: "Khác" }
};

export const fieldLabel = (field: string, copy: Copy) => (LABELS[field] ? copy(LABELS[field]) : field);

export function showValue(field: string, value: unknown, copy: Copy): string {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
    return copy({ en: "Not filled in", vi: "Chưa có" });
  }
  if (Array.isArray(value)) return value.map((item) => showValue(field, item, copy)).join(", ");
  if (field === "heightCm") return `${value} cm`;
  if (field === "weightKg") return `${value} kg`;
  const known = VALUES[String(value)];
  return known ? copy(known) : String(value);
}

/** Something to sort out with the candidate, or on the lead, before this value is used. */
export const needsCheck = (row: ComparisonField) => row.state === "different" || row.earlier.length > 0 || row.duplicateLeadId !== null;

/** What needs a decision first, then what is missing, then what already matches. */
export function inOrder(rows: ComparisonField[]): ComparisonField[] {
  const rank = (row: ComparisonField) => (needsCheck(row) ? 0 : row.state === "missing" ? 1 : 2);
  return [...rows].sort((a, b) => rank(a) - rank(b));
}
