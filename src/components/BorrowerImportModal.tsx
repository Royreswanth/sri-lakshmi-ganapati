import React, { useMemo, useRef, useState } from "react";
import {
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  X,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import type { Borrower, DayOfWeek, Language, Village } from "../types";
import { ALL_DAYS_MON_FIRST, translateDayName } from "../utils/dateUtils";
import {
  IMPORT_FIELD_LABELS,
  type ImportColumnMapping,
  type ImportFieldKey,
  applyBorrowerImportPlan,
  autoMapImportHeaders,
  buildBorrowerImportPlan,
  buildSampleImportCsv,
  parseCsvText,
} from "../utils/borrowerImport";
import { useDialogA11y } from "../hooks/useDialogA11y";

interface BorrowerImportModalProps {
  open: boolean;
  onClose: () => void;
  existingData: { villages: Village[]; borrowers: Record<string, Borrower[]> };
  onImportComplete: (nextData: {
    villages: Village[];
    borrowers: Record<string, Borrower[]>;
  }) => void;
  defaultDay?: DayOfWeek;
  lang: Language;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

export const BorrowerImportModal: React.FC<BorrowerImportModalProps> = ({
  open,
  onClose,
  existingData,
  onImportComplete,
  defaultDay = "Monday",
  lang,
  showToast,
}) => {
  const [step, setStep] = useState<"upload" | "map" | "preview">("upload");
  const [rawText, setRawText] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ImportColumnMapping>({});
  const [fallbackVillage, setFallbackVillage] = useState(
    existingData.villages[0]?.name || ""
  );
  const [newVillageDay, setNewVillageDay] = useState<DayOfWeek>(defaultDay);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dialogRef = useDialogA11y({ open, onClose });

  const plan = useMemo(() => {
    if (step !== "preview") return null;
    return buildBorrowerImportPlan({
      rows,
      mapping,
      existingData,
      fallbackVillageName: fallbackVillage,
    });
  }, [step, rows, mapping, existingData, fallbackVillage]);

  if (!open) return null;

  const handleDownloadTemplate = () => {
    const csv = buildSampleImportCsv(lang);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      lang === "te"
        ? "LineBookPro_Borrowers_Telugu_Template.csv"
        : "LineBookPro_Borrowers_Template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(
      lang === "te" ? "నమూనా CSV డౌన్‌లోడ్ అయింది ✓" : "Sample CSV template downloaded ✓",
      "success"
    );
  };

  const loadCsvContent = (text: string) => {
    const parsed = parseCsvText(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      showToast(
        lang === "te"
          ? "సరైన CSV డేటా కనిపించలేదు (హెడర్ + కనీసం 1 రో ఉండాలి)"
          : "No valid CSV rows found (need header + at least 1 row)",
        "error"
      );
      return;
    }
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    setMapping(autoMapImportHeaders(parsed.headers));
    setStep("map");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      setRawText(content);
      loadCsvContent(content);
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  };

  const handleSetMapping = (key: ImportFieldKey, value: string) => {
    setMapping((prev) => {
      const next = { ...prev };
      if (value === "") {
        delete next[key];
      } else {
        next[key] = parseInt(value, 10);
      }
      return next;
    });
  };

  const handleConfirmImport = () => {
    if (!plan) return;
    const result = applyBorrowerImportPlan({
      existingData,
      plan,
      defaultDay: newVillageDay,
      skipDuplicates,
    });
    if (result.addedBorrowers === 0) {
      showToast(
        lang === "te" ? "దిగుమతి చేయడానికి సరైన ఖాతాదారులు లేరు" : "No valid borrowers to import",
        "info"
      );
      return;
    }
    onImportComplete(result.nextData);
    showToast(
      lang === "te"
        ? `${result.addedBorrowers} ఖాతాదారులు${result.addedVillages > 0 ? `, ${result.addedVillages} కొత్త గ్రామాలు` : ""} చేర్చబడ్డారు ✓`
        : `Imported ${result.addedBorrowers} borrower${result.addedBorrowers > 1 ? "s" : ""}${result.addedVillages > 0 ? ` and ${result.addedVillages} new village${result.addedVillages > 1 ? "s" : ""}` : ""} ✓`,
      "success"
    );
    setStep("upload");
    setRawText("");
    setHeaders([]);
    setRows([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={
          lang === "te"
            ? "CSV / Excel ఖాతాదారుల దిగుమతి"
            : "Import Borrowers (CSV / Excel)"
        }
        tabIndex={-1}
        className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4 outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {lang === "te"
                  ? "CSV / Excel దిగుమతి విజార్డ్"
                  : "CSV / Excel Import Wizard"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {step === "upload"
                  ? lang === "te"
                    ? "దశ 1 / 3 · ఫైల్ అప్‌లోడ్ లేదా పేస్ట్"
                    : "Step 1 / 3 · Upload or paste CSV"
                  : step === "map"
                  ? lang === "te"
                    ? "దశ 2 / 3 · కాలమ్ మ్యాపింగ్ (తెలుగు / EN)"
                    : "Step 2 / 3 · Match Columns (TE / EN)"
                  : lang === "te"
                  ? "దశ 3 / 3 · ప్రివ్యూ & డూప్లికేట్ చెక్"
                  : "Step 3 / 3 · Preview & Deduplicate"}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={lang === "te" ? "మూసివేయి" : "Close"}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Upload / Paste */}
        {step === "upload" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {lang === "te"
                  ? "తెలుగు నమూనా CSV టెంప్లేట్ డౌన్‌లోడ్"
                  : "Download Sample CSV Template"}
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[76px] p-4 rounded-2xl border-2 border-dashed border-emerald-400/70 bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            >
              <Upload className="w-5 h-5" />
              <span>
                {lang === "te"
                  ? "Excel నుండి సేవ్ చేసిన CSV ఫైల్ ఎంచుకోండి"
                  : "Choose a .CSV file (saved from Excel / Google Sheets)"}
              </span>
            </button>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                {lang === "te"
                  ? "లేదా CSV టెక్స్ట్ ఇక్కడ పేస్ట్ చేయండి"
                  : "Or paste CSV text directly"}
              </label>
              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  lang === "te"
                    ? "పేరు,ఫోన్,గ్రామం,అప్పు,వాయిదా\nలక్ష్మీ దేవి,9876543210,పోలమూరు,10000,1000"
                    : "Name,Phone,Village,Loan Amount,Weekly Due\nLakshmi Devi,9876543210,Polamuru,10000,1000"
                }
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 font-mono outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="button"
              onClick={() => loadCsvContent(rawText)}
              disabled={!rawText.trim()}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-emerald-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{lang === "te" ? "కాలమ్స్ మ్యాప్ చేయండి" : "Next: Match Columns"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Column Mapping */}
        {step === "map" && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {IMPORT_FIELD_LABELS.map((field) => (
                <div key={field.key}>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    {lang === "te" ? field.labelTe : field.labelEn}
                    {field.required && <span className="text-red-500 ml-0.5">*</span>}
                  </label>
                  <select
                    value={mapping[field.key] ?? ""}
                    onChange={(e) => handleSetMapping(field.key, e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                  >
                    <option value="">{lang === "te" ? "— వదిలివేయండి —" : "— Skip —"}</option>
                    {headers.map((h, idx) => (
                      <option key={`${h}-${idx}`} value={idx}>
                        {h || `Col ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {mapping.villageName === undefined && (
              <div>
                <label className="text-[11px] font-bold text-amber-700 dark:text-amber-400 block mb-1">
                  {lang === "te"
                    ? "గ్రామం కాలమ్ లేకపోతే డిఫాల్ట్ గ్రామం:"
                    : "Default Village (since Village column is unmapped):"}
                </label>
                <input
                  type="text"
                  value={fallbackVillage}
                  onChange={(e) => setFallbackVillage(e.target.value)}
                  placeholder={lang === "te" ? "ఉదా. పోలమూరు" : "e.g. Polamuru"}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20 text-xs text-slate-900 dark:text-slate-100 outline-none"
                />
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep("upload")}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === "te" ? "వెనుకకు" : "Back"}</span>
              </button>
              <button
                type="button"
                onClick={() => setStep("preview")}
                disabled={mapping.name === undefined}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#1E3A8A] disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>{lang === "te" ? "ప్రివ్యూ చూడండి" : "Preview Rows"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Preview & Confirm */}
        {step === "preview" && plan && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <span className="font-black text-emerald-700 dark:text-emerald-400 text-base block">
                  {plan.validRows.length}
                </span>
                <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                  {lang === "te" ? "సరైనవి" : "Valid"}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                <span className="font-black text-amber-700 dark:text-amber-400 text-base block">
                  {plan.duplicateRows.length}
                </span>
                <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300">
                  {lang === "te" ? "డూప్లికేట్లు" : "Duplicates"}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800">
                <span className="font-black text-red-700 dark:text-red-400 text-base block">
                  {plan.invalidRows.length}
                </span>
                <span className="text-[10px] font-bold text-red-800 dark:text-red-300">
                  {lang === "te" ? "తప్పులు" : "Invalid"}
                </span>
              </div>
            </div>

            {plan.newVillageNames.length > 0 && (
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800 text-xs space-y-2">
                <p className="font-bold text-blue-900 dark:text-blue-200">
                  {lang === "te"
                    ? `కొత్త గ్రామాలు సృష్టించబడతాయి: ${plan.newVillageNames.join(", ")}`
                    : `New villages to create: ${plan.newVillageNames.join(", ")}`}
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-blue-800 dark:text-blue-300">
                    {lang === "te" ? "లైన్ రోజు:" : "Line day:"}
                  </span>
                  <select
                    value={newVillageDay}
                    onChange={(e) => setNewVillageDay(e.target.value as DayOfWeek)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    {ALL_DAYS_MON_FIRST.map((d) => (
                      <option key={d} value={d}>
                        {translateDayName(d, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {plan.duplicateRows.length > 0 && (
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="w-4 h-4 accent-amber-600 rounded"
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {lang === "te"
                    ? "డూప్లికేట్ ఖాతాదారులను దాటవేయండి (సిఫార్సు)"
                    : "Skip duplicate rows (recommended)"}
                </span>
              </label>
            )}

            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
              {plan.rows.slice(0, 50).map((r) => (
                <div
                  key={r.rowIndex}
                  className={`p-2 rounded-xl border text-[11px] flex items-start justify-between gap-2 ${
                    r.status === "valid"
                      ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50"
                      : r.status === "duplicate"
                      ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50"
                      : "bg-red-50/60 dark:bg-red-950/20 border-red-200 dark:border-red-900/50"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 dark:text-slate-100 block truncate">
                      #{r.rowIndex} · {r.borrower?.name || "—"} ({r.villageName || "—"})
                    </span>
                    {r.status !== "valid" && (
                      <span className="text-[10px] text-slate-600 dark:text-slate-400">
                        {(lang === "te" ? r.errorsTe : r.errorsEn).join(", ")}
                      </span>
                    )}
                    {r.status === "valid" && r.borrower && (
                      <span className="text-[10px] text-slate-600 dark:text-slate-400 tabular-nums">
                        ₹{r.borrower.weeklyDue}/wk · {r.borrower.durationWeeks}w · Paid {r.borrower.weeksPaid}
                      </span>
                    )}
                  </div>
                  {r.status === "valid" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        r.status === "duplicate" ? "text-amber-600" : "text-red-600"
                      }`}
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep("map")}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === "te" ? "మ్యాపింగ్ మార్చు" : "Edit Map"}</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={
                  plan.validRows.length === 0 &&
                  (skipDuplicates || plan.duplicateRows.length === 0)
                }
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-emerald-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
              >
                {lang === "te"
                  ? `${skipDuplicates ? plan.validRows.length : plan.validRows.length + plan.duplicateRows.length} మందిని దిగుమతి చేయి`
                  : `Import ${skipDuplicates ? plan.validRows.length : plan.validRows.length + plan.duplicateRows.length} Borrowers`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
