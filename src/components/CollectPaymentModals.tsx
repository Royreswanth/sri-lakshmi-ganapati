import React from "react";
import { Borrower, Language, PaymentMethod } from "../types";
import { formatCurrency } from "../utils/dateUtils";
import { validateSplitPayment } from "../utils/financeUtils";

interface CollectPayMethodModalProps {
  borrower: Borrower;
  lang: Language;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  splitModeOpen: boolean;
  setSplitModeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  splitCashInput: string;
  setSplitCashInput: (val: string) => void;
  splitDigitalInput: string;
  setSplitDigitalInput: (val: string) => void;
  onConfirm: (method: PaymentMethod, split?: { cashAmt: number; digitalAmt: number }) => void;
  onClose: () => void;
}

export const CollectPayMethodModal: React.FC<CollectPayMethodModalProps> = ({
  borrower,
  lang,
  dialogRef,
  splitModeOpen,
  setSplitModeOpen,
  splitCashInput,
  setSplitCashInput,
  splitDigitalInput,
  setSplitDigitalInput,
  onConfirm,
  onClose,
}) => {
  const due = borrower.weeklyDue;
  const cNum = parseInt(splitCashInput, 10) || 0;
  const dNum = parseInt(splitDigitalInput, 10) || 0;
  const splitCheck = validateSplitPayment(due, cNum, dNum);

  return (
    <div
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={lang === "te" ? "చెల్లింపు విధానం" : "Payment Method"}
        tabIndex={-1}
        className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-3 outline-none"
      >
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
          💳 {lang === "te" ? "చెల్లింపు విధానం" : "Payment Method"}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-2 tabular-nums">
          {borrower.name} · {formatCurrency(borrower.weeklyDue)}
        </p>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onConfirm("cash")}
            className="w-full min-h-[48px] p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-bold text-sm flex items-center justify-between cursor-pointer hover:bg-emerald-100 dark:hover:bg-emerald-950/60"
          >
            <span className="flex items-center gap-2">
              💵 {lang === "te" ? "చేతిలో నగదు (Cash)" : "Cash in Hand"}
            </span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
              {lang === "te" ? "తక్షణమే" : "Instant"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onConfirm("phonepe")}
            className="w-full min-h-[48px] p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-200 font-bold text-sm flex items-center justify-between cursor-pointer hover:bg-purple-100 dark:hover:bg-purple-950/60"
          >
            <span className="flex items-center gap-2">📱 PhonePe UPI</span>
            <span className="text-xs text-purple-700 dark:text-purple-400 font-semibold">
              {lang === "te" ? "డిజిటల్" : "Digital"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onConfirm("online")}
            className="w-full min-h-[48px] p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 font-bold text-sm flex items-center justify-between cursor-pointer hover:bg-blue-100 dark:hover:bg-blue-950/60"
          >
            <span className="flex items-center gap-2">
              🌐 {lang === "te" ? "బ్యాంక్ / ఇతర UPI" : "Bank / Other UPI"}
            </span>
            <span className="text-xs text-blue-800 dark:text-blue-400 font-semibold">
              {lang === "te" ? "ట్రాన్స్‌ఫర్" : "Transfer"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSplitModeOpen((prev) => !prev)}
            className="w-full min-h-[48px] p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-bold text-sm flex items-center justify-between cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-950/60"
          >
            <span className="flex items-center gap-2">
              ⚖️ {lang === "te" ? "స్ప్లిట్: నగదు + PhonePe" : "Split: Cash + PhonePe"}
            </span>
            <span className="text-xs text-amber-700 dark:text-amber-400 font-semibold">
              {splitModeOpen ? "▲" : "▼"}
            </span>
          </button>

          {splitModeOpen && (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800/60 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {lang === "te" ? "నగదు (₹)" : "Cash (₹)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={due}
                    value={splitCashInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setSplitCashInput(raw);
                      const num = Math.max(0, Math.min(due, parseInt(raw, 10) || 0));
                      setSplitDigitalInput(String(due - num));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    PhonePe (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={due}
                    value={splitDigitalInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setSplitDigitalInput(raw);
                      const num = Math.max(0, Math.min(due, parseInt(raw, 10) || 0));
                      setSplitCashInput(String(due - num));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold tabular-nums text-purple-700 dark:text-purple-400 outline-none focus:border-purple-500"
                  />
                </div>
              </div>
              {!splitCheck.ok && (
                <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                  {lang === "te" ? splitCheck.errorTe : splitCheck.errorEn}
                </p>
              )}
              <button
                type="button"
                disabled={!splitCheck.ok}
                onClick={() => onConfirm("split", { cashAmt: cNum, digitalAmt: dNum })}
                className="w-full min-h-[42px] py-2 rounded-xl bg-amber-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:cursor-not-allowed"
              >
                {lang === "te"
                  ? `స్ప్లిట్ సేవ్ (నగదు ₹${cNum} + PhonePe ₹${dNum})`
                  : `Confirm Split (₹${cNum} + ₹${dNum})`}
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 mt-2 cursor-pointer"
        >
          {lang === "te" ? "రద్దు" : "Cancel"}
        </button>
      </div>
    </div>
  );
};

interface CollectShortPaymentModalProps {
  borrower: Borrower;
  lang: Language;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  shortAmt: string;
  setShortAmt: (val: string) => void;
  shortNote: string;
  setShortNote: (val: string) => void;
  onSave: () => void;
  onClose: () => void;
}

export const CollectShortPaymentModal: React.FC<CollectShortPaymentModalProps> = ({
  borrower,
  lang,
  dialogRef,
  shortAmt,
  setShortAmt,
  shortNote,
  setShortNote,
  onSave,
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
      aria-label={lang === "te" ? "తక్కువ వాయిదా (Short)" : "Short Payment"}
      tabIndex={-1}
      className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-3 outline-none"
    >
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
        ⚡ {lang === "te" ? "తక్కువ వాయిదా (Short)" : "Short Payment"}
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        {borrower.name} · {lang === "te" ? "వాయిదా:" : "Due:"} {formatCurrency(borrower.weeklyDue)}
      </p>
      <div>
        <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
          {lang === "te" ? "నేడు చెల్లించిన మొత్తం (₹) *" : "Amount Paid Today (₹) *"}
        </label>
        <input
          type="number"
          required
          placeholder={`${lang === "te" ? "గరిష్టం" : "Max"} ₹${borrower.weeklyDue}`}
          value={shortAmt}
          onChange={(e) => setShortAmt(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm outline-none font-bold text-amber-700 dark:text-amber-400 tabular-nums focus:border-amber-500"
        />
      </div>
      <div>
        <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
          {lang === "te" ? "గమనిక" : "Note"}
        </label>
        <input
          type="text"
          placeholder={lang === "te" ? "ఉదా. మిగతా బాకీ వచ్చే వారం" : "e.g. Balance next week"}
          value={shortNote}
          onChange={(e) => setShortNote(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm outline-none font-bold focus:border-blue-500"
        />
      </div>
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
        >
          {lang === "te" ? "రద్దు" : "Cancel"}
        </button>
        <button
          type="button"
          onClick={onSave}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md cursor-pointer"
        >
          {lang === "te" ? "తక్కువ సేవ్ చేయి" : "Save Short"}
        </button>
      </div>
    </div>
  </div>
);

interface CollectExtraPaymentModalProps {
  borrower: Borrower;
  lang: Language;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  extraAmt: string;
  setExtraAmt: (val: string) => void;
  extraNote: string;
  setExtraNote: (val: string) => void;
  onSave: () => void;
  onClose: () => void;
}

export const CollectExtraPaymentModal: React.FC<CollectExtraPaymentModalProps> = ({
  borrower,
  lang,
  dialogRef,
  extraAmt,
  setExtraAmt,
  extraNote,
  setExtraNote,
  onSave,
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
      aria-label={lang === "te" ? "అదనపు చెల్లింపు" : "Extra Payment"}
      tabIndex={-1}
      className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-3 outline-none"
    >
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
        ➕ {lang === "te" ? "అదనపు చెల్లింపు" : "Extra Payment"}
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        {borrower.name} · {lang === "te" ? "వాయిదా:" : "Weekly EMI:"} {formatCurrency(borrower.weeklyDue)}
      </p>
      <div>
        <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
          {lang === "te" ? "అదనంగా చెల్లించిన మొత్తం (₹) *" : "Extra Amount Paid (₹) *"}
        </label>
        <input
          type="number"
          required
          placeholder={lang === "te" ? "ఉదా. 500" : "e.g. 500"}
          value={extraAmt}
          onChange={(e) => setExtraAmt(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm outline-none font-bold text-blue-700 dark:text-blue-400 tabular-nums focus:border-blue-500"
        />
      </div>
      <div>
        <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
          {lang === "te" ? "గమనిక (ఐచ్ఛికం)" : "Note (optional)"}
        </label>
        <input
          type="text"
          placeholder={lang === "te" ? "ఉదా. ముందు వాయిదా కలిపి" : "e.g. paid advance EMI"}
          value={extraNote}
          onChange={(e) => setExtraNote(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm outline-none font-bold focus:border-blue-500"
        />
      </div>
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
        >
          {lang === "te" ? "రద్దు" : "Cancel"}
        </button>
        <button
          type="button"
          onClick={onSave}
          className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#1E3A8A] text-white text-xs font-bold shadow-md hover:bg-blue-900 cursor-pointer"
        >
          {lang === "te" ? "అదనపు సేవ్ చేయి" : "Save Extra"}
        </button>
      </div>
    </div>
  </div>
);
