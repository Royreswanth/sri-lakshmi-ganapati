import React from "react";
import { Language } from "../types";
import { formatCurrency } from "../utils/dateUtils";
import { reconcileAgentCashCount } from "../utils/financeUtils";

interface CollectCashCloseModalProps {
  lang: Language;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  totalCollected: number;
  totalExpected: number;
  sheetCashTotal: number;
  sheetDigitalTotal: number;
  countedCashInput: string;
  setCountedCashInput: (val: string) => void;
  paidCount: number;
  shortCount: number;
  skipCount: number;
  extraCount: number;
  onFinish: () => void;
  onClose: () => void;
}

export const CollectCashCloseModal: React.FC<CollectCashCloseModalProps> = ({
  lang,
  dialogRef,
  totalCollected,
  totalExpected,
  sheetCashTotal,
  sheetDigitalTotal,
  countedCashInput,
  setCountedCashInput,
  paidCount,
  shortCount,
  skipCount,
  extraCount,
  onFinish,
  onClose,
}) => (
  <div
    className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={lang === "te" ? "వసూలు సారాంశం & ముగింపు" : "Collection Summary & Close"}
      tabIndex={-1}
      className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-3 outline-none"
    >
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
        💰 {lang === "te" ? "వసూలు సారాంశం & ముగింపు" : "Collection Summary & Close"}
      </h3>

      <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-3.5 rounded-xl space-y-2 text-xs tabular-nums">
        <div className="flex justify-between items-center">
          <span className="text-slate-600 dark:text-slate-400 font-semibold">
            {lang === "te" ? "నేటి వసూలు:" : "Collected Today:"}
          </span>
          <span className="font-black text-emerald-700 dark:text-emerald-400 text-sm">
            {formatCurrency(totalCollected)}
          </span>
        </div>
        <div className="flex justify-between items-center text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">
            {lang === "te" ? "నగదు (Cash):" : "Cash in Bag:"}
          </span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400">
            {formatCurrency(sheetCashTotal)}
          </span>
        </div>
        <div className="flex justify-between items-center text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">
            {lang === "te" ? "PhonePe / ఆన్‌లైన్:" : "PhonePe / Digital:"}
          </span>
          <span className="font-bold text-purple-700 dark:text-purple-400">
            {formatCurrency(sheetDigitalTotal)}
          </span>
        </div>
        <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-800">
          <span className="text-slate-600 dark:text-slate-400 font-semibold">
            {lang === "te" ? "లక్ష్యం:" : "Expected Target:"}
          </span>
          <span className="font-bold text-slate-900 dark:text-slate-100">
            {formatCurrency(totalExpected)}
          </span>
        </div>
        {totalExpected > totalCollected && (
          <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-800">
            <span className="text-red-600 dark:text-red-400 font-bold">
              {lang === "te" ? "తరుగు బ్యాలెన్స్:" : "Shortfall:"}
            </span>
            <span className="font-black text-red-600 dark:text-red-400">
              -{formatCurrency(totalExpected - totalCollected)}
            </span>
          </div>
        )}
      </div>

      {/* Physical Cash Count Reconciliation */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
          {lang === "te"
            ? "బ్యాగ్‌లో లెక్కించిన నగదు (₹) — ఐచ్ఛికం"
            : "Physical Cash Counted (₹) — optional"}
        </label>
        <input
          type="number"
          min={0}
          value={countedCashInput}
          onChange={(e) => setCountedCashInput(e.target.value)}
          placeholder={String(sheetCashTotal)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
        />
        {countedCashInput.trim() !== "" &&
          (() => {
            const recon = reconcileAgentCashCount({
              expectedCash: sheetCashTotal,
              countedCash: Math.max(0, Math.round(Number(countedCashInput) || 0)),
            });
            return (
              <p
                className={`text-[11px] font-bold tabular-nums ${
                  recon.status === "matched"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : recon.status === "shortage"
                    ? "text-red-600 dark:text-red-400"
                    : "text-blue-700 dark:text-blue-400"
                }`}
              >
                {recon.status === "matched"
                  ? lang === "te"
                    ? "✓ నగదు సరిగ్గా సరిపోయింది"
                    : "✓ Cash matches exactly"
                  : recon.status === "shortage"
                  ? lang === "te"
                    ? `⚠ నగదు తరుగు: ${formatCurrency(recon.shortage)}`
                    : `⚠ Cash shortage: -${formatCurrency(recon.shortage)}`
                  : lang === "te"
                  ? `+ అదనపు నగదు: ${formatCurrency(recon.excess)}`
                  : `+ Cash surplus: +${formatCurrency(recon.excess)}`}
              </p>
            );
          })()}
      </div>

      <div className="flex items-center justify-between px-1 text-[11px] font-bold tabular-nums">
        <span className="text-emerald-700 dark:text-emerald-400">
          ✅ {paidCount} {lang === "te" ? "చెల్లింపు" : "Paid"}
        </span>
        <span className="text-amber-700 dark:text-amber-400">
          ⚡ {shortCount} {lang === "te" ? "తక్కువ" : "Short"}
        </span>
        <span className="text-red-700 dark:text-red-400">
          ❌ {skipCount} {lang === "te" ? "దాటవేత" : "Skip"}
        </span>
        <span className="text-blue-700 dark:text-blue-400">
          ➕ {extraCount} {lang === "te" ? "అదనపు" : "Extra"}
        </span>
      </div>

      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
        >
          {lang === "te" ? "వెనుకకు" : "Back"}
        </button>
        <button
          type="button"
          onClick={onFinish}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-bold shadow-md hover:bg-blue-900 cursor-pointer"
        >
          {lang === "te" ? "ముగించి లాక్ చేయి 🔒" : "Finalize & Lock 🔒"}
        </button>
      </div>
    </div>
  </div>
);

interface CollectReopenModalProps {
  lang: Language;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  reopenReason: string;
  setReopenReason: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const CollectReopenModal: React.FC<CollectReopenModalProps> = ({
  lang,
  dialogRef,
  reopenReason,
  setReopenReason,
  onSubmit,
  onClose,
}) => (
  <div
    className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-50 flex items-center justify-center p-4"
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={lang === "te" ? "షీట్ రీ-ఓపెన్ చేయండి" : "Reopen Locked Sheet"}
      tabIndex={-1}
      className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-sm rounded-3xl p-5 shadow-2xl space-y-3 outline-none"
    >
      <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
        🔓 {lang === "te" ? "లాక్ చేసిన షీట్ రీ-ఓపెన్ చేయండి" : "Reopen Closed Sheet"}
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {lang === "te"
          ? "సవరణ కోసం షీట్‌ను తిరిగి తెరవడానికి కారణం నమోదు చేయండి."
          : "Enter a reason for reopening this finalized sheet (saved in the record)."}
      </p>
      <form onSubmit={onSubmit} className="space-y-3">
        <input
          type="text"
          required
          value={reopenReason}
          onChange={(e) => setReopenReason(e.target.value)}
          placeholder={
            lang === "te"
              ? "ఉదా. ఆలస్య PhonePe వచ్చింది"
              : "e.g. Late PhonePe payment received"
          }
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-amber-500"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            {lang === "te" ? "రద్దు" : "Cancel"}
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
          >
            {lang === "te" ? "అవును, రీ-ఓపెన్" : "Confirm Reopen"}
          </button>
        </div>
      </form>
    </div>
  </div>
);
