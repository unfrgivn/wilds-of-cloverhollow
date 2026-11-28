import type { State, World } from "../core";

const BASE_TITLE = "Wilds of Cloverhollow";

const ARCADE_TITLES: Record<NonNullable<State["arcade"]>["game"], string> = {
  claw: "Claw Machine",
  skee: "Skee-Ball",
  mole: "Boop-a-Mole",
  comet: "Comet Cruise",
  cook: "Clubhouse Microwave",
  fish: "Bubblegum Bay Fishing",
  taco: "Chef Mateo's Taco Truck",
};

const PLAYGROUND_TITLES: Record<
  NonNullable<NonNullable<State["playground"]>["active"]>["kind"],
  string
> = {
  swing: "Swinging",
  slide: "Sliding",
  seesaw: "Seesaw",
  sandbox: "Sandbox Dig",
  binoculars: "Scenic Vista",
};

export type DocumentTitleFlags = {
  titleOpen: boolean;
  creditsOpen: boolean;
  bookmarksOpen?: boolean;
  defeatOpen?: boolean;
  discoveryTitle?: string | null;
  photoMode?: boolean;
  encoreShrineOpen?: boolean;
  decorOpen?: boolean;
  workbenchTab?: "garden" | "snacks" | "upgrades" | null;
  workbenchOpen?: boolean;
};

/** Formats the browser tab title for the active screen, battle, minigame, cutscene, or area. */
export function formatDocumentTitle(
  world: Pick<World, "areas" | "critters">,
  state: Pick<State, "area" | "battle" | "arcade"> &
    Partial<Pick<State, "cutscene" | "playground">>,
  flags: DocumentTitleFlags,
): string {
  if (flags.bookmarksOpen === true) return `Storybook Saves · ${BASE_TITLE}`;
  if (flags.titleOpen || state.area === "harness") return BASE_TITLE;
  if (flags.creditsOpen) return `Thank You for Playing · ${BASE_TITLE}`;
  if (flags.defeatOpen === true) return `Catching a Breath · ${BASE_TITLE}`;
  if (
    flags.discoveryTitle !== undefined &&
    flags.discoveryTitle !== null &&
    flags.discoveryTitle !== ""
  ) {
    return `New Discovery: ${flags.discoveryTitle} · ${BASE_TITLE}`;
  }
  if (state.battle !== null) {
    if (state.battle.phase === "rest") return `Catching a Breath · ${BASE_TITLE}`;
    const name = world.critters[state.battle.critterId]?.name;
    if (name === undefined || name === "") return BASE_TITLE;
    if (state.battle.encore !== undefined) return `Starlight Encore: ${name} · ${BASE_TITLE}`;
    if (state.battle.foes !== undefined && state.battle.foes.length > 1) {
      const activeFoes = state.battle.foes.filter((foe) => !foe.soothed).length;
      if (activeFoes > 1) return `Calming ${name} +${activeFoes - 1} · ${BASE_TITLE}`;
    }
    return `Calming ${name} · ${BASE_TITLE}`;
  }
  if (state.arcade !== null) {
    return `${ARCADE_TITLES[state.arcade.game]} · ${BASE_TITLE}`;
  }
  const areaName = world.areas[state.area]?.name;
  const hasArea = areaName !== undefined && areaName !== "";
  if (state.cutscene !== undefined) {
    return hasArea ? `Story Scene · ${areaName} · ${BASE_TITLE}` : `Story Scene · ${BASE_TITLE}`;
  }
  if (flags.encoreShrineOpen === true) return `Dream Memory Shrine · ${BASE_TITLE}`;
  if (flags.workbenchTab === "garden") return `Magical Garden · ${BASE_TITLE}`;
  if (
    flags.workbenchTab === "snacks" ||
    flags.workbenchTab === "upgrades" ||
    flags.workbenchOpen === true
  ) {
    return `Inventor Workbench · ${BASE_TITLE}`;
  }
  if (flags.decorOpen === true) {
    return hasArea ? `Decorating ${areaName} · ${BASE_TITLE}` : `Decorating · ${BASE_TITLE}`;
  }
  if (flags.photoMode === true) {
    return hasArea ? `Photo Mode · ${areaName} · ${BASE_TITLE}` : `Photo Mode · ${BASE_TITLE}`;
  }
  const playgroundKind = state.playground?.active?.kind;
  if (playgroundKind !== undefined) {
    const label = PLAYGROUND_TITLES[playgroundKind];
    return hasArea ? `${label} · ${areaName} · ${BASE_TITLE}` : `${label} · ${BASE_TITLE}`;
  }
  return hasArea ? `${areaName} · ${BASE_TITLE}` : BASE_TITLE;
}
