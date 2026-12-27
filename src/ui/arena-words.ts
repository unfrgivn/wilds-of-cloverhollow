/** True on the page that fights in the real-time arena, where skills cost no magic points. */
export const inArenaGame = (): boolean =>
  typeof document !== "undefined" && document.documentElement.dataset.view === "3d";
