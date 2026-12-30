import type { Borrower, DayOfWeek, Village } from "../types";
import { getTodayStr } from "./dateUtils";
import { escapeCsvCell } from "./exportUtils";
import { resolveLoanTermsByMode } from "./financeUtils";

export type ImportFieldKey =
  | "seqNo"
  | "name"
  | "phone"
  | "villageName"
  | "loanAmt"
  | "interestPct"
  | "totalReturn"
  | "durationWeeks"
  | "weeklyDue"
  | "weeksPaid"
  | "startDate"
  | "careOf";

export type ImportColumnMapping = Partial<Record<ImportFieldKey, number>>;

export interface ParsedCsvTable {
  headers: string[];
  rows: string[][];
}

export interface ImportRowValidation {
  rowIndex: number;
  status: "valid" | "duplicate" | "invalid";
  errorsEn: string[];
  errorsTe: string[];
  villageName: string;
  borrower?: Borrower;
  isNewVillage: boolean;
}

export interface ImportPlanSummary {
  rows: ImportRowValidation[];
  validRows: ImportRowValidation[];
  duplicateRows: ImportRowValidation[];
  invalidRows: ImportRowValidation[];
  newVillageNames: string[];
}

export const IMPORT_FIELD_LABELS: Array<{
  key: ImportFieldKey;
  labelEn: string;
  labelTe: string;
  required?: boolean;
}> = [
  { key: "name", labelEn: "Borrower Name", labelTe: "ఖాతాదారు పేరు", required: true },
  { key: "villageName", labelEn: "Village", labelTe: "గ్రామం", required: true },
  { key: "seqNo", labelEn: "Roll / Seq No", labelTe: "వరుస సంఖ్య" },
  { key: "phone", labelEn: "Phone Number", labelTe: "ఫోన్ నంబర్" },
  { key: "loanAmt", labelEn: "Loan Principal (₹)", labelTe: "అప్పు మొత్తం (₹)" },
  { key: "totalReturn", labelEn: "Total Repayable (₹)", labelTe: "మొత్తం చెల్లింపు (₹)" },
  { key: "interestPct", labelEn: "Interest %", labelTe: "వడ్డీ %" },
  { key: "durationWeeks", labelEn: "Duration (Weeks)", labelTe: "వారాల సంఖ్య" },
  { key: "weeklyDue", labelEn: "Weekly Due (₹)", labelTe: "వాయిదా మొత్తం (₹)" },
  { key: "weeksPaid", labelEn: "Weeks Already Paid", labelTe: "చెల్లించిన వారాలు" },
  { key: "startDate", labelEn: "Start Date (YYYY-MM-DD)", labelTe: "ప్రారంభ తేదీ" },
  { key: "careOf", labelEn: "C/O / Father / Shop", labelTe: "తండ్రి / భర్త / షాప్" },
];

const HEADER_SYNONYMS: Record<ImportFieldKey, string[]> = {
  seqNo: ["seq", "seqno", "roll", "rollno", "sno", "slno", "no", "number", "వరుస", "సంఖ్య", "నెం", "నెంబర్"],
  name: ["name", "borrower", "borrowername", "customer", "member", "పేరు", "ఖాతాదారు", "సభ్యురాలు"],
  phone: ["phone", "mobile", "mobileno", "phoneno", "contact", "cell", "ఫోన్", "మొబైల్", "నంబర్"],
  villageName: ["village", "villagename", "area", "line", "place", "town", "గ్రామం", "ఊరు", "ఏరియా", "లైన్"],
  loanAmt: ["loan", "loanamt", "loanamount", "principal", "amount", "given", "అప్పు", "లోన్", "అసలు"],
  interestPct: ["interest", "interestpct", "rate", "pct", "వడ్డీ"],
  totalReturn: ["total", "totalreturn", "totalpayable", "repayable", "మొత్తం", "తిరిగి"],
  durationWeeks: ["weeks", "duration", "durationweeks", "tenure", "periods", "installments", "వారాలు", "కాలం"],
  weeklyDue: ["due", "weeklydue", "emi", "installment", "kisti", "వాయిదా", "కిస్తీ"],
  weeksPaid: ["paid", "weekspaid", "paidweeks", "completed", "చెల్లించిన", "కట్టిన"],
  startDate: ["date", "startdate", "loandate", "తేదీ", "ప్రారంభ"],
  careOf: ["careof", "co", "father", "husband", "shop", "guardian", "తండ్రి", "భర్త", "షాప్"],
};

/**
 * Strips BOM and parses RFC-4180 CSV cleanly (supports quoted Telugu text, commas, CRLF/LF).
 */
export function parseCsvText(rawText: string): ParsedCsvTable {
  const text = (rawText || "").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v !== "")) rows.push(row);

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  return { headers: rows[0], rows: rows.slice(1) };
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/[\s_\-./()₹%#]/g, "")
    .trim();
}

/**
 * Automatically maps English and Telugu CSV headers to borrower fields.
 */
export function autoMapImportHeaders(headers: string[]): ImportColumnMapping {
  const mapping: ImportColumnMapping = {};
  const usedCols = new Set<number>();

  // Pass 1: exact normalized match
  for (const field of IMPORT_FIELD_LABELS) {
    const syns = HEADER_SYNONYMS[field.key];
    const idx = headers.findIndex((h, i) => {
      if (usedCols.has(i)) return false;
      const norm = normalizeHeader(h);
      return syns.some((s) => norm === s);
    });
    if (idx !== -1) {
      mapping[field.key] = idx;
      usedCols.add(idx);
    }
  }

  // Pass 2: partial substring match for unmapped fields
  for (const field of IMPORT_FIELD_LABELS) {
    if (mapping[field.key] !== undefined) continue;
    const syns = HEADER_SYNONYMS[field.key];
    const idx = headers.findIndex((h, i) => {
      if (usedCols.has(i)) return false;
      const norm = normalizeHeader(h);
      return syns.some((s) => s.length >= 3 && norm.includes(s));
    });
    if (idx !== -1) {
      mapping[field.key] = idx;
      usedCols.add(idx);
    }
  }

  return mapping;
}

function parseMoney(raw: string): number {
  const cleaned = (raw || "").replace(/[₹,\s]/g, "");
  const val = Number(cleaned);
  return Number.isFinite(val) && val >= 0 ? Math.round(val) : NaN;
}

function normalizeDateOrToday(raw: string): string {
  const trimmed = (raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // Accept DD-MM-YYYY or DD/MM/YYYY common in Indian Excel sheets
  const dmy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yyyy = dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  return getTodayStr();
}

function cellAt(row: string[], idx?: number): string {
  if (idx === undefined || idx < 0 || idx >= row.length) return "";
  return (row[idx] || "").trim();
}

/**
 * Validates parsed CSV rows against existing villages & borrowers, flagging duplicates clearly.
 */
export function buildBorrowerImportPlan(params: {
  rows: string[][];
  mapping: ImportColumnMapping;
  existingData: { villages: Village[]; borrowers: Record<string, Borrower[]> };
  fallbackVillageName?: string;
}): ImportPlanSummary {
  const { rows, mapping, existingData, fallbackVillageName = "" } = params;

  const villageByNormName = new Map<string, Village>();
  for (const v of existingData.villages) {
    villageByNormName.set(v.name.trim().toLowerCase(), v);
  }

  // Existing + intra-file duplicate trackers
  const existingKeys = new Set<string>();
  const existingSeqKeys = new Set<string>();
  for (const v of existingData.villages) {
    const vn = v.name.trim().toLowerCase();
    for (const b of existingData.borrowers[v.id] || []) {
      const nameNorm = b.name.trim().toLowerCase();
      const phoneNorm = (b.phone || "").replace(/\D/g, "").slice(-10);
      existingKeys.add(`${vn}|${nameNorm}|${phoneNorm}`);
      if (b.seqNo?.trim()) {
        existingSeqKeys.add(`${vn}|${b.seqNo.trim().toLowerCase()}`);
      }
    }
  }

  const seenNamesInFile = new Set<string>();
  const seenSeqInFile = new Set<string>();
  const newVillageSet = new Set<string>();
  const results: ImportRowValidation[] = [];
  const baseTs = Date.now();

  rows.forEach((row, i) => {
    const errorsEn: string[] = [];
    const errorsTe: string[] = [];

    const name = cellAt(row, mapping.name);
    const villageName = cellAt(row, mapping.villageName) || fallbackVillageName.trim();
    const seqNo = cellAt(row, mapping.seqNo);
    const rawPhone = cellAt(row, mapping.phone);
    const cleanPhone = rawPhone.replace(/\D/g, "").slice(-10);
    const careOf = cellAt(row, mapping.careOf);
    const startDate = normalizeDateOrToday(cellAt(row, mapping.startDate));

    if (!name) {
      errorsEn.push("Name is required");
      errorsTe.push("పేరు తప్పనిసరి");
    }
    if (!villageName) {
      errorsEn.push("Village is required");
      errorsTe.push("గ్రామం తప్పనిసరి");
    }
    if (rawPhone && cleanPhone.length !== 10) {
      errorsEn.push("Phone must be 10 digits");
      errorsTe.push("ఫోన్ 10 అంకెలు ఉండాలి");
    }

    const loanAmtRaw = parseMoney(cellAt(row, mapping.loanAmt));
    const totalReturnRaw = parseMoney(cellAt(row, mapping.totalReturn));
    const interestRaw = Number((cellAt(row, mapping.interestPct) || "20").replace(/%/g, ""));
    const durationRaw = parseInt(cellAt(row, mapping.durationWeeks) || "12", 10);
    const weeklyDueRaw = parseMoney(cellAt(row, mapping.weeklyDue));
    const weeksPaidRaw = parseInt(cellAt(row, mapping.weeksPaid) || "0", 10);

    const hasValidLoan = Number.isFinite(loanAmtRaw) && loanAmtRaw > 0;
    const hasValidTotal = Number.isFinite(totalReturnRaw) && totalReturnRaw > 0;
    const hasValidDue = Number.isFinite(weeklyDueRaw) && weeklyDueRaw > 0;

    if (!hasValidLoan && !hasValidTotal && !hasValidDue) {
      errorsEn.push("Provide Loan, Total, or Weekly Due");
      errorsTe.push("అప్పు, మొత్తం లేదా వాయిదా నమోదు చేయండి");
    }

    const durationWeeks = Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : 12;
    const weeksPaid = Number.isFinite(weeksPaidRaw) && weeksPaidRaw >= 0 ? Math.min(weeksPaidRaw, durationWeeks) : 0;
    const interestPct = Number.isFinite(interestRaw) && interestRaw >= 0 ? interestRaw : 20;

    if (errorsEn.length > 0) {
      results.push({
        rowIndex: i + 2, // 1-indexed spreadsheet row including header
        status: "invalid",
        errorsEn,
        errorsTe,
        villageName,
        isNewVillage: false,
      });
      return;
    }

    const vn = villageName.toLowerCase();
    const isNewVillage = !villageByNormName.has(vn);
    if (isNewVillage) newVillageSet.add(villageName);

    const dupKey = `${vn}|${name.toLowerCase()}|${cleanPhone}`;
    const seqKey = seqNo ? `${vn}|${seqNo.toLowerCase()}` : "";
    const isDuplicate =
      existingKeys.has(dupKey) ||
      seenNamesInFile.has(dupKey) ||
      (seqKey !== "" && (existingSeqKeys.has(seqKey) || seenSeqInFile.has(seqKey)));

    seenNamesInFile.add(dupKey);
    if (seqKey) seenSeqInFile.add(seqKey);

    const resolvedMode = hasValidTotal
      ? hasValidLoan
        ? "principal_total"
        : "total_only"
      : "principal_interest";

    const terms = resolveLoanTermsByMode({
      mode: resolvedMode,
      loanAmtInput: hasValidLoan ? loanAmtRaw : 0,
      interestPctInput: interestPct,
      totalPayableInput: hasValidTotal ? totalReturnRaw : hasValidDue ? weeklyDueRaw * durationWeeks : 0,
      periods: durationWeeks,
      weeklyOverride: hasValidDue ? weeklyDueRaw : 0,
    });

    const borrower: Borrower = {
      id: `b_imp_${baseTs}_${i}`,
      seqNo,
      name,
      phone: cleanPhone || undefined,
      careOf: careOf || undefined,
      loanAmt: terms.loanAmt,
      durationWeeks,
      repaymentFreq: "weekly",
      interestPct: terms.interestPct,
      weeklyDue: terms.weeklyDue,
      totalReturn: terms.totalReturn,
      weeksPaid,
      startDate,
      isOngoing: weeksPaid > 0,
      loanCycle: 1,
      history: [],
      hasWhatsApp: true,
    };

    results.push({
      rowIndex: i + 2,
      status: isDuplicate ? "duplicate" : "valid",
      errorsEn: isDuplicate ? ["Duplicate borrower or roll number"] : [],
      errorsTe: isDuplicate ? ["ఇప్పటికే ఉన్న ఖాతాదారు లేదా వరుస సంఖ్య"] : [],
      villageName,
      borrower,
      isNewVillage,
    });
  });

  return {
    rows: results,
    validRows: results.filter((r) => r.status === "valid"),
    duplicateRows: results.filter((r) => r.status === "duplicate"),
    invalidRows: results.filter((r) => r.status === "invalid"),
    newVillageNames: Array.from(newVillageSet),
  };
}

/**
 * Applies an approved import plan immutably to existing `{ villages, borrowers }` state.
 */
export function applyBorrowerImportPlan(params: {
  existingData: { villages: Village[]; borrowers: Record<string, Borrower[]> };
  plan: ImportPlanSummary;
  defaultDay: DayOfWeek;
  skipDuplicates?: boolean;
}): {
  nextData: { villages: Village[]; borrowers: Record<string, Borrower[]> };
  addedBorrowers: number;
  addedVillages: number;
} {
  const { existingData, plan, defaultDay, skipDuplicates = true } = params;
  const villages = [...existingData.villages];
  const borrowers: Record<string, Borrower[]> = { ...existingData.borrowers };

  const villageByNormName = new Map<string, Village>();
  for (const v of villages) {
    villageByNormName.set(v.name.trim().toLowerCase(), v);
  }

  let addedVillages = 0;
  let addedBorrowers = 0;
  const baseTs = Date.now();

  const rowsToImport = skipDuplicates
    ? plan.validRows
    : [...plan.validRows, ...plan.duplicateRows];

  for (const row of rowsToImport) {
    if (!row.borrower) continue;
    const norm = row.villageName.trim().toLowerCase();
    let targetVillage = villageByNormName.get(norm);
    if (!targetVillage) {
      targetVillage = {
        id: `v_imp_${baseTs}_${addedVillages}`,
        name: row.villageName.trim(),
        day: defaultDay,
      };
      villages.push(targetVillage);
      villageByNormName.set(norm, targetVillage);
      borrowers[targetVillage.id] = [];
      addedVillages++;
    }
    const existingList = borrowers[targetVillage.id] || [];
    borrowers[targetVillage.id] = [...existingList, row.borrower];
    addedBorrowers++;
  }

  return {
    nextData: { villages, borrowers },
    addedBorrowers,
    addedVillages,
  };
}

/**
 * Generates a formula-safe bilingual sample CSV template with UTF-8 BOM for Excel.
 */
export function buildSampleImportCsv(lang: "en" | "te"): string {
  const headers =
    lang === "te"
      ? ["వరుస సంఖ్య", "పేరు", "ఫోన్", "గ్రామం", "అప్పు", "మొత్తం", "వారాలు", "వాయిదా", "చెల్లించిన వారాలు", "తేదీ"]
      : ["Seq No", "Name", "Phone", "Village", "Loan Amount", "Total Repayable", "Weeks", "Weekly Due", "Weeks Paid", "Start Date"];

  const sample1 =
    lang === "te"
      ? ["1", "లక్ష్మీ దేవి", "9876543210", "పోలమూరు", "10000", "12000", "12", "1000", "4", "2026-01-12"]
      : ["1", "Lakshmi Devi", "9876543210", "Polamuru", "10000", "12000", "12", "1000", "4", "2026-01-12"];
  const sample2 =
    lang === "te"
      ? ["2", "రమేష్ బాబు", "9848012345", "పోలమూరు", "20000", "24000", "12", "2000", "0", "2026-02-02"]
      : ["2", "Ramesh Babu", "9848012345", "Polamuru", "20000", "24000", "12", "2000", "0", "2026-02-02"];

  const lines = [headers, sample1, sample2].map((r) => r.map(escapeCsvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}
