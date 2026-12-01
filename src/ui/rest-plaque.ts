import "./rest-plaque.css";
import type { RestSpot } from "../core/rest";
import { weatherBiomeForArea, type WeatherBiome } from "../core/weather";
import { element, setAttribute, setText } from "./dom";
import {
  createPortraitMedallion, createPortraitMedallionStack, preloadPortraitMedallions,
} from "./portrait-medallion";

export type RestPartyCastId = "fae" | "maddie" | "sue" | "jordan";

export type RestPlaqueView = {
  visible: boolean; spot: RestSpot | null; areaName?: string; partyIds?: readonly string[];
};

const REST_COMPANION_ORDER: readonly Exclude<RestPartyCastId, "fae">[] = [
  "maddie", "sue", "jordan",
];
const REST_CAST_NAMES: Readonly<Record<RestPartyCastId, string>> = {
  fae: "Fae", maddie: "Maddie", sue: "Sue", jordan: "Jordan",
};

/** Returns canonical deduplicated party cast IDs for a Cozy Rest Spot (§1.2 spoiler-safe). */
export function restPartyCastIds(partyIds?: readonly string[]): RestPartyCastId[] {
  const seen = new Set(partyIds ?? []);
  return ["fae", ...REST_COMPANION_ORDER.filter((id) => seen.has(id))];
}

/** Formats the warm storybook subtitle for solo or multi-friend Cozy Rest Spot sitting. */
export function formatRestPartySubtitle(
  castIds: readonly RestPartyCastId[], areaName?: string,
): string {
  if (castIds.length <= 1) {
    const trimmed = areaName?.trim() ?? "";
    return trimmed !== "" ? `${trimmed} · Resting peacefully` : "Resting peacefully";
  }
  const names = castIds.map((id) => REST_CAST_NAMES[id]);
  const joined = names.length === 2 ? `${names[0]} & ${names[1]}`
    : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
  return `Resting together · ${joined}`;
}

export type RestPlaqueControl = { render: (view: RestPlaqueView) => void; hide: () => void };

const REST_SPOT_TITLES: Readonly<Record<string, string>> = {
  "plaza-sw-bench": "Fountain Bench", "plaza-ne-bench": "Sunlit Plaza Bench",
  "park-bench": "Meadow Park Bench", "bay-bench": "Seaside Bench",
  "lodge-rug": "Lodge Hearth Rug", "clubhouse-beanbag": "Clubhouse Beanbag",
  "sanctuary-blanket": "Sanctuary Picnic Blanket", "sue-cottage-rug": "Sue's Cottage Rug",
  "jordan-cabin-rug": "Jordan's Cabin Rug", "rosie-floral-rug": "Rosie's Floral Rug",
  "milo-starry-rug": "Starry Cozy Rug", "canopy-bridges-bough-bench": "Canopy Bough Bench",
  "starlight-nexus-clover-ring": "Starlight Clover Ring", "mill-loft-sun-beam": "Mill Loft Sunbeam",
};

const COMPASS_WORDS: Readonly<Record<string, string>> = {
  sw: "Southwest", ne: "Northeast", nw: "Northwest", se: "Southeast",
};

/** Converts any Cozy Rest Spot ID into a warm, human-friendly storybook title. */
export function formatRestSpotName(spotId: string, areaName?: string): string {
  const trimmed = spotId.trim().toLowerCase();
  if (trimmed === "") return areaName?.trim() || "Cozy Rest Spot";
  const curated = REST_SPOT_TITLES[trimmed];
  if (curated !== undefined) return curated;
  if (trimmed.startsWith("hot-springs-")) return "Alpine Hot Springs";
  const words = trimmed
    .split(/[-\s_]+/)
    .filter((part) => part.length > 0)
    .map((part) => {
      const compass = COMPASS_WORDS[part];
      if (compass !== undefined) return compass;
      return `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`;
    });
  return words.length > 0 ? words.join(" ") : (areaName?.trim() || "Cozy Rest Spot");
}

/** Mounts the peaceful non-blocking bottom-center Storybook Rest Plaque. */
export function createRestPlaque(root: HTMLElement): RestPlaqueControl {
  const plaque = element("aside", "sticker-ui rest-plaque", root);
  setAttribute(plaque, "role", "status");
  setAttribute(plaque, "aria-live", "polite");
  setAttribute(plaque, "aria-atomic", "true");
  plaque.hidden = true;

  const portraitSlot = element("span", "rest-plaque-portrait", plaque);
  setAttribute(portraitSlot, "aria-hidden", "true");

  const copy = element("div", "rest-plaque-copy", plaque);
  const head = element("div", "rest-plaque-head", copy);
  const titleNode = element("span", "rest-plaque-title", head);
  const chipNode = element("span", "rest-plaque-chip", head);
  setText(chipNode, "♥ Rested & Refreshed");
  const subNode = element("span", "rest-plaque-sub", copy);

  const hint = element("span", "rest-plaque-hint", plaque);
  const kbdHint = element("span", "rest-plaque-hint-kbd", hint);
  setText(kbdHint, "Move or Z to stand");
  const touchHint = element("span", "rest-plaque-hint-touch", hint);
  setText(touchHint, "Tap to stand");

  let lastCastKey = "";
  let lastKey = "";

  const hide = (): void => {
    if (lastKey === "0" && plaque.hidden) return;
    lastKey = "0";
    if (plaque.hasAttribute("aria-label")) plaque.removeAttribute("aria-label");
    if (plaque.hasAttribute("title")) plaque.removeAttribute("title");
    plaque.hidden = true;
  };

  return {
    hide,
    render: (view) => {
      const shown = view.visible && view.spot !== null;
      if (!shown || view.spot === null) {
        hide();
        return;
      }
      const biome: WeatherBiome = weatherBiomeForArea(view.spot.area);
      const title = formatRestSpotName(view.spot.id, view.areaName);
      const castIds = restPartyCastIds(view.partyIds);
      const castKey = castIds.join(",");
      const subtitle = formatRestPartySubtitle(castIds, view.areaName);
      const key = `1|${view.spot.id}|${biome}|${title}|${castKey}|${subtitle}`;
      if (key === lastKey && !plaque.hidden) return;
      lastKey = key;

      if (castKey !== lastCastKey) {
        lastCastKey = castKey;
        void preloadPortraitMedallions();
        portraitSlot.replaceChildren(
          castIds.length === 1
            ? createPortraitMedallion("fae", "happy", { size: 30, className: "rest-plaque-fae" })
            : createPortraitMedallionStack(castIds, "happy", {
                size: 26, className: "rest-plaque-stack",
              }),
        );
      }
      const summary = `${title} — ${subtitle}. Rested and refreshed.`;
      setAttribute(plaque, "data-biome", biome);
      setAttribute(plaque, "data-spot", view.spot.id);
      setAttribute(plaque, "data-party-count", String(castIds.length));
      setAttribute(plaque, "aria-label", summary);
      setAttribute(plaque, "title", summary);
      setText(titleNode, `RESTING · ${title}`);
      setText(subNode, subtitle);
      plaque.hidden = false;
    },
  };
}
