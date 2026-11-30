import React from "react";
import { ArrowLeft, Lock, Sun, Moon } from "lucide-react";
import { Language, ThemeMode, EmblemType } from "../types";
import { BusinessEmblem } from "./BusinessEmblem";

interface HeaderNavProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  businessName?: string;
  tagline?: string;
  emblem?: EmblemType | string;
  brandColor?: string;
  lang: Language;
  theme?: ThemeMode;
  onToggleLang?: () => void;
  onToggleTheme?: () => void;
  onLock?: () => void;
  showFullBranding?: boolean;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  title,
  subtitle,
  onBack,
  rightAction,
  businessName = "LineBook Pro",
  tagline = "Weekly Line Finance",
  emblem = "linebook",
  brandColor = "#D97706",
  lang,
  theme = "light",
  onToggleLang,
  onToggleTheme,
  onLock,
  showFullBranding = false,
}) => {
  const isHomeBranding = (showFullBranding || !title) && !onBack;
  const accentColor = brandColor || "#D97706";

  return (
    <header className="px-3 sm:px-5 py-2.5 sticky top-0 z-40 transition-colors bg-white dark:bg-[#0B0F19] border-b border-slate-200 dark:border-slate-800 shadow-[0_1px_4px_rgba(15,23,42,0.06)] print:hidden">
      <div className="max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto flex items-center justify-between gap-2">
        {isHomeBranding ? (
          <>
            {/* Symmetric Left Emblem Badge on Desktop/Tablet; omitted on narrow mobile so centered brand name never clips */}
            <div className="hidden sm:flex sm:w-[116px] items-center justify-start shrink-0">
              <div className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-xs">
                <BusinessEmblem emblem={emblem} size={23} color={accentColor} />
              </div>
            </div>

            {/* Classic Centered Brand Lockup with Flanking Tagline Rules */}
            <div className="flex-1 min-w-0 flex flex-col items-center justify-center text-center px-1">
              <div className="inline-flex items-center justify-center gap-2 max-w-full">
                <span className="shrink-0 flex items-center justify-center">
                  <BusinessEmblem emblem={emblem} size={23} color={accentColor} />
                </span>
                <h1
                  className="font-serif font-bold text-[16px] sm:text-xl tracking-tight leading-snug text-center break-words line-clamp-2"
                  style={{ color: accentColor }}
                >
                  {businessName || "LineBook Pro"}
                </h1>
              </div>

              {tagline ? (
                <div className="flex items-center justify-center gap-2 mt-0.5 w-full max-w-[260px]">
                  <span
                    className="h-px flex-1 max-w-[26px] opacity-45"
                    style={{ backgroundColor: accentColor }}
                  />
                  <p className="text-[9.5px] sm:text-[10px] tracking-[0.16em] font-bold uppercase text-slate-600 dark:text-slate-300 truncate">
                    {tagline}
                  </p>
                  <span
                    className="h-px flex-1 max-w-[26px] opacity-45"
                    style={{ backgroundColor: accentColor }}
                  />
                </div>
              ) : null}
            </div>
          </>
        ) : (
          /* Inner Tab Header: Back Button + Centered Classic Title */
          <>
            <div className="w-10 sm:w-[116px] flex items-center justify-start shrink-0">
              {onBack ? (
                <button
                  onClick={onBack}
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 active:scale-95 transition-all shadow-xs cursor-pointer"
                  title="Go Back"
                  aria-label="Go Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <div className="w-9 h-9 rounded-full bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                  <BusinessEmblem emblem={emblem} size={20} color={accentColor} />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 text-center px-1">
              <h2 className="font-serif text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </>
        )}

        {/* Right Utility Controls: Theme Switch, Language, Lock */}
        <div className="flex items-center justify-end gap-1.5 shrink-0 sm:w-[116px]">
          {rightAction ? (
            rightAction
          ) : (
            <div className="flex items-center gap-1.5">
              {onToggleTheme && (
                <button
                  onClick={onToggleTheme}
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-amber-400 hover:scale-105 active:scale-95 transition-all shadow-xs cursor-pointer"
                  title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                  aria-label="Toggle Theme"
                >
                  {theme === "dark" ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-700" />
                  )}
                </button>
              )}

              {onToggleLang && (
                <button
                  onClick={onToggleLang}
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:scale-105 active:scale-95 transition-all shadow-xs cursor-pointer"
                  title="Toggle Language"
                  aria-label="Toggle Language"
                >
                  <span className="text-[11px] font-extrabold">{lang === "en" ? "తె" : "EN"}</span>
                </button>
              )}

              {onLock && (
                <button
                  onClick={onLock}
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 active:scale-95 transition-all shadow-xs cursor-pointer"
                  title="Lock App"
                  aria-label="Lock App"
                >
                  <Lock className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
