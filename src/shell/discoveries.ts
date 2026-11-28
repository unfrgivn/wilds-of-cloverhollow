import {
  blankInput,
  isEncoreShrineUnlocked,
  ownedBadgeIds,
  type ActionFrame,
  type SoundCue,
  type State,
  type World,
} from "../core";
import { weatherBiomeForArea } from "../core/weather";
import type { CompanionAudioEffect } from "../platform/audio";
import { createPreferenceStore, type PreferenceAdapter } from "../platform/preference-store";
import {
  createDiscoveryCard,
  type DiscoveryCardOverlay,
  type DiscoveryCardView,
  type DiscoveryIconKind,
} from "../ui/discovery-card";
import type { ShortcutKeyEvent } from "./overlay-gates";

export const DISCOVERY_PREFS_KEY = "cloverhollow-discoveries";

export const DISCOVERY_IDS = [
  "lantern",
  "lasso",
  "flute",
  "dash",
  "charm-pins",
  "dual-combos",
  "clubhouse-garden",
  "encore-shrine",
] as const;

export type DiscoveryId = (typeof DISCOVERY_IDS)[number];

const DISCOVERY_ID_SET: ReadonlySet<string> = new Set<string>(DISCOVERY_IDS);

export type DiscoveryEntry = {
  id: DiscoveryId;
  icon: DiscoveryIconKind;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  tint: string;
  cue: Extract<SoundCue, "item" | "sticker">;
};

export type DiscoveryInputContext = {
  inputMode: "keyboard" | "gamepad";
  touchActive: boolean;
};

export type DiscoveryControlCopy = {
  mode: "keyboard" | "gamepad" | "touch";
  badge: string;
  instruction: string;
  dismissLabel: string;
  dismissHint: string;
};

export type DiscoveryWorld = Pick<World, "storyVariable" | "badges" | "critters" | "encore">;

export const DISCOVERY_CATALOG: Readonly<Record<DiscoveryId, DiscoveryEntry>> = {
  lantern: {
    id: "lantern",
    icon: "lantern",
    title: "Blacklight Lantern",
    subtitle: "Explorer Tool",
    description:
      "Shine a cozy violet glow to uncover hidden doodles, secret trails, and starry valley clues!",
    accent: "#8f67d6",
    tint: "#f2ebff",
    cue: "item",
  },
  lasso: {
    id: "lasso",
    icon: "lasso",
    title: "Rainbow Lasso",
    subtitle: "Explorer Tool",
    description:
      "Twirl your colorful rope to pull down keepsakes, tug bridges, and stun chaotic critters!",
    accent: "#db6b8f",
    tint: "#fff0f5",
    cue: "item",
  },
  flute: {
    id: "flute",
    icon: "flute",
    title: "Harmony Flute",
    subtitle: "Explorer Tool",
    description:
      "Play gentle musical chimes to awaken glowing bells and call your animal pals for help!",
    accent: "#4da8c4",
    tint: "#eaf8fc",
    cue: "item",
  },
  dash: {
    id: "dash",
    icon: "dash",
    title: "Cozy Dash",
    subtitle: "Movement Ability",
    description:
      "Breeze across Cloverhollow Valley at a happy sprint with Maddie bounding right beside you!",
    accent: "#619c54",
    tint: "#edf8e8",
    cue: "sticker",
  },
  "charm-pins": {
    id: "charm-pins",
    icon: "charm-pins",
    title: "Backpack Charm Pins",
    subtitle: "Journal Upgrade",
    description:
      "Pin shiny charms in your Journal for wider timing windows and cozy calm-down boosts!",
    accent: "#c99322",
    tint: "#fdf6df",
    cue: "sticker",
  },
  "dual-combos": {
    id: "dual-combos",
    icon: "dual-combos",
    title: "Dual-Friend Combos",
    subtitle: "Teamwork Power",
    description:
      "Charge 2 stars of Sparkle in calm-downs to team up with friends for dazzling combo moves!",
    accent: "#cf6e9b",
    tint: "#fdeef5",
    cue: "sticker",
  },
  "clubhouse-garden": {
    id: "clubhouse-garden",
    icon: "clubhouse-garden",
    title: "Clubhouse Magical Garden",
    subtitle: "Clubhouse Feature",
    description:
      "Plant glowing seeds on your Clubhouse deck to harvest blooms for snacks and upgrades!",
    accent: "#4ca484",
    tint: "#eaf8f2",
    cue: "sticker",
  },
  "encore-shrine": {
    id: "encore-shrine",
    icon: "encore-shrine",
    title: "Dream Encore Shrine",
    subtitle: "Sanctuary Challenge",
    description:
      "Replay boss calm-downs at the Wildlife Sanctuary Shrine with Star Challenges and trophies!",
    accent: "#9c6ec9",
    tint: "#f5edfe",
    cue: "sticker",
  },
};

type ModeControlPair = { badge: string; instruction: string };

const CONTROL_COPY: Readonly<
  Record<DiscoveryId, Record<"keyboard" | "gamepad" | "touch", ModeControlPair>>
> = {
  lantern: {
    keyboard: { badge: "L", instruction: "Press L to switch your Lantern on or off!" },
    gamepad: { badge: "X", instruction: "Press X to switch your Lantern on or off!" },
    touch: { badge: "✦ Lantern", instruction: "Tap the Lantern button to switch it on or off!" },
  },
  lasso: {
    keyboard: { badge: "R", instruction: "Press R to twirl your Rainbow Lasso!" },
    gamepad: { badge: "LB", instruction: "Press LB to twirl your Rainbow Lasso!" },
    touch: { badge: "◎ Lasso", instruction: "Tap the Lasso button to twirl your Rainbow Lasso!" },
  },
  flute: {
    keyboard: { badge: "F", instruction: "Press F to open your Harmony Flute Wheel!" },
    gamepad: { badge: "RB", instruction: "Press RB to open your Harmony Flute Wheel!" },
    touch: { badge: "♪ Flute", instruction: "Tap the Flute button to play cozy animal songs!" },
  },
  dash: {
    keyboard: { badge: "Shift", instruction: "Hold Shift to dash breezily across the valley!" },
    gamepad: { badge: "B / RT", instruction: "Hold B or RT to dash breezily across the valley!" },
    touch: { badge: "» Dash", instruction: "Tap the » Dash button to toggle breezy running!" },
  },
  "charm-pins": {
    keyboard: { badge: "J", instruction: "Press J to open your Journal and pin your charms!" },
    gamepad: { badge: "Y", instruction: "Press Y to open your Journal and pin your charms!" },
    touch: { badge: "Journal", instruction: "Tap the Journal button to equip Charm Pins!" },
  },
  "dual-combos": {
    keyboard: { badge: "Z", instruction: "Reach 2★ Sparkle in battles, then press Z on a Combo!" },
    gamepad: { badge: "A", instruction: "Reach 2★ Sparkle in battles, then press A on a Combo!" },
    touch: { badge: "Team Combo", instruction: "Reach 2★ Sparkle in battles, then tap a Combo!" },
  },
  "clubhouse-garden": {
    keyboard: { badge: "Z", instruction: "Press Z at your Clubhouse planters to grow & craft!" },
    gamepad: { badge: "A", instruction: "Press A at your Clubhouse planters to grow & craft!" },
    touch: { badge: "✓ Planters", instruction: "Tap ✓ at Clubhouse planters to grow & craft!" },
  },
  "encore-shrine": {
    keyboard: { badge: "Z", instruction: "Visit the Sanctuary Shrine and press Z for rematches!" },
    gamepad: { badge: "A", instruction: "Visit the Sanctuary Shrine and press A for rematches!" },
    touch: { badge: "✓ Shrine", instruction: "Visit the Sanctuary Shrine and tap ✓ to rematch!" },
  },
};

export function isDiscoveryId(value: unknown): value is DiscoveryId {
  return typeof value === "string" && DISCOVERY_ID_SET.has(value);
}

/** Parses persisted seen discovery IDs safely, rejecting invalid or duplicate items. */
export function parseSeenDiscoveries(raw: string | null): DiscoveryId[] {
  if (raw === null || raw.trim().length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<DiscoveryId>();
  for (const item of parsed) {
    if (isDiscoveryId(item)) seen.add(item);
  }
  return DISCOVERY_IDS.filter((id) => seen.has(id));
}

/** Serializes seen discovery IDs in deterministic catalog order. */
export function serializeSeenDiscoveries(seen: ReadonlySet<DiscoveryId>): string {
  return JSON.stringify(DISCOVERY_IDS.filter((id) => seen.has(id)));
}

/** Resolves adaptive Keyboard / Gamepad / iOS Touch control copy for a discovery card. */
export function resolveDiscoveryControl(
  id: DiscoveryId,
  ctx: DiscoveryInputContext,
): DiscoveryControlCopy {
  const mode: "keyboard" | "gamepad" | "touch" = ctx.touchActive
    ? "touch"
    : ctx.inputMode === "gamepad"
      ? "gamepad"
      : "keyboard";
  const pair = CONTROL_COPY[id][mode];
  const dismissHint =
    mode === "touch"
      ? "Tap Got it! or outside the card to continue"
      : mode === "gamepad"
        ? "Press A or B to continue"
        : "Press Z, Enter, or Esc to continue";
  return {
    mode,
    badge: pair.badge,
    instruction: pair.instruction,
    dismissLabel: "Got it!",
    dismissHint,
  };
}

/** Builds a complete presentation view-model for a single Discovery Card. */
export function buildDiscoveryCardView(
  id: DiscoveryId,
  ctx: DiscoveryInputContext,
): DiscoveryCardView {
  const entry = DISCOVERY_CATALOG[id];
  const control = resolveDiscoveryControl(id, ctx);
  return {
    open: true,
    id: entry.icon,
    title: entry.title,
    subtitle: entry.subtitle,
    description: entry.description,
    accent: entry.accent,
    tint: entry.tint,
    inputMode: control.mode,
    controlBadge: control.badge,
    controlInstruction: control.instruction,
    dismissLabel: control.dismissLabel,
    dismissHint: control.dismissHint,
  };
}

/**
 * Pure detector returning every major ability/feature currently unlocked in `state`.
 * Never mutates `state` or `world`.
 */
export function detectUnlockedDiscoveries(
  world: DiscoveryWorld,
  state: State,
): DiscoveryId[] {
  const flag = (name: string): boolean => world.storyVariable(state.ink, name) === true;
  const hasLantern = flag("has_lantern");
  const hasLasso = flag("has_lasso");
  const hasFlute = flag("has_flute");
  const clubhouseClaimed = flag("clubhouse_claimed");
  const gardenPlanted = flag("garden_planted");
  const sueJoined = flag("sue_joined");
  const jordanJoined = flag("jordan_joined");

  const outdoorValley =
    state.area !== "harness" && weatherBiomeForArea(state.area) !== "indoor";
  const pastOpening =
    state.stickers.length > 0 ||
    flag("club_open") ||
    hasLantern ||
    hasLasso ||
    hasFlute ||
    clubhouseClaimed;
  const hasDash = outdoorValley || pastOpening;

  const hasCharmPins = ownedBadgeIds(world, state).length >= 2;
  const hasDualCombos =
    sueJoined ||
    jordanJoined ||
    state.party.some((member) => member.id === "sue" || member.id === "jordan") ||
    (state.battle !== null && (state.battle.sparkle ?? 0) >= 2);
  const hasGarden = clubhouseClaimed || gardenPlanted || state.garden !== undefined;
  const hasEncore = isEncoreShrineUnlocked(world, state);

  const unlocked: DiscoveryId[] = [];
  if (hasLantern) unlocked.push("lantern");
  if (hasLasso) unlocked.push("lasso");
  if (hasFlute) unlocked.push("flute");
  if (hasDash) unlocked.push("dash");
  if (hasCharmPins) unlocked.push("charm-pins");
  if (hasDualCombos) unlocked.push("dual-combos");
  if (hasGarden) unlocked.push("clubhouse-garden");
  if (hasEncore) unlocked.push("encore-shrine");
  return unlocked;
}

/**
 * Pure unlock-diff classifier. Returns newly unlocked, previously unseen
 * discovery IDs in canonical order during live gameplay; always returns `[]`
 * during paused harness stepping or non-live transitions.
 */
export function diffNewDiscoveries(
  previousUnlocked: ReadonlySet<DiscoveryId>,
  nextUnlocked: readonly DiscoveryId[],
  seenIds: ReadonlySet<DiscoveryId>,
  options: { live: boolean },
): DiscoveryId[] {
  if (!options.live) return [];
  const added: DiscoveryId[] = [];
  for (const id of nextUnlocked) {
    if (!previousUnlocked.has(id) && !seenIds.has(id)) {
      added.push(id);
    }
  }
  return added;
}

export type DiscoveryControllerDeps = (
  | { uiRoot: HTMLElement; card?: undefined }
  | { uiRoot?: HTMLElement; card: DiscoveryCardOverlay }
) & {
  world: DiscoveryWorld;
  initialState: State;
  playCue: (cue: SoundCue, tick: number) => void;
  playEffect?: (effect: CompanionAudioEffect) => void;
  lightHaptic: () => void;
  swallow: (button: "confirm" | "cancel" | "menu") => void;
  clearTaps: () => void;
  invalidate: () => void;
  preferenceAdapter?: PreferenceAdapter;
  autoBindKeyboard?: boolean;
};

export type DiscoveryShortcutsAdapter = {
  isOpen: () => boolean;
  handleKeydown: (event: ShortcutKeyEvent) => boolean;
  dismiss: () => boolean;
};

export type DiscoveryController = {
  isOpen: () => boolean;
  activeId: () => DiscoveryId | null;
  activeTitle: () => string | null;
  observe: (state: State, live: boolean) => void;
  syncBaseline: (state: State) => void;
  syncPresentation: (params: {
    canShow: boolean;
    inputMode: "keyboard" | "gamepad";
    touchActive: boolean;
    tick: number;
  }) => void;
  stepTick: (frame: ActionFrame) => boolean;
  pollGamepad: (padFrame: ActionFrame) => void;
  bindKeyboard: () => void;
  dismiss: () => boolean;
  shortcuts: () => DiscoveryShortcutsAdapter;
};

type ObserveSnapshot = {
  ink: string;
  area: string;
  stickers: State["stickers"];
  badges: State["badges"];
  party: State["party"];
  garden: State["garden"];
  critters: State["critters"];
  sparkle: number;
};

function snapshotMatches(prev: ObserveSnapshot | null, state: State): boolean {
  if (prev === null) return false;
  return (
    prev.ink === state.ink &&
    prev.area === state.area &&
    prev.stickers === state.stickers &&
    prev.badges === state.badges &&
    prev.party === state.party &&
    prev.garden === state.garden &&
    prev.critters === state.critters &&
    prev.sparkle === (state.battle?.sparkle ?? 0)
  );
}

function captureSnapshot(state: State): ObserveSnapshot {
  return {
    ink: state.ink,
    area: state.area,
    stickers: state.stickers,
    badges: state.badges,
    party: state.party,
    garden: state.garden,
    critters: state.critters,
    sparkle: state.battle?.sparkle ?? 0,
  };
}

/**
 * Shell lifecycle coordinator for celebratory "New Discovery!" cards:
 * tracks live unlock diffs, persists seen IDs via `createPreferenceStore`,
 * queues simultaneous unlocks cleanly, suppresses competing overlays via
 * `data-discovery="open"`, and bypasses paused harness stepping cleanly.
 */
export function createDiscoveryController(deps: DiscoveryControllerDeps): DiscoveryController {
  const card = deps.card !== undefined ? deps.card : createDiscoveryCard(deps.uiRoot);
  const store = createPreferenceStore(DISCOVERY_PREFS_KEY, deps.preferenceAdapter);
  const seenIds = new Set<DiscoveryId>();
  let lastUnlocked = new Set<DiscoveryId>(
    detectUnlockedDiscoveries(deps.world, deps.initialState),
  );
  let lastSnap: ObserveSnapshot | null = captureSnapshot(deps.initialState);
  const queue: DiscoveryId[] = [];
  let activeId: DiscoveryId | null = null;
  let tickSeeded = false;
  let prevTickFrame: ActionFrame = blankInput();
  let padSeeded = false;
  let prevPadFrame: ActionFrame = blankInput();

  void store.load((raw) => {
    for (const id of parseSeenDiscoveries(raw)) seenIds.add(id);
  });

  const setDomFlag = (open: boolean): void => {
    if (typeof document === "undefined") return;
    if (open) document.documentElement.dataset.discovery = "open";
    else delete document.documentElement.dataset.discovery;
  };

  const dismiss = (): boolean => {
    if (activeId === null) return false;
    activeId = null;
    tickSeeded = false;
    prevTickFrame = blankInput();
    padSeeded = false;
    prevPadFrame = blankInput();
    card.close({ restoreFocus: true });
    setDomFlag(false);
    deps.playEffect?.("card-close");
    deps.lightHaptic();
    deps.swallow("confirm");
    deps.swallow("cancel");
    deps.clearTaps();
    deps.invalidate();
    return true;
  };

  card.onDismiss(() => {
    dismiss();
  });

  const syncBaseline = (state: State): void => {
    if (activeId !== null) {
      activeId = null;
      tickSeeded = false;
      prevTickFrame = blankInput();
      padSeeded = false;
      prevPadFrame = blankInput();
      card.close({ restoreFocus: false });
      setDomFlag(false);
    }
    queue.length = 0;
    lastUnlocked = new Set(detectUnlockedDiscoveries(deps.world, state));
    lastSnap = captureSnapshot(state);
  };

  const observe = (state: State, live: boolean): void => {
    if (snapshotMatches(lastSnap, state)) return;
    lastSnap = captureSnapshot(state);
    const nextUnlocked = detectUnlockedDiscoveries(deps.world, state);
    if (!live) {
      lastUnlocked = new Set(nextUnlocked);
      return;
    }
    const newlyUnlocked = diffNewDiscoveries(lastUnlocked, nextUnlocked, seenIds, { live: true });
    lastUnlocked = new Set(nextUnlocked);
    for (const id of newlyUnlocked) {
      if (id !== activeId && !queue.includes(id)) queue.push(id);
    }
    if (newlyUnlocked.length > 0) deps.invalidate();
  };

  const syncPresentation = (params: {
    canShow: boolean;
    inputMode: "keyboard" | "gamepad";
    touchActive: boolean;
    tick: number;
  }): void => {
    if (activeId === null && queue.length > 0 && params.canShow) {
      while (queue.length > 0 && activeId === null) {
        const next = queue.shift();
        if (next === undefined || seenIds.has(next)) continue;
        seenIds.add(next);
        void store.save(serializeSeenDiscoveries(seenIds));
        activeId = next;
        tickSeeded = false;
        prevTickFrame = blankInput();
        padSeeded = false;
        prevPadFrame = blankInput();
        const view = buildDiscoveryCardView(next, params);
        card.open(view);
        setDomFlag(true);
        deps.playCue(DISCOVERY_CATALOG[next].cue, params.tick);
        deps.lightHaptic();
      }
      return;
    }
    if (activeId !== null) {
      card.render(buildDiscoveryCardView(activeId, params));
      setDomFlag(true);
    } else {
      setDomFlag(false);
    }
  };

  const handleKeydown = (event: ShortcutKeyEvent): boolean => {
    if (activeId === null) return false;
    if (event.code === "Tab") {
      event.preventDefault();
      return true;
    }
    if (
      event.code === "Enter" ||
      event.code === "Space" ||
      event.code === "KeyZ" ||
      event.code === "KeyX" ||
      event.code === "Escape"
    ) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) dismiss();
      return true;
    }
    return true;
  };

  const stepTick = (frame: ActionFrame): boolean => {
    if (activeId === null) return false;
    if (!tickSeeded) {
      tickSeeded = true;
      prevTickFrame = frame;
      return true;
    }
    const confirmEdge = frame.confirm && !prevTickFrame.confirm;
    const cancelEdge = frame.cancel && !prevTickFrame.cancel;
    prevTickFrame = frame;
    if (confirmEdge || cancelEdge) dismiss();
    return true;
  };

  const pollGamepad = (padFrame: ActionFrame): void => {
    if (activeId === null) return;
    if (!padSeeded) {
      padSeeded = true;
      prevPadFrame = padFrame;
      return;
    }
    const confirmEdge = padFrame.confirm && !prevPadFrame.confirm;
    const cancelEdge = padFrame.cancel && !prevPadFrame.cancel;
    prevPadFrame = padFrame;
    if (confirmEdge || cancelEdge) dismiss();
  };

  const bindKeyboard = (): void => {
    if (typeof window === "undefined") return;
    window.addEventListener(
      "keydown",
      (event: KeyboardEvent) => {
        if (activeId === null) return;
        if (handleKeydown(event)) event.stopImmediatePropagation();
      },
      true,
    );
  };
  if (deps.autoBindKeyboard !== false) bindKeyboard();

  return {
    isOpen: () => activeId !== null,
    activeId: () => activeId,
    activeTitle: () => (activeId === null ? null : DISCOVERY_CATALOG[activeId].title),
    observe,
    syncBaseline,
    syncPresentation,
    stepTick,
    pollGamepad,
    bindKeyboard,
    dismiss,
    shortcuts: () => ({
      isOpen: () => activeId !== null,
      handleKeydown,
      dismiss,
    }),
  };
}
