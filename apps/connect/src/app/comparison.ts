import type { ComparisonField } from "@social-crm/api/connect";

const LABELS: Record<string, string> = {
  fullName: "Full name",
  phone: "Phone",
  birthYear: "Birth year",
  gender: "Gender",
  heightCm: "Height",
  weightKg: "Weight",
  experienceField: "Work experience",
  desiredIndustry: "Wanted industry",
  preferredRegions: "Preferred region",
  desiredSalary: "Wanted salary or overtime"
};

const VALUES: Record<string, string> = {
  male: "Male",
  female: "Female",
  co_khi: "Mechanical",
  dien_tu: "Electronics",
  cong_xuong: "Factory",
  kho_bai: "Warehouse",
  nong_nghiep: "Farming",
  khong_co: "None",
  dai_bac: "Taipei",
  dai_trung: "Taichung",
  dai_nam: "Tainan",
  cao_hung: "Kaohsiung",
  khac: "Other"
};

export const fieldLabel = (field: string) => LABELS[field] ?? field;

export function showValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return "Not filled in";
  if (Array.isArray(value)) return value.map((item) => showValue(field, item)).join(", ");
  if (field === "heightCm") return `${value} cm`;
  if (field === "weightKg") return `${value} kg`;
  return VALUES[String(value)] ?? String(value);
}

/** Something to sort out with the candidate, or in the CRM, before this value is used. */
export const needsCheck = (row: ComparisonField) => row.state === "different" || row.earlier.length > 0 || row.duplicateLeadId !== null;

/** What needs a decision first, then what is missing, then what already matches. */
export function inOrder(rows: ComparisonField[]): ComparisonField[] {
  const rank = (row: ComparisonField) => (needsCheck(row) ? 0 : row.state === "missing" ? 1 : 2);
  return [...rows].sort((a, b) => rank(a) - rank(b));
}
