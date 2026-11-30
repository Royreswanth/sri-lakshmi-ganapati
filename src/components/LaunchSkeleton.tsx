import React from "react";
import { ShieldCheck } from "lucide-react";
import { BusinessEmblem } from "./BusinessEmblem";
import { EmblemType, Language, ThemeMode } from "../types";

interface LaunchSkeletonProps {
  businessName?: string;
  emblem?: EmblemType | string;
  brandColor?: string;
  lang: Language;
  theme?: ThemeMode;
}

/**
 * Polished SaaS Launch Skeleton Stencil shown briefly (2.4s) after PIN unlock
 * while background ledger checks and cloud backup verification complete.
 */
export const LaunchSkeleton: React.FC<LaunchSkeletonProps> = ({
  businessName = "LineBook Pro",
  emblem = "linebook",
  brandColor = "#D97706",
  lang,
  theme = "light",
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={lang === "te" ? "డాష్‌బోర్డ్ లోడ్ అవుతోంది" : "Loading your ledger dashboard"}
      data-testid="launch-skeleton"
      className={`min-h-screen flex flex-col justify-between transition-colors ${
        theme === "dark" ? "dark bg-[#0B0F19] text-slate-100" : "bg-[#EDF1F7] text-slate-900"
      }`}
    >
      {/* Top Bar Skeleton matching crisp centered HeaderNav */}
      <header className="px-3 sm:px-5 py-2.5 sticky top-0 z-40 bg-white dark:bg-[#0B0F19] border-b border-slate-200 dark:border-slate-800 shadow-[0_1px_4px_rgba(15,23,42,0.06)]">
        <div className="max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="hidden sm:flex sm:w-[116px] items-center justify-start shrink-0">
            <div className="w-10 h-10 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
              <BusinessEmblem emblem={emblem} size={23} color={brandColor} />
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col items-center justify-center text-center px-1 space-y-1">
            <div className="inline-flex items-center justify-center gap-2 max-w-full">
              <BusinessEmblem emblem={emblem} size={23} color={brandColor} />
              <div
                className="font-serif text-[16px] sm:text-xl font-bold truncate max-w-[210px] sm:max-w-xs"
                style={{ color: brandColor }}
              >
                {businessName}
              </div>
            </div>
            <div className="h-2.5 w-28 rounded-full skeleton-shimmer" />
          </div>

          <div className="flex items-center justify-end gap-1.5 shrink-0 sm:w-[116px]">
            <div className="w-9 h-9 rounded-full skeleton-shimmer" />
            <div className="w-9 h-9 rounded-full skeleton-shimmer" />
            <div className="w-9 h-9 rounded-full skeleton-shimmer" />
          </div>
        </div>
      </header>

      {/* Main Content Stencil */}
      <main className="flex-1 w-full max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto p-4 sm:p-5 space-y-5 pb-28">
        {/* Trust Sync Status Bar */}
        <div className="flex items-center justify-between px-1">
          <div className="space-y-1.5">
            <div className="h-5 w-40 rounded-lg skeleton-shimmer" />
            <div className="h-3 w-28 rounded-lg skeleton-shimmer" />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{lang === "te" ? "ఖాతా సింక్ అవుతోంది..." : "Syncing ledger..."}</span>
          </div>
        </div>

        {/* Hero Outstanding Card Stencil */}
        <div className="rounded-3xl p-5 sm:p-6 bg-slate-900 dark:bg-[#101B2E] border border-slate-700/60 border-t-2 border-t-amber-400/70 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-36 rounded-md bg-slate-700/80 animate-pulse" />
            <div className="w-9 h-9 rounded-full bg-slate-800 animate-pulse" />
          </div>
          <div className="h-9 w-44 rounded-xl bg-slate-700/80 animate-pulse" />
          <div className="flex gap-2">
            <div className="h-6 w-28 rounded-full bg-slate-800 animate-pulse" />
            <div className="h-6 w-32 rounded-full bg-slate-800 animate-pulse" />
          </div>
          <div className="pt-3 border-t border-white/10 flex items-center justify-between">
            <div className="h-4 w-32 rounded-md bg-slate-800 animate-pulse" />
            <div className="h-5 w-20 rounded-md bg-amber-400/20 animate-pulse" />
          </div>
        </div>

        {/* 4 Quick Action Squircles Stencil */}
        <div className="grid grid-cols-4 gap-2.5 pt-1">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex flex-col items-center gap-2">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[22px] skeleton-shimmer border border-slate-200/70 dark:border-slate-800" />
              <div className="h-3 w-12 rounded-md skeleton-shimmer" />
            </div>
          ))}
        </div>

        {/* Personal Action Bar Stencil */}
        <div className="h-11 w-full rounded-2xl skeleton-shimmer border border-slate-200/70 dark:border-slate-800" />

        {/* Finance Summary Grid Stencil */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between px-1">
            <div className="h-4 w-32 rounded-md skeleton-shimmer" />
            <div className="h-4 w-16 rounded-md skeleton-shimmer" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl p-4 bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl skeleton-shimmer" />
                  <div className="w-4 h-4 rounded-md skeleton-shimmer" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-3 w-20 rounded-md skeleton-shimmer" />
                  <div className="h-5 w-24 rounded-md skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Bottom Floating Nav Skeleton */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[92%] max-w-md z-40">
        <div className="rounded-full px-3 py-2.5 flex items-center justify-between bg-white/95 dark:bg-[#131B2E]/95 border border-slate-200/80 dark:border-slate-800 shadow-lg">
          <div className="h-8 w-20 rounded-full skeleton-shimmer" />
          <div className="h-8 w-8 rounded-full skeleton-shimmer" />
          <div className="h-8 w-8 rounded-full skeleton-shimmer" />
          <div className="h-8 w-8 rounded-full skeleton-shimmer" />
          <div className="h-8 w-8 rounded-full skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
};
