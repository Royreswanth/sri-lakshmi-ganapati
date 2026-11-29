import React, { useMemo, useState } from "react";
import { ArrowLeft, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import type { Borrower, Language } from "../types";
import {
  DAYS_EN,
  DAYS_TE,
  MONTHS_EN,
  MONTHS_TE,
  formatCurrency,
  formatDateIN,
  getTodayStr,
} from "../utils/dateUtils";
import {
  buildLoanCompletedWeeksSummary,
  calculateRemainingBalance,
  getBorrowerSkippedCount,
  getFrequencyShortPrefix,
  type CompletedWeekItem,
} from "../utils/financeUtils";

interface BorrowerCalendarModalProps {
  borrower: Borrower;
  villageName?: string;
  lang: Language;
  onClose: () => void;
}

export const BorrowerCalendarModal: React.FC<BorrowerCalendarModalProps> = ({
  borrower,
  villageName,
  lang,
  onClose,
}) => {
  const todayStr = getTodayStr();
  const summary = useMemo(
    () => buildLoanCompletedWeeksSummary(borrower, todayStr),
    [borrower, todayStr]
  );
  const skippedCount = getBorrowerSkippedCount(borrower);
  const remaining = calculateRemainingBalance(borrower);
  const freqPrefix = getFrequencyShortPrefix(borrower.repaymentFreq);

  const initialYm = useMemo(() => {
    const anchor = todayStr || summary.startDate;
    const [y, m] = anchor.split("-").map(Number);
    return { year: y || new Date().getFullYear(), month: (m || 1) - 1 };
  }, [todayStr, summary.startDate]);

  const [viewYear, setViewYear] = useState<number>(initialYm.year);
  const [viewMonth, setViewMonth] = useState<number>(initialYm.month);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (summary.items.some((it) => it.date === todayStr)) return todayStr;
    return summary.startDate;
  });

  // Map YYYY-MM-DD -> scheduled/recorded installment items
  const itemsByDate = useMemo(() => {
    const map: Record<string, CompletedWeekItem[]> = {};
    for (const item of summary.items) {
      if (!item.date) continue;
      if (!map[item.date]) map[item.date] = [];
      map[item.date].push(item);
    }
    return map;
  }, [summary.items]);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const calendarCells: (number | null)[] = useMemo(() => {
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [firstDayOfMonth, daysInMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToIsoDate = (iso: string) => {
    if (!iso) return;
    const [y, m] = iso.split("-").map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
      setSelectedDate(iso);
    }
  };

  const monthName = lang === "te" ? MONTHS_TE[viewMonth] : MONTHS_EN[viewMonth];
  const weekdayHeaders = (lang === "te" ? DAYS_TE : DAYS_EN).map((d) =>
    lang === "te" ? d.slice(0, 3) : d.slice(0, 3)
  );

  const selectedItems = itemsByDate[selectedDate] || [];
  const isSelectedStartDate = selectedDate === summary.startDate;

  const statusLabel = (item: CompletedWeekItem) => {
    if (item.status === "completed_pre") return lang === "te" ? "పాత చెల్లింపు (Paid)" : "Paid (Pre-App)";
    if (item.status === "paid") return lang === "te" ? "చెల్లించారు (Paid)" : "Paid";
    if (item.status === "extra") return lang === "te" ? "అదనపు (Extra)" : "Extra Paid";
    if (item.status === "settled") return lang === "te" ? "సెటిల్డ్ (Settled)" : "Settled";
    if (item.status === "short") return lang === "te" ? "తక్కువ (Short)" : "Short Payment";
    if (item.status === "skip") return lang === "te" ? "దాటవేశారు (Skipped)" : "Skipped";
    if (item.status === "due_today") return lang === "te" ? "నేటి వాయిదా" : "Due Today";
    if (item.status === "overdue") return lang === "te" ? "గడువు దాటినది" : "Scheduled (Past)";
    return lang === "te" ? "రాబోయే వాయిదా" : "Upcoming Due";
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`${borrower.name} loan calendar`}
    >
      <div className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 shadow-2xl max-h-[92vh] overflow-y-auto space-y-3.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close calendar"
              className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">
                  {borrower.seqNo ? `#${borrower.seqNo} ` : ""}
                  {borrower.name}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {villageName ? `${villageName} · ` : ""}
                {lang === "te" ? "రుణం ప్రారంభం:" : "Start:"} {formatDateIN(summary.startDate, lang)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => jumpToIsoDate(summary.startDate)}
            className="px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-[10px] font-extrabold cursor-pointer shrink-0 hover:bg-blue-100"
            title={lang === "te" ? "ప్రారంభ తేదీకి వెళ్ళండి" : "Jump to Start Date"}
          >
            🏁 {lang === "te" ? "ప్రారంభం" : "Start Date"}
          </button>
        </div>

        {/* Quick Stats Strip */}
        <div className="grid grid-cols-4 gap-1.5 text-center tabular-nums">
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
            <span className="text-[9px] font-bold uppercase text-slate-500 block">
              {lang === "te" ? "వారాలు" : "Progress"}
            </span>
            <span className="text-xs font-black text-blue-800 dark:text-blue-300">
              {freqPrefix} {borrower.weeksPaid}/{borrower.durationWeeks || 12}
            </span>
          </div>
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
            <span className="text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-400 block">
              {lang === "te" ? "చెల్లింపు" : "Paid"}
            </span>
            <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
              {borrower.weeksPaid}
            </span>
          </div>
          <div
            className={`p-2 rounded-xl border ${
              skippedCount > 0
                ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800"
                : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800"
            }`}
          >
            <span
              className={`text-[9px] font-bold uppercase block ${
                skippedCount > 0 ? "text-rose-700 dark:text-rose-400" : "text-slate-500"
              }`}
            >
              {lang === "te" ? "దాటవేతలు" : "Skipped"}
            </span>
            <span
              className={`text-xs font-black ${
                skippedCount > 0
                  ? "text-rose-700 dark:text-rose-300"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {skippedCount}
            </span>
          </div>
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
            <span className="text-[9px] font-bold uppercase text-slate-500 block">
              {lang === "te" ? "బాకీ" : "Balance"}
            </span>
            <span className="text-xs font-black text-slate-900 dark:text-white">
              {formatCurrency(remaining)}
            </span>
          </div>
        </div>

        {/* Month Navigation & Calendar Grid */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-sm font-black text-slate-900 dark:text-white">
              {monthName} {viewYear}
            </div>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 dark:text-slate-400">
            {weekdayHeaders.map((w, idx) => (
              <div key={idx} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((dayNum, idx) => {
              if (!dayNum) return <div key={`empty-${idx}`} className="h-10" />;

              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                dayNum
              ).padStart(2, "0")}`;
              const dayItems = itemsByDate[iso] || [];
              const primaryItem = dayItems[dayItems.length - 1];
              const isStart = iso === summary.startDate;
              const isToday = iso === todayStr;
              const isSelected = iso === selectedDate;

              let tileClass =
                "bg-white dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200";
              let badgeSymbol = "";

              if (primaryItem) {
                if (
                  primaryItem.status === "completed_pre" ||
                  primaryItem.status === "paid" ||
                  primaryItem.status === "extra" ||
                  primaryItem.status === "settled"
                ) {
                  tileClass =
                    "bg-emerald-100 dark:bg-emerald-950/70 border-emerald-500 text-emerald-900 dark:text-emerald-200";
                  badgeSymbol = primaryItem.status === "extra" ? "+" : "✓";
                } else if (primaryItem.status === "skip") {
                  tileClass =
                    "bg-rose-100 dark:bg-rose-950/70 border-rose-500 text-rose-900 dark:text-rose-200";
                  badgeSymbol = "✕";
                } else if (primaryItem.status === "short") {
                  tileClass =
                    "bg-amber-100 dark:bg-amber-950/70 border-amber-500 text-amber-900 dark:text-amber-200";
                  badgeSymbol = "⚡";
                } else if (primaryItem.status === "due_today") {
                  tileClass =
                    "bg-blue-100 dark:bg-blue-950/70 border-blue-500 text-blue-900 dark:text-blue-200";
                  badgeSymbol = "•";
                } else if (primaryItem.status === "overdue") {
                  tileClass =
                    "bg-orange-50 dark:bg-orange-950/50 border-orange-400 border-dashed text-orange-900 dark:text-orange-200";
                  badgeSymbol = "!";
                } else {
                  tileClass =
                    "bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200";
                  badgeSymbol = "•";
                }
              }

              if (isStart && !primaryItem) {
                tileClass =
                  "bg-blue-600 border-blue-700 text-white shadow-xs";
                badgeSymbol = "★";
              }

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  aria-label={`${formatDateIN(iso, lang)}${
                    isStart ? " Loan Start" : ""
                  }${primaryItem ? ` ${primaryItem.status}` : ""}`}
                  className={`h-10 rounded-xl border flex flex-col items-center justify-center relative text-xs font-bold tabular-nums cursor-pointer transition-all ${tileClass} ${
                    isSelected ? "ring-2 ring-slate-900 dark:ring-white ring-offset-1" : ""
                  } ${isToday && !isSelected ? "ring-1 ring-blue-500" : ""}`}
                >
                  <span className="leading-none">{dayNum}</span>
                  {(badgeSymbol || isStart) && (
                    <span className="text-[9px] leading-none font-black mt-0.5">
                      {isStart && primaryItem ? `★${badgeSymbol}` : badgeSymbol}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 border-t border-slate-200 dark:border-slate-800 text-[10px] font-bold">
            <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-300">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
              {lang === "te" ? "ప్రారంభం" : "Start"}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              {lang === "te" ? "చెల్లింపు" : "Paid"}
            </span>
            <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              {lang === "te" ? "దాటవేత" : "Skipped"}
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              {lang === "te" ? "తక్కువ" : "Short"}
            </span>
            <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 inline-block" />
              {lang === "te" ? "రాబోయేవి" : "Upcoming"}
            </span>
          </div>
        </div>

        {/* Selected Date Detail Box */}
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
          <div className="flex items-center justify-between font-extrabold text-slate-900 dark:text-white">
            <span>📅 {formatDateIN(selectedDate, lang)}</span>
            {isSelectedStartDate && (
              <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 text-[10px] font-black">
                ★ {lang === "te" ? "రుణం ఇచ్చిన తేదీ" : "Loan Start Date"}
              </span>
            )}
          </div>

          {selectedItems.length > 0 ? (
            selectedItems.map((it) => (
              <div
                key={`${it.periodNumber}_${it.date}`}
                className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800 tabular-nums"
              >
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    {freqPrefix} {it.periodNumber} · {statusLabel(it)}
                  </div>
                  {it.note && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {it.note}
                    </div>
                  )}
                </div>
                <div className="font-black text-slate-900 dark:text-white">
                  {it.status === "skip"
                    ? "₹0"
                    : it.amtPaid > 0
                    ? formatCurrency(it.amtPaid)
                    : formatCurrency(borrower.weeklyDue)}
                </div>
              </div>
            ))
          ) : isSelectedStartDate ? (
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {lang === "te"
                ? `అసలు ${formatCurrency(borrower.loanAmt)} ఇవ్వబడింది. మొదటి వాయిదా వచ్చే వారం నుండి ప్రారంభమవుతుంది.`
                : `Loan of ${formatCurrency(borrower.loanAmt)} issued. First installment starts next ${
                    borrower.repaymentFreq === "daily"
                      ? "day"
                      : borrower.repaymentFreq === "monthly"
                      ? "month"
                      : "week"
                  }.`}
            </p>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === "te"
                ? "ఈ తేదీకి వాయిదా షెడ్యూల్ లేదు."
                : "No scheduled installment on this date."}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
        >
          {lang === "te" ? "మూసివేయండి" : "Close Calendar"}
        </button>
      </div>
    </div>
  );
};
