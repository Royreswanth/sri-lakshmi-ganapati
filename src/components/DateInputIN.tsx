import React, { useEffect, useMemo, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Language } from "../types";
import {
  DAYS_EN,
  DAYS_TE,
  MONTHS_EN,
  MONTHS_TE,
  autoFormatDDMMYYYYInput,
  formatIsoToDDMMYYYY,
  getTodayStr,
  parseDDMMYYYYToIso,
} from "../utils/dateUtils";

interface DateInputINProps {
  value: string; // ISO YYYY-MM-DD
  onChange: (isoDate: string) => void;
  lang?: Language;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Locale-independent Indian Date Input (always DD-MM-YYYY) with an integrated
 * in-app calendar picker so Android US-locale phones never show mm/dd/yyyy.
 */
export const DateInputIN: React.FC<DateInputINProps> = ({
  value,
  onChange,
  lang = "en",
  ariaLabel = "Date in DD-MM-YYYY format",
  className = "",
  compact = false,
}) => {
  const [text, setText] = useState<string>(() => formatIsoToDDMMYYYY(value));
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setText(formatIsoToDDMMYYYY(value));
  }, [value]);

  const activeIso = value || getTodayStr();
  const initialYm = useMemo(() => {
    const [y, m] = activeIso.split("-").map(Number);
    return { year: y || new Date().getFullYear(), month: (m || 1) - 1 };
  }, [activeIso]);

  const [viewYear, setViewYear] = useState<number>(initialYm.year);
  const [viewMonth, setViewMonth] = useState<number>(initialYm.month);

  const openPicker = () => {
    const [y, m] = (value || getTodayStr()).split("-").map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setPickerOpen(true);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow direct ISO paste or DD-MM-YYYY typing
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
      const iso = raw.trim();
      setText(formatIsoToDDMMYYYY(iso));
      onChange(iso);
      return;
    }
    const formatted = autoFormatDDMMYYYYInput(raw);
    setText(formatted);
    if (formatted.length === 10) {
      const parsed = parseDDMMYYYYToIso(formatted);
      if (parsed) {
        onChange(parsed);
      }
    }
  };

  const handleBlur = () => {
    const parsed = parseDDMMYYYYToIso(text);
    if (parsed) {
      setText(formatIsoToDDMMYYYY(parsed));
      if (parsed !== value) onChange(parsed);
    } else {
      setText(formatIsoToDDMMYYYY(value));
    }
  };

  const todayIso = getTodayStr();
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (number | null)[] = useMemo(() => {
    const arr: (number | null)[] = [];
    for (let i = 0; i < firstDayOfMonth; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(d);
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [firstDayOfMonth, daysInMonth]);

  const weekdayHeaders =
    lang === "te"
      ? ["ఆది", "సోమ", "మంగ", "బుధ", "గురు", "శుక్ర", "శని"]
      : DAYS_EN.map((d) => d.slice(0, 3));
  const monthName = lang === "te" ? MONTHS_TE[viewMonth] : MONTHS_EN[viewMonth];

  const selectIso = (iso: string) => {
    onChange(iso);
    setText(formatIsoToDDMMYYYY(iso));
    setPickerOpen(false);
  };

  return (
    <>
      <div
        className={`flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus-within:border-blue-500 transition-colors ${
          compact ? "px-2 py-1.5" : "px-2.5 py-2"
        } ${className}`}
      >
        <input
          type="text"
          inputMode="numeric"
          maxLength={10}
          aria-label={ariaLabel}
          placeholder="dd-mm-yyyy"
          value={text}
          onChange={handleTextChange}
          onBlur={handleBlur}
          className="w-full min-w-0 bg-transparent text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-bold tabular-nums outline-none placeholder:text-slate-400"
        />
        <button
          type="button"
          onClick={openPicker}
          aria-label={`Open calendar picker for ${ariaLabel}`}
          className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 cursor-pointer hover:bg-blue-100"
        >
          <Calendar className="w-3.5 h-3.5" />
        </button>
      </div>

      {pickerOpen && (
        <div
          className="fixed inset-0 bg-black/65 backdrop-blur-xs z-[90] flex items-center justify-center p-4 animate-in fade-in"
          onClick={(e) => e.target === e.currentTarget && setPickerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Pick Date"
        >
          <div className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-xs rounded-3xl p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{lang === "te" ? "తేదీ ఎంచుకోండి" : "Select Date"}</span>
                <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                  ({formatIsoToDDMMYYYY(activeIso)})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close date picker"
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (viewMonth === 0) {
                    setViewYear((y) => y - 1);
                    setViewMonth(11);
                  } else {
                    setViewMonth((m) => m - 1);
                  }
                }}
                aria-label="Previous month"
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-black text-slate-900 dark:text-white">
                {monthName} {viewYear}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (viewMonth === 11) {
                    setViewYear((y) => y + 1);
                    setViewMonth(0);
                  } else {
                    setViewMonth((m) => m + 1);
                  }
                }}
                aria-label="Next month"
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {weekdayHeaders.map((w, idx) => (
                <div key={idx}>{w}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((dayNum, idx) => {
                if (!dayNum) return <div key={`e-${idx}`} className="h-9" />;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                  dayNum
                ).padStart(2, "0")}`;
                const isSelected = iso === activeIso;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => selectIso(iso)}
                    className={`h-9 rounded-xl text-xs font-bold tabular-nums cursor-pointer transition-all ${
                      isSelected
                        ? "bg-[#1E3A8A] text-white shadow-xs"
                        : isToday
                        ? "bg-blue-50 dark:bg-blue-950/50 border border-blue-400 text-blue-800 dark:text-blue-200"
                        : "bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-700"
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => selectIso(todayIso)}
                className="flex-1 min-h-[38px] rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-extrabold cursor-pointer"
              >
                {lang === "te" ? "ఈరోజు (Today)" : "Today"}
              </button>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="flex-1 min-h-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
              >
                {lang === "te" ? "మూసివేయండి" : "Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
