import { useEffect, useRef } from "react";

interface UsePageBackOptions {
  /** True when user is on a nested sub-screen (tab !== "home" or modal open). */
  canGoBack: boolean;
  /** Runs to pop exactly one navigation level safely (returning focus / handling drafts). */
  onBack: () => void;
  /** Optional Escape key binding (defaults to true). */
  handleEscape?: boolean;
  /** Disable while locked or unauthenticated so Back never reveals protected content. */
  enabled?: boolean;
}

export function shouldHandleBackKey(
  event: { key: string; defaultPrevented?: boolean },
  canGoBack: boolean,
  handleEscape: boolean
): boolean {
  if (!handleEscape || event.key !== "Escape") return false;
  if (event.defaultPrevented) return false;
  return canGoBack;
}

/**
 * Unified typed Back / Escape / browser popstate controller (Phase 5).
 * Avoids phantom pushState loops and respects normal Android/browser exit on Home.
 */
export function usePageBack({
  canGoBack,
  onBack,
  handleEscape = true,
  enabled = true,
}: UsePageBackOptions): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  const canGoBackRef = useRef(canGoBack);
  canGoBackRef.current = canGoBack;

  const pushedSentinelRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      pushedSentinelRef.current = false;
      return;
    }

    if (canGoBack && !pushedSentinelRef.current && typeof window !== "undefined") {
      try {
        const currentState = window.history.state || {};
        window.history.pushState(
          { ...currentState, __lbpNav: true },
          "",
          window.location.href
        );
        pushedSentinelRef.current = true;
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
    } else if (!canGoBack && pushedSentinelRef.current) {
      pushedSentinelRef.current = false;
    }
  }, [canGoBack, enabled]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const handlePopState = () => {
      if (canGoBackRef.current) {
        pushedSentinelRef.current = false;
        onBackRef.current();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!shouldHandleBackKey(event, canGoBackRef.current, handleEscape)) return;
      event.preventDefault();
      pushedSentinelRef.current = false;
      onBackRef.current();
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [enabled, handleEscape]);
}
