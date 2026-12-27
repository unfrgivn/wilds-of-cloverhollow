// Overlays that others make room for. CSS reads them from the root's `data-shown`. Asking
// with `:root:has(.gem-toast:not([hidden]))` instead makes WebKit match the whole page again
// whenever anything at all is hidden or shown: 30 ms a time, and three seconds of frozen game
// the first time an iPhone opened the journal. (The repeated `[data-shown]` in those rules
// only gives them the weight to win.)
const SHOWN = [
  "ribbon-toast", "blessing-toast", "heart-toast", "gem-toast", "party-toast", "skill-toast",
  "battle-peek-card", "battle-portraits", "battle-encore-pill", "battle-cutin-ribbon",
  "encore-battle-banner", "encore-victory-card", "maddie-hint", "save-bookmarks-overlay",
] as const;

/** Keeps `data-shown` on the root listing which of those overlays are not hidden. */
export function watchShownOverlays(): void {
  const overlays = SHOWN.map((name) =>
    ({ name, nodes: document.getElementsByClassName(name) }));
  const sync = (): void => {
    const shown = overlays.filter(({ nodes }) => Array.from(nodes).some((node) =>
      !node.hasAttribute("hidden"))).map(({ name }) => name).join(" ");
    const { dataset } = document.documentElement;
    if (shown === (dataset.shown ?? "")) return;
    if (shown === "") delete dataset.shown; else dataset.shown = shown;
  };
  new MutationObserver(sync).observe(document.documentElement,
    { attributeFilter: ["hidden"], subtree: true });
  sync();
}
