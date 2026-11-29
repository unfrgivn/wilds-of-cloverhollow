import type {
  Battle,
  BattleAmbush,
  BattleFoe,
  CheckSpec,
  CommandTargetScope,
  Critter,
  Grade,
  Point,
  State,
  Wild,
  World,
} from "./types";
import { initBattlePartyVitals, nextStandingActorIndex } from "./battle-vitals";
import { oldFriend } from "./encounter";
import { calmExperience } from "./levels";
import { battleParty } from "./party";
import { isSkillCommand, skillById } from "./skills";
import { currentLife, maxLife } from "./vitals";

export type BiomeFormation = {
  id: string;
  area: string;
  title: string;
  critterIds: readonly string[];
  signatureBurst?: CheckSpec;
  bigSignatureBurst?: CheckSpec;
};

export const BIOME_FORMATIONS: readonly BiomeFormation[] = [
  { id: "bay-pair", area: "bay", title: "Bay Splash Duo", critterIds: ["pup", "crab"] },
  {
    id: "woods-pair",
    area: "woods",
    title: "Woodland Mischief Duo",
    critterIds: ["raccoon", "squirrel"],
    signatureBurst: {
      kind: "which-one",
      showTicks: 32,
      shuffles: 4,
      swapTicks: 20,
      pickTicks: 120,
    },
    bigSignatureBurst: {
      kind: "which-one",
      showTicks: 28,
      shuffles: 5,
      swapTicks: 18,
      pickTicks: 110,
    },
  },
  { id: "pass-pair", area: "pass", title: "Snowdrift Duo", critterIds: ["penguin", "hamster"] },
  {
    id: "cavern-pair", area: "cavern", title: "Crystal Echo Duo",
    critterIds: ["bat", "crystal-mole"],
  },
  {
    id: "bay-trio", area: "bay", title: "Bubblegum Beach Jam",
    critterIds: ["pup", "crab", "bluebird"],
  },
  {
    id: "woods-trio",
    area: "woods",
    title: "Whispering Woods Ruckus",
    critterIds: ["raccoon", "squirrel", "bunny"],
    signatureBurst: {
      kind: "which-one", showTicks: 30, shuffles: 4, swapTicks: 19, pickTicks: 120,
    },
    bigSignatureBurst: {
      kind: "which-one", showTicks: 26, shuffles: 5, swapTicks: 17, pickTicks: 110,
    },
  },
  {
    id: "pass-trio", area: "pass", title: "Pinecone Avalanche Trio",
    critterIds: ["penguin", "hamster", "bluebird"],
  },
  {
    id: "arcade-encore",
    area: "arcade",
    title: "Mr. Pip's Jackpot Encore",
    critterIds: ["arcade-keeper", "pup"],
    signatureBurst: { kind: "whack", pops: 5, stayTicks: 28, gapTicks: 8 },
    bigSignatureBurst: { kind: "whack", pops: 6, stayTicks: 24, gapTicks: 7 },
  },
  { id: "park-pair", area: "park", title: "Meadow Bounce Duo", critterIds: ["pup", "lamb"] },
  {
    id: "park-trio", area: "park", title: "Meadow Pond Jamboree",
    critterIds: ["pup", "lamb", "fountain-frog"],
  },
  { id: "hills-pair", area: "hills", title: "Clover Hills Duo", critterIds: ["lamb", "hedgehog"] },
  {
    id: "hills-trio", area: "hills", title: "Starlight Hills Trio",
    critterIds: ["lamb", "hedgehog", "moon-owl"],
  },
  {
    id: "field-pair", area: "field", title: "Recess Rally Duo",
    critterIds: ["gym-pup", "oak-squirrel"],
  },
  {
    id: "island-pair", area: "island", title: "Starlight Shore Duo",
    critterIds: ["crab", "bluebird"],
  },
  {
    id: "island-trio", area: "island", title: "Starlight Cove Trio",
    critterIds: ["crab", "bluebird", "moon-owl"],
  },
  {
    id: "summit-pair", area: "summit", title: "Alpine Summit Duo",
    critterIds: ["penguin", "hamster"],
  },
  { id: "mist-pair", area: "mist", title: "Misty Hollow Duo", critterIds: ["moon-owl", "raccoon"] },
  {
    id: "mist-trio", area: "mist", title: "Misty Trail Mischief",
    critterIds: ["moon-owl", "raccoon", "cat"],
  },
  {
    id: "enchanted-trio", area: "enchanted", title: "Enchanted Canopy Trio",
    critterIds: ["moon-owl", "raccoon", "cat"],
  },
  { id: "lane-pair", area: "lane", title: "Sunberry Hop Duo", critterIds: ["bunny", "frog"] },
  {
    id: "lane-trio", area: "lane", title: "Sunberry Lane Parade",
    critterIds: ["bunny", "frog", "pup"],
  },
  {
    id: "crossing-pair", area: "crossing", title: "Willowbrook Dash Duo",
    critterIds: ["frog", "squirrel"],
  },
  {
    id: "crossing-trio", area: "crossing", title: "Willowbrook Crossing Crew",
    critterIds: ["frog", "squirrel", "bunny"],
  },
  { id: "boardwalk-pair", area: "boardwalk", title: "Salt-Marsh Breeze Duo",
    critterIds: ["bluebird", "crab"] },
  { id: "boardwalk-trio", area: "boardwalk", title: "Salt-Marsh Boardwalk Bash",
    critterIds: ["bluebird", "crab", "bunny"] },
  { id: "enchanted-canopy", area: "canopy-bridges", title: "Starlight Canopy Flutter",
    critterIds: ["star-moth", "moon-owl", "raccoon"] },
  { id: "cavern-mirrors-pair", area: "cavern-mirrors", title: "UV Prism Echo Duo",
    critterIds: ["echo-fox", "quartz-badger"] },
  { id: "cavern-mirrors-trio", area: "cavern-mirrors", title: "Crystal Geode Chorus",
    critterIds: ["echo-fox", "quartz-badger", "crystal-mole"] },
  { id: "kelp-cove-pair", area: "kelp-cove", title: "Kelp Tide Splash Duo",
    critterIds: ["otter", "pelican"] },
  { id: "kelp-cove-trio", area: "kelp-cove", title: "Whispering Kelp Trio",
    critterIds: ["otter", "pelican", "crab"] },
];

export function formationById(id: string): BiomeFormation | null {
  return BIOME_FORMATIONS.find((item) => item.id === id) ?? null;
}

export function allFormations(): readonly BiomeFormation[] {
  return BIOME_FORMATIONS;
}

export function formationPartnersForArea(areaId: string): BiomeFormation[] {
  return BIOME_FORMATIONS.filter((item) => item.area === areaId);
}

/**
 * Resolves a biome pair or trio formation for repeat visits so first-visit
 * single-foe story encounters and recorded golden sims remain 100% unchanged.
 */
export function resolveBiomeFormation(
  world: World,
  state: State,
  leadCritter: Critter,
  wildTouch: Wild | undefined,
): BiomeFormation | null {
  if (wildTouch === undefined) return null;
  if (oldFriend(world, state, leadCritter)) return null;
  const partyCount = battleParty(world, state.party).length;
  if (partyCount < 2) return null;
  const calms = state.calms[leadCritter.species] ?? 0;
  if (calms < 1) return null;
  const inArea = BIOME_FORMATIONS.filter(
    (item) =>
      item.area === state.area &&
      item.critterIds[0] === leadCritter.id &&
      item.critterIds.every((id) => {
        const entry = world.critters[id];
        return entry !== undefined && (state.calms[entry.species] ?? 0) >= 1;
      }),
  );
  if (inArea.length === 0) return null;
  if (calms === 2 && partyCount >= 3) {
    const trio = inArea.find((item) => item.critterIds.length === 3);
    if (trio !== undefined) return trio;
  }
  const pair = inArea.find((item) => item.critterIds.length === 2);
  return pair ?? inArea[0] ?? null;
}

export function battleFoes(world: World, battle: Battle): BattleFoe[] {
  if (battle.foes !== undefined && battle.foes.length > 0) return battle.foes;
  const critter = world.critters[battle.critterId];
  const calmMax = critter?.calmMax ?? 100;
  return [
    {
      critterId: battle.critterId,
      calm: battle.calm,
      calmMax,
      soothed: battle.calm >= calmMax,
      feelings: battle.feelings,
      windUp: battle.windUp,
    },
  ];
}

export function activeFoeIndices(foes: readonly BattleFoe[]): number[] {
  const indices: number[] = [];
  for (let index = 0; index < foes.length; index += 1) {
    if (foes[index]?.soothed === false) indices.push(index);
  }
  return indices;
}

export function activeTargetIndex(battle: Battle, foes: readonly BattleFoe[]): number {
  const chosen = battle.targetIndex;
  if (
    chosen !== undefined &&
    chosen >= 0 &&
    chosen < foes.length &&
    foes[chosen]?.soothed === false
  ) {
    return chosen;
  }
  const active = activeFoeIndices(foes);
  return active[0] ?? 0;
}

export function cycleTargetIndex(
  foes: readonly BattleFoe[],
  current: number,
  delta: number,
): number {
  const active = activeFoeIndices(foes);
  if (active.length <= 1) return active[0] ?? current;
  const pos = active.indexOf(current);
  if (pos < 0) return active[0] ?? 0;
  return active[(pos + delta + active.length) % active.length] ?? current;
}

export function allFoesSoothed(foes: readonly BattleFoe[]): boolean {
  return foes.length > 0 && foes.every((foe) => foe.soothed);
}

export function commandTargetScope(
  commandId: string,
  world?: Partial<Pick<World, "skills">>,
): CommandTargetScope {
  if (isSkillCommand(commandId)) {
    const skill = skillById(world ?? {}, commandId);
    if (skill !== null && skill.role === "offense") return skill.targetScope;
    return "single";
  }
  if (commandId === "cast") return "splash";
  if (commandId === "juggle") return "ricochet";
  if (
    commandId === "together" ||
    commandId === "combo:bubblegum-lasso-spin" ||
    commandId === "combo:rainbow-splash-juggle" ||
    commandId === "combo:cloverhollow-harmony"
  ) {
    return "all";
  }
  return "single";
}

export function foeCalmLimit(world: World, foe: BattleFoe): number {
  const critter = world.critters[foe.critterId];
  return critter !== undefined && critter.talk !== null ? critter.calmMax - 1 : foe.calmMax;
}

export function applySkillToFoes(
  world: World,
  foes: readonly BattleFoe[],
  targetIndex: number,
  commandId: string,
  primaryCalm: number,
  grade: Grade,
): { foes: BattleFoe[]; deltas: number[] } {
  const deltas = foes.map(() => 0);
  if (primaryCalm <= 0 || foes.length === 0) {
    return { foes: foes.map((foe) => ({ ...foe })), deltas };
  }
  const scope = commandTargetScope(commandId, world);
  const safeTarget =
    targetIndex >= 0 && targetIndex < foes.length && foes[targetIndex]?.soothed === false
      ? targetIndex
      : (activeFoeIndices(foes)[0] ?? 0);
  if (foes[safeTarget]?.soothed === false) deltas[safeTarget] = primaryCalm;
  if (scope === "splash") {
    const splash = Math.max(1, Math.round(primaryCalm * 0.5));
    for (let index = 0; index < foes.length; index += 1) {
      if (foes[index]?.soothed === false && Math.abs(index - safeTarget) === 1) {
        deltas[index] = splash;
      }
    }
  } else if (scope === "ricochet") {
    const others: number[] = [];
    for (let offset = 1; offset < foes.length; offset += 1) {
      const idx = (safeTarget + offset) % foes.length;
      if (foes[idx]?.soothed === false) others.push(idx);
    }
    if (grade === "great") {
      if (others[0] !== undefined) deltas[others[0]] = Math.max(1, Math.round(primaryCalm * 0.65));
      if (others[1] !== undefined) deltas[others[1]] = Math.max(1, Math.round(primaryCalm * 0.4));
    } else if (grade === "good") {
      if (others[0] !== undefined) deltas[others[0]] = Math.max(1, Math.round(primaryCalm * 0.45));
    }
  } else if (scope === "all") {
    const full = commandId === "together" || commandId === "combo:cloverhollow-harmony";
    const secondary = full ? primaryCalm : Math.max(1, Math.round(primaryCalm * 0.85));
    for (let index = 0; index < foes.length; index += 1) {
      if (index !== safeTarget && foes[index]?.soothed === false) deltas[index] = secondary;
    }
  }
  const updated = foes.map((foe, index): BattleFoe => {
    const gain = deltas[index] ?? 0;
    if (gain <= 0 || foe.soothed) return { ...foe };
    const calm = Math.min(foeCalmLimit(world, foe), foe.calm + gain);
    const soothed = calm >= foe.calmMax;
    if (soothed && foe.statuses !== undefined) {
      const { statuses: _dropped, ...cleanFoe } = foe;
      return { ...cleanFoe, calm, soothed };
    }
    return { ...foe, calm, soothed };
  });
  return { foes: updated, deltas };
}

export function applyFluteChorusToFoes(
  world: World,
  foes: readonly BattleFoe[],
  calmGain: number,
): BattleFoe[] {
  if (calmGain <= 0) return foes.map((foe) => ({ ...foe }));
  return foes.map((foe): BattleFoe => {
    if (foe.soothed) return { ...foe };
    const calm = Math.min(foeCalmLimit(world, foe), foe.calm + calmGain);
    const soothed = calm >= foe.calmMax;
    if (soothed && foe.statuses !== undefined) {
      const { statuses: _dropped, ...cleanFoe } = foe;
      return { ...cleanFoe, calm, soothed };
    }
    return { ...foe, calm, soothed };
  });
}

export type FormationRewardSummary = {
  coins: number;
  xp: number;
  newStickers: string[];
  primaryStickerName: string | null;
  calmIncrements: Record<string, number>;
};

export function formationRewards(
  world: World,
  state: State,
  foes: readonly BattleFoe[],
): FormationRewardSummary {
  let coins = 0;
  let xp = 0;
  const newStickers: string[] = [];
  let primaryStickerName: string | null = null;
  const calmIncrements: Record<string, number> = {};
  for (const foe of foes) {
    const critter = world.critters[foe.critterId];
    if (critter === undefined) continue;
    coins += critter.coins;
    xp += calmExperience(
      world.levels,
      critter.id,
      critter.windUp !== null,
      critter.id === "hooded-kid",
    );
    calmIncrements[critter.species] = (calmIncrements[critter.species] ?? 0) + 1;
    if (!state.stickers.includes(critter.sticker.id) && !newStickers.includes(critter.sticker.id)) {
      newStickers.push(critter.sticker.id);
      if (primaryStickerName === null) primaryStickerName = critter.sticker.name;
    }
  }
  return { coins, xp, newStickers, primaryStickerName, calmIncrements };
}

export function battleEnergyMax(
  world: Pick<World, "levels">,
  state: Pick<State, "xp">,
): number {
  return maxLife(world, state);
}

export type FormationBattleOptions = {
  den?: number | null;
  entry?: Point;
  formationId?: string;
  title?: string;
  signatureBurst?: CheckSpec;
  bigSignatureBurst?: CheckSpec;
  surpriseCalm?: number;
  turn?: number;
  ambush?: BattleAmbush;
  introMessage?: string;
  instantText?: boolean;
};

export function buildFormationBattle(
  world: World,
  state: State,
  critterIds: readonly string[],
  options: FormationBattleOptions = {},
): Battle {
  if (critterIds.length === 0) throw new Error("Formation battle requires at least one critter");
  const critters: Critter[] = critterIds.map((id) => {
    const entry = world.critters[id];
    if (entry === undefined) throw new Error(`Unknown formation critter: ${id}`);
    return entry;
  });
  const lead = critters[0];
  if (lead === undefined) throw new Error("Formation battle missing lead critter");
  const foes: BattleFoe[] = critters.map((critter, index) => {
    const calm = index === 0 && options.surpriseCalm !== undefined
      ? Math.min(critter.calmMax - 1, Math.max(0, options.surpriseCalm))
      : 0;
    return {
      critterId: critter.id,
      calm,
      calmMax: critter.calmMax,
      soothed: false,
      feelings: [],
      windUp: null,
    };
  });
  const names = critters.map((item) => item.name).join(" & ");
  const message = options.introMessage ?? (
    options.title !== undefined
      ? `${options.title}! ${names} bounce into view!`
      : critters.length === 1
        ? lead.lines.intro
        : `${names} bounce into view together!`
  );
  const partyVitals = initBattlePartyVitals(world, state);
  const energy = partyVitals.fae?.life ?? Math.max(1, currentLife(world, state));
  const actorIndex = nextStandingActorIndex(world, state, { energy, partyVitals }, 0);
  return {
    critterId: lead.id,
    den: options.den ?? null,
    entry: options.entry !== undefined ? { ...options.entry } : { ...state.player },
    phase: "intro",
    message,
    revealed: options.instantText === true ? message.length : 0,
    selected: 0,
    command: null,
    energy,
    partyVitals,
    calm: foes[0]?.calm ?? 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: options.turn ?? 1,
    actorIndex,
    windUp: null,
    talkMode: false,
    talk: null,
    talkTurns: 0,
    rewardSticker: null,
    phaseTicks: 0,
    foes,
    targetIndex: 0,
    ...(options.ambush === undefined ? {} : { ambush: options.ambush }),
    ...(options.formationId === undefined ? {} : { formationId: options.formationId }),
    ...(options.signatureBurst === undefined ? {} : { signatureBurst: options.signatureBurst }),
    ...(options.bigSignatureBurst === undefined
      ? {}
      : { bigSignatureBurst: options.bigSignatureBurst }),
  };
}
