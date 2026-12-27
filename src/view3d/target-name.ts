import { presentCritters, targetInteractable, type State, type World } from "../core";

/** Authored ids that would read badly as plain words. People and critters name themselves. */
const NAMES: Readonly<Record<string, string>> = {
  "notice_board": "Notice Board", "plaza-errand-board": "Errand Board",
  "ice-cream": "Ice Cream Cart", "lullaby-plaza": "Lullaby Stone",
  "lullaby-park": "Lullaby Stone", "park-errand-post": "Errand Post",
  "kite-ribbon-park": "Kite Ribbon", "town-sprout-playground": "Town Sprout",
  "pillow_journal": "Journal", "cat_bed": "Cat Bed", "milo-hoodie": "Hooded Kid",
  "school-board": "Notice Board", "art-wall": "Art Wall", "song-poster": "Song Poster",
  "music-window": "Window", "oak-branch": "Oak Branch", stash: "Leafy Nook",
  lever: "Bridge Lever", "art-room": "Art Room Door", "cafe-pastries": "Pastries",
  "cafe-menu": "Menu", "cafe-window": "Window", "market-produce": "Produce",
  "market-shelves": "Shelves", "market-berries": "Berries", "parlor-gelato": "Gelato",
  "parlor-menu": "Menu", "parlor-window": "Window", "boop-a-mole": "Boop-a-Mole",
  "skee-ball": "Skee-Ball", tower: "Bell Tower", "club-fridge": "Fridge", "club-garden": "Garden",
  "club-decor": "Decorations", "club-workbench": "Workbench",
  "club-magical-garden": "Magical Garden", "lookout-cache": "Lookout", "hills-gem": "Shiny Gem",
  "taco-flyer": "Taco Flyer",
};

function words(id: string): string {
  return id.split(/[-_]/).filter((part) => part !== "")
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`).join(" ");
}

/** A name a player would use for whatever Fae is facing. Never a raw content id. */
export function targetName(world: World, state: State, target: { id?: string }): string {
  const [kind = "", ...rest] = (target.id ?? "").split(":"); const key = rest.join(":");
  if (kind === "critter") {
    const critter = presentCritters(world, state).find((item) => item.key === key);
    return critter?.kind.calmName ?? "Critter";
  }
  if (kind === "npc") return world.npcProfiles[key]?.name ?? NAMES[key] ?? words(key);
  if (kind === "glow") return "Glowing Spot";
  return key === "" ? NAMES[kind] ?? words(kind) : words(key);
}

/** The prompt's verb with the name behind it, such as "TALK · Mom". */
export function namedPrompt(world: World, state: State, label: string): string {
  const target = targetInteractable(world, state);
  if (target === undefined || target.prompt === "Heart") return label;
  const name = targetName(world, state, target);
  return name === "" ? label : `${label} · ${name}`;
}
