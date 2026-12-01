function systemPrefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** True when either the in-game Reduced Motion toggle or the OS preference is active. */
export function isReducedMotionActive(options?: {
  datasetValue?: string;
  mediaMatches?: boolean;
}): boolean {
  if (options !== undefined) {
    return options.datasetValue === "on" || options.mediaMatches === true;
  }
  return isUiReducedMotion();
}

/** DOM-safe helper returning true when Reduced Motion is active via dataset or OS preference. */
export function isUiReducedMotion(): boolean {
  return (
    (typeof document !== "undefined" &&
      document.documentElement.dataset.reducedMotion === "on") ||
    systemPrefersReducedMotion()
  );
}
