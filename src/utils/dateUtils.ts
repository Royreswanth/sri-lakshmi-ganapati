import type { DayOfWeek, Language } from "../types.ts";
import {
  calculateWeeklyDue,
  calculateTotalPaid,
  calculateRemainingBalance,
} from "./financeUtils.ts";

export { calculateWeeklyDue, calculateTotalPaid, calculateRemainingBalance };

export const ALL_DAYS_MON_FIRST: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const DAYS_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DAYS_TE = [
  "ఆదివారం",
  "సోమవారం",
  "మంగళవారం",
  "బుధవారం",
  "గురువారం",
  "శుక్రవారం",
  "శనివారం",
] as const;

export function translateDayName(day: DayOfWeek, lang: Language = "en"): string {
  if (lang === "en") return day;
  const idx = DAYS_EN.indexOf(day);
  return idx >= 0 ? DAYS_TE[idx] : day;
}

export const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export const MONTHS_TE = [
  "జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్",
  "జూలై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్",
] as const;

/**
 * Returns YYYY-MM-DD in LOCAL timezone (Never UTC to avoid IST date-shift bugs)
 */
export function getTodayStr(d = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns YYYY-MM-DD strictly in India Standard Time (Asia/Kolkata, UTC+5:30).
 * Falls back safely to local device date if Intl timezone data is unavailable.
 */
export function getIndiaTodayStr(d = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(d);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    if (y && m && day) {
      return `${y}-${m}-${day}`;
    }
  } catch {
    // Fallback below
  }
  return getTodayStr(d);
}

/**
 * Validates that a string is a real calendar date formatted as YYYY-MM-DD.
 */
export function isValidIsoDate(dateStr: string): boolean {
  if (typeof dateStr !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Parse YYYY-MM-DD as local date object without timezone shifts
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function formatDateIN(dateStr: string, lang: Language = "en"): string {
  if (!dateStr) return "";
  try {
    const d = parseLocalDate(dateStr);
    const day = d.getDate();
    const monthIndex = d.getMonth();
    const year = d.getFullYear();

    if (lang === "te") {
      return `${day} ${MONTHS_TE[monthIndex]} ${year}`;
    }
    const shortMonth = MONTHS_EN[monthIndex].slice(0, 3);
    return `${String(day).padStart(2, "0")} ${shortMonth} ${year}`;
  } catch {
    return dateStr;
  }
}

export function getDayName(dateStr: string, lang: Language = "en"): string {
  if (!dateStr) return "";
  try {
    const d = parseLocalDate(dateStr);
    const dayIdx = d.getDay();
    return lang === "te" ? DAYS_TE[dayIdx] : DAYS_EN[dayIdx];
  } catch {
    return "";
  }
}

/**
 * Calculates the exact Monday date string (YYYY-MM-DD) for any given local date string.
 * Sunday (0) maps back to the previous Monday (-6 days).
 */
export function getMondayOfWeek(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return getTodayStr(d);
}

/**
 * Returns all 7 dates (Mon through Sun) for a week starting on a given Monday.
 */
export function getWeekDates(mondayStr: string): string[] {
  const start = parseLocalDate(mondayStr);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dates.push(getTodayStr(d));
  }
  return dates;
}

/**
 * Indian Rupee formatting (e.g. ₹10,000)
 */
export function formatCurrency(amount: number | string | undefined | null): string {
  const num = Math.round(Number(amount) || 0);
  return `₹${num.toLocaleString("en-IN")}`;
}

/**
 * Formats an ISO YYYY-MM-DD date string strictly as DD-MM-YYYY regardless of phone OS/browser locale.
 */
export function formatIsoToDDMMYYYY(isoDate: string): string {
  if (!isoDate) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/**
 * Auto-formats typed digits into DD-MM-YYYY (e.g. "29112026" -> "29-11-2026").
 */
export function autoFormatDDMMYYYYInput(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

/**
 * Validates and converts DD-MM-YYYY (or DD/MM/YYYY) into ISO YYYY-MM-DD, or returns null if invalid.
 */
export function parseDDMMYYYYToIso(displayStr: string): string | null {
  const cleaned = displayStr.trim().replace(/\//g, "-");
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(cleaned);
  if (!match) return null;
  const dd = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  const yyyy = parseInt(match[3], 10);
  if (yyyy < 1900 || yyyy > 2100 || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return null;
  }
  const dt = new Date(yyyy, mm - 1, dd, 12, 0, 0);
  if (
    dt.getFullYear() !== yyyy ||
    dt.getMonth() !== mm - 1 ||
    dt.getDate() !== dd
  ) {
    return null;
  }
  return `${String(yyyy).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

