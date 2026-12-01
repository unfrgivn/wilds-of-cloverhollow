import { element, setAttribute, setStyle } from "./dom";
import {
  STORY_OBJECTIVE_PREFIX, createMapStoryBeacon, formatMapStoryObjectiveLine,
  resolveMapStoryObjectiveLand, type MapStoryObjective,
} from "./journal-map-objective";
import { atlasBadgeIcon, type AtlasBadgeKind } from "./journal-map-icons";
import type {
  AtlasFilter, AtlasPinSummary, BusRoute, LandProgress, StorySoFar,
} from "../core/journal";
import type { MapLandmark } from "../core/map-landmarks";
import type { TreasuresSummary } from "../core/treasures";

export {
  STORY_OBJECTIVE_PREFIX, createMapStoryBeacon, resolveMapStoryObjectiveLand,
  type MapStoryObjective,
};
export {
  SVG_NAMESPACE, atlasBadgeIcon, atlasFilterIcon, busRoutePath, busStopIcon, type AtlasBadgeKind,
} from "./journal-map-icons";

export type JournalMapLand = { id: string; name: string; busStop: boolean; x: number; y: number };

export type JournalMapView = {
  lands: readonly JournalMapLand[];
  currentLand: string | null;
  landProgress: Readonly<Record<string, LandProgress>>;
  landGuides?: Readonly<Record<string, string>>;
  busRoutes: readonly BusRoute[];
  storySoFar?: StorySoFar;
  storyObjective?: MapStoryObjective | null;
  atlasPins?: readonly AtlasPinSummary[];
  landmarks?: readonly MapLandmark[];
  stickersOwned: number; stickersTotal: number;
  prizesOwned: number; prizesTotal: number;
  valleyComplete?: boolean;
  treasures?: TreasuresSummary;
};

export type JournalMapCollectionCounts = {
  fishOwned: number; fishTotal: number; keepsakesOwned: number; keepsakesTotal: number;
};

export type ObjectiveKind = "story" | "boss" | "gem" | "bus" | "garden" | "complete" | "sticker";
export type InspectorObjective = { kind: ObjectiveKind; text: string };
export type FilterButtonSpec = { id: AtlasFilter; label: string; hasCount: boolean; title: string };

export const ATLAS_FILTER_SPECS: readonly FilterButtonSpec[] = [
  { id: "all", label: "All", hasCount: false, title: "All Valley Lands" },
  { id: "gems", label: "Gems", hasCount: true, title: "Unfound Star Gems" },
  { id: "bosses", label: "Boss", hasCount: true, title: "Active Chaos Bosses" },
  { id: "bus", label: "Bus", hasCount: true, title: "Star-Line Bus Stops" },
];

export function resolveAtlasPins(view: JournalMapView): Map<string, AtlasPinSummary> {
  const pins = new Map<string, AtlasPinSummary>();
  if (view.atlasPins !== undefined && view.atlasPins.length > 0) {
    for (const pin of view.atlasPins) pins.set(pin.landId, pin);
  } else {
    const openBusLands = new Set<string>(["cloverhollow"]);
    for (const route of view.busRoutes) {
      if (!route.open) continue;
      openBusLands.add(route.from);
      openBusLands.add(route.to);
    }
    for (const land of view.lands) {
      const revealed = land.name !== "???";
      const stickers = view.landProgress[land.id] ?? { owned: 0, total: 0 };
      const busStop = !land.busStop ? "none" : openBusLands.has(land.id) ? "unlocked" : "on-foot";
      const stickersComplete = revealed && stickers.total > 0 && stickers.owned >= stickers.total;
      const objectives: string[] = [];
      if (revealed) {
        if (busStop === "unlocked") objectives.push("Bus stop unlocked");
        else if (busStop === "on-foot") objectives.push("Bus stop (visit on foot)");
        if (stickersComplete) objectives.push("All stickers found ✓");
        else if (stickers.total > 0) {
          const left = stickers.total - stickers.owned;
          objectives.push(`${left} sticker${left === 1 ? "" : "s"} to find`);
        }
      }
      pins.set(land.id, {
        landId: land.id, name: land.name, revealed, isCurrent: view.currentLand === land.id,
        stickers, gemsFound: 0, gemsTotal: 0, gemsRemaining: 0, activeBosses: [],
        hasUncalmedBoss: false, busStop, gardenNote: null, gardenReady: false,
        stickersComplete, landComplete: false, objectives,
      });
    }
  }
  const storyTarget = resolveMapStoryObjectiveLand(view);
  if (storyTarget !== null) {
    const pin = pins.get(storyTarget.land.id);
    if (pin !== undefined && pin.revealed) {
      const line = formatMapStoryObjectiveLine(storyTarget.objective);
      if (!pin.objectives.includes(line)) {
        pins.set(storyTarget.land.id, { ...pin, objectives: [line, ...pin.objectives] });
      }
    }
  }
  return pins;
}

export function classifyObjective(text: string, pin: AtlasPinSummary): ObjectiveKind {
  if (text.startsWith(STORY_OBJECTIVE_PREFIX)) return "story";
  if (text.endsWith(" waiting")) return "boss";
  if (text.includes("Star Gem")) return "gem";
  if (text.startsWith("Bus stop")) return "bus";
  if (pin.gardenNote !== null && text === pin.gardenNote) return "garden";
  if (text.includes("100% complete") || text.includes("All stickers found")) return "complete";
  return "sticker";
}

export function buildFilterObjectives(
  filter: AtlasFilter,
  matching: readonly AtlasPinSummary[],
): InspectorObjective[] {
  if (matching.length === 0) {
    if (filter === "gems") return [{ kind: "complete", text: "All revealed Star Gems found ✓" }];
    if (filter === "bosses") return [{ kind: "complete", text: "All revealed lands calm ✓" }];
    return [{ kind: "bus", text: "No bus stops revealed yet" }];
  }
  return matching.map((pin): InspectorObjective => {
    if (filter === "gems") {
      const noun = pin.gemsRemaining === 1 ? "gem" : "gems";
      return { kind: "gem", text: `${pin.name} · ${pin.gemsRemaining} ${noun}` };
    }
    if (filter === "bosses") {
      const names = pin.activeBosses.map((b) => b.name).join(", ");
      return { kind: "boss", text: `${pin.name} · ${names}` };
    }
    return {
      kind: "bus",
      text: `${pin.name} · ${pin.busStop === "unlocked" ? "Unlocked" : "Visit on foot"}`,
    };
  });
}

export function createAtlasPinTray(
  land: JournalMapLand,
  pin: AtlasPinSummary,
  flags: { hasGem: boolean; hasBoss: boolean; hasGarden?: boolean; hasComplete: boolean },
): HTMLSpanElement {
  const tray = element("span", "journal-atlas-pin-tray");
  setAttribute(tray, "data-land", land.id);
  setStyle(tray, "left", `${(land.x / 2400) * 100}%`);
  setStyle(tray, "top", `${(land.y / 1610) * 100}%`);
  const appendBadge = (
    cls: string, kind: string, label: string, icon: AtlasBadgeKind,
  ): HTMLSpanElement => {
    const badge = element("span", cls);
    badge.setAttribute("role", "img");
    setAttribute(badge, "data-badge", kind);
    setAttribute(badge, "data-land", land.id);
    setAttribute(badge, "aria-label", label);
    badge.append(atlasBadgeIcon(icon));
    tray.append(badge);
    return badge;
  };
  if (flags.hasGem) {
    const gemNoun = pin.gemsRemaining === 1 ? "Gem" : "Gems";
    appendBadge(
      "journal-atlas-badge is-gem", "gem",
      `${land.name}: ${pin.gemsRemaining} Star ${gemNoun} hidden`, "gem",
    );
  }
  if (flags.hasBoss) {
    const bosses = pin.activeBosses.map((boss) => boss.name).join(", ");
    appendBadge("journal-atlas-badge is-boss", "boss", `${land.name}: ${bosses} waiting`, "boss");
  }
  if (flags.hasGarden === true) {
    const gardenLabel = `${land.name}: ${pin.gardenNote ?? "Garden ready to harvest"}`;
    appendBadge("journal-atlas-badge is-garden", "garden", gardenLabel, "garden");
  }
  if (flags.hasComplete) {
    const label = pin.landComplete
      ? `${land.name} calm and 100% complete`
      : `${land.name} stickers complete`;
    const badge = appendBadge(
      "journal-atlas-badge is-complete journal-map-complete", "complete",
      label, pin.landComplete ? "complete-full" : "complete-stickers",
    );
    setAttribute(badge, "data-complete-kind", pin.landComplete ? "full" : "stickers");
  }
  return tray;
}
