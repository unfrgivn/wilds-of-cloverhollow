import type { BattleView, State, World } from "../core";
import type { TouchInput } from "../platform/touch";
import type { ClubhouseHubController } from "../ui/clubhouse-hub";
import { keepsBattleArrows } from "./assets";
import { formatDocumentTitle } from "./document-title";
import type { OverlayGateContext } from "./input-shortcuts";

export type OpenFlagName =
  | "arcade" | "qaConsole" | "qaMenu" | "title" | "credits" | "battle" | "battleCommands" | "defeat"
  | "dialogue" | "talk" | "journal" | "cutscene" | "shrine" | "decor" | "workbench" | "fluteWheel"
  | "playground" | "vista";

/** Sets or clears a `data-<name>="open"` flag on `document.documentElement`. */
export function syncOpenFlag(name: OpenFlagName, open: boolean): void {
  if (open) document.documentElement.dataset[name] = "open";
  else delete document.documentElement.dataset[name];
}

/** Syncs playground/vista root flags, pump pill visibility, and exit pill label. */
export function syncPlaygroundTouchFlags(
  kind: string | undefined,
  rideExitButton: HTMLButtonElement | null,
): void {
  syncOpenFlag("playground", kind !== undefined);
  syncOpenFlag("vista", kind === "binoculars");
  if (kind === "swing" || kind === "seesaw") {
    document.documentElement.dataset.playgroundPump = "on";
  } else {
    delete document.documentElement.dataset.playgroundPump;
  }
  if (rideExitButton !== null) {
    const isVista = kind === "binoculars";
    const label = isVista ? "Back" : "Hop Off";
    if (rideExitButton.textContent !== label) {
      rideExitButton.textContent = label;
      rideExitButton.setAttribute("aria-label", isVista ? "Back" : "Hop off");
      rideExitButton.title = isVista ? "Back (Esc / X)" : "Hop off (Esc / X)";
    }
  }
}

/** Keeps the window title updated only when its formatted string changes. */
export function createDocumentTitleSync(initial: string): (next: string) => void {
  let last = initial;
  return (next) => {
    if (next === last) return;
    last = next;
    document.title = next;
  };
}

export type OverlayDomFlagsInput = {
  world: World; state: State; gate: OverlayGateContext; battle: BattleView | null;
  arcadeOpen: boolean; photoActive: boolean; fluteWheelVisible: boolean; pointerActive: boolean;
  bookmarksOpen: boolean; discoveryTitle: string | null; clubhouseHub: ClubhouseHubController;
  saveToast: { hide: () => void }; touch: TouchInput; rideExitButton: HTMLButtonElement | null;
  syncDocumentTitle: (next: string) => void;
};

/** Syncs root overlay data flags, window title, toast suppression, check kind, and arrows. */
export function syncOverlayDomFlags(input: OverlayDomFlagsInput): void {
  const { world, state, gate, battle, arcadeOpen, photoActive, clubhouseHub } = input;
  const activeBattle = battle !== null; const creditsOpen = state.finale === "credits";
  const defeatOpen = state.battle?.phase === "rest"; const shrineOpen = gate.shrineOpen === true;
  syncOpenFlag("arcade", arcadeOpen); syncOpenFlag("qaConsole", gate.qaConsoleOpen);
  syncOpenFlag("qaMenu", gate.qaMenuOpen);
  if (state.arcade !== null) document.documentElement.dataset.arcadeGame = state.arcade.game;
  else delete document.documentElement.dataset.arcadeGame;
  input.syncDocumentTitle(formatDocumentTitle(world, state, {
    titleOpen: gate.titleMode !== null, bookmarksOpen: input.bookmarksOpen,
    creditsOpen, defeatOpen, discoveryTitle: input.discoveryTitle,
    photoMode: photoActive, encoreShrineOpen: shrineOpen,
    decorOpen: clubhouseHub.decorPicker.isOpen(),
    workbenchTab: clubhouseHub.workbench.isOpen() ? clubhouseHub.workbench.activeTab() : null,
  }));
  if (photoActive || gate.titleMode !== null || activeBattle || state.journalOpen ||
    creditsOpen || state.cutscene !== undefined || shrineOpen || clubhouseHub.isAnyOpen() ||
    gate.discoveryOpen) input.saveToast.hide();
  syncOpenFlag("title", gate.titleMode !== null); syncOpenFlag("credits", creditsOpen);
  syncOpenFlag("battle", activeBattle); syncOpenFlag("defeat", defeatOpen);
  syncOpenFlag("cutscene", state.cutscene !== undefined); syncOpenFlag("shrine", shrineOpen);
  syncOpenFlag("talk", battle?.talk !== null && battle?.talk !== undefined);
  syncOpenFlag("decor", clubhouseHub.decorPicker.isOpen());
  syncOpenFlag("fluteWheel", input.fluteWheelVisible); syncOpenFlag("journal", state.journalOpen);
  syncPlaygroundTouchFlags(state.playground?.active?.kind, input.rideExitButton);
  const checkKind = state.battle?.phase === "check" ? state.battle.check?.kind : undefined;
  if (checkKind !== undefined) document.documentElement.dataset.check = checkKind;
  else delete document.documentElement.dataset.check;
  if (!keepsBattleArrows(checkKind) && state.arcade?.game !== "mole" &&
    state.arcade?.game !== "comet" && state.arcade?.game !== "taco" && !input.pointerActive)
    input.touch.releaseArrows();
}
