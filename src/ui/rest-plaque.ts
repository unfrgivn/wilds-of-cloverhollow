import "./rest-plaque.css";
import type { RestSpot } from "../core/rest";
import { weatherBiomeForArea, type WeatherBiome } from "../core/weather";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export type RestPlaqueView = {
  visible: boolean;
  spot: RestSpot | null;
  areaName?: string;
};

export type RestPlaqueControl = {
  render: (view: RestPlaqueView) => void;
  hide: () => void;
};

const REST_SPOT_TITLES: Readonly<Record<string, string>> = {
  "plaza-sw-bench": "Fountain Bench",
  "plaza-ne-bench": "Sunlit Plaza Bench",
  "park-bench": "Meadow Park Bench",
  "bay-bench": "Seaside Bench",
  "lodge-rug": "Lodge Hearth Rug",
  "clubhouse-beanbag": "Clubhouse Beanbag",
  "sanctuary-blanket": "Sanctuary Picnic Blanket",
  "sue-cottage-rug": "Sue's Cottage Rug",
  "jordan-cabin-rug": "Jordan's Cabin Rug",
  "rosie-floral-rug": "Rosie's Floral Rug",
  "milo-starry-rug": "Starry Cozy Rug",
  "canopy-bridges-bough-bench": "Canopy Bough Bench",
  "starlight-nexus-clover-ring": "Starlight Clover Ring",
  "mill-loft-sun-beam": "Mill Loft Sunbeam",
};

const COMPASS_WORDS: Readonly<Record<string, string>> = {
  sw: "Southwest",
  ne: "Northeast",
  nw: "Northwest",
  se: "Southeast",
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
  const titleNode = element("span", "rest-plaque-title", copy);
  const chipNode = element("span", "rest-plaque-chip", copy);
  setText(chipNode, "♥ Rested & Refreshed");

  const hint = element("span", "rest-plaque-hint", plaque);
  const kbdHint = element("span", "rest-plaque-hint-kbd", hint);
  setText(kbdHint, "Move or Z to stand");
  const touchHint = element("span", "rest-plaque-hint-touch", hint);
  setText(touchHint, "Tap to stand");

  let mountedMedallion = false;
  let lastKey = "";

  const hide = (): void => {
    if (lastKey === "0" && plaque.hidden) return;
    lastKey = "0";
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
      const key = `1|${view.spot.id}|${biome}|${title}`;
      if (key === lastKey && !plaque.hidden) return;
      lastKey = key;

      if (!mountedMedallion) {
        mountedMedallion = true;
        void preloadPortraitMedallions();
        portraitSlot.replaceChildren(
          createPortraitMedallion("fae", "happy", { size: 30, className: "rest-plaque-fae" }),
        );
      }
      setAttribute(plaque, "data-biome", biome);
      setAttribute(plaque, "data-spot", view.spot.id);
      setText(titleNode, `RESTING · ${title}`);
      plaque.hidden = false;
    },
  };
}
