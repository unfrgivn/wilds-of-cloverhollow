import { BIOME_FORMATIONS } from "./battle-formations";
import {
  baseCritterDodgePct, bestiaryRegionHint, BOSS_PHASE2_TIPS, CHECK_STYLE_LABELS, checkStyleInfo,
  CRITTER_REGION_HINTS, type BestiaryCategory, type BestiaryCheckStyle, type BestiaryEntry,
  type BestiaryFeeling, type BestiaryFilter, type BestiaryPhase2Tell, type BestiaryState,
  type BestiarySummary, type BestiaryWorld,
} from "./bestiary-catalog";
import { BOSS_PHASE2_PROFILES, isMiniBossId } from "./boss-ai";
import { mapLandName } from "./journal";
import type { Critter, FeelingId } from "./types";

export {
  baseCritterDodgePct, bestiaryRegionHint, BOSS_PHASE2_TIPS, CHECK_STYLE_LABELS, checkStyleInfo,
  CRITTER_REGION_HINTS, type BestiaryCategory, type BestiaryCheckStyle, type BestiaryEntry,
  type BestiaryFeeling, type BestiaryFilter, type BestiaryPhase2Tell, type BestiaryState,
  type BestiarySummary, type BestiaryWorld,
};

function feelingAnswerLabel(world: BestiaryWorld, feelingId: FeelingId): string {
  const answer = world.battle.feelings[feelingId].answer;
  if (answer === "soothe") return world.battle.commands.soothe.label;
  if (answer === "snack") return world.battle.commands.snack.label;
  for (const member of Object.values(world.party)) {
    if (member.command?.id === answer) return member.command.label;
  }
  return answer.length === 0 ? answer : `${answer.slice(0, 1).toUpperCase()}${answer.slice(1)}`;
}

function isBossCritter(critter: Critter): boolean {
  return isMiniBossId(critter.id) || critter.windUp !== null || critter.talk !== null;
}

function windUpTellFor(world: BestiaryWorld, critter: Critter, recurring: boolean): string {
  if (critter.windUp !== null) {
    const bubbles = critter.windUp.bubbles;
    const noun = bubbles === 1 ? "bubble" : "bubbles";
    return (
      `Puffs ${bubbles} ${noun} starting turn ${critter.windUp.start} ` +
      `(every ${critter.windUp.every} turns); match feelings or use Rainbow Lasso to pop them!`
    );
  }
  if (recurring) {
    return (
      `Wild roamer: calm ${world.battle.oldFriends.calms} times to become Old Friends ` +
      "and calm on sight."
    );
  }
  return (
    "Steady set-piece encounter: match its feelings or share a favourite treat for bonus calm."
  );
}

function phase2TellFor(critter: Critter): BestiaryPhase2Tell | null {
  const profile = BOSS_PHASE2_PROFILES[critter.id];
  if (profile === undefined) return null;
  const sigKind = profile.signatureCheck?.kind ?? critter.burst.check.kind;
  const sigStyle = checkStyleInfo(sigKind);
  return {
    phaseTitle: profile.phaseTitle, rhythmLabel: profile.rhythmLabel, signatureCheckKind: sigKind,
    signatureCheckLabel: sigStyle.label, tip: BOSS_PHASE2_TIPS[critter.id] ?? sigStyle.tip,
  };
}

export function buildBestiaryEntry(
  world: BestiaryWorld, state: BestiaryState, stickerId: string,
): BestiaryEntry | null {
  const entry = world.stickers.catalogue.find((item) => item.id === stickerId);
  if (entry === undefined) return null;
  const critter = world.critters[entry.critter];
  if (critter === undefined) return null;

  const species = critter.species;
  const category: BestiaryCategory = isBossCritter(critter) ? "boss" : "wild";
  const calms = state.calms[species] ?? 0;
  const calmed =
    state.stickers.includes(entry.id) ||
    state.critters[entry.critter] === "calm" ||
    calms > 0;
  const regionHint = bestiaryRegionHint(entry.id);

  if (!calmed) {
    return {
      stickerId: entry.id, critterId: critter.id, species, frame: entry.frame, category,
      calmed: false, displayName: "???", chaosName: null, level: null, baseDodgePct: null,
      regionHint, lands: [], calms: 0, oldFriend: false, feelings: [], favouriteTreats: [],
      checkStyle: null, windUpTell: null, phase2Tell: null, formations: [],
    };
  }

  const kindIds = new Set(
    Object.values(world.critters)
      .filter((candidate) => candidate.species === species)
      .map((candidate) => candidate.id),
  );
  const foundLandIds = new Set<string>();
  let recurring = false;
  for (const area of Object.values(world.areas)) {
    const hasSetPiece = area.critters.some((piece) => kindIds.has(piece.id));
    const hasRecurring = area.recurring?.dens.some(
      (den) => den.kinds.some((kind) => kindIds.has(kind)),
    ) === true;
    if (hasRecurring) recurring = true;
    if ((hasSetPiece || hasRecurring) && area.land !== undefined) {
      foundLandIds.add(area.land);
    }
  }
  const currentLand = world.areas[state.area]?.land ?? null;
  const isSet = (variable: string): boolean => world.storyVariable(state.ink, variable) === true;
  const revealed = world.lands
    .filter((land) => foundLandIds.has(land.id))
    .map((land) => mapLandName(land, currentLand, isSet))
    .filter((name) => name !== "???");
  const lands = revealed.length > 0 ? revealed : foundLandIds.size > 0 ? ["???"] : [];
  const oldFriend = recurring && calms >= world.battle.oldFriends.calms;
  const feelings: BestiaryFeeling[] = critter.feelings.map((id) => ({
    id, label: world.battle.feelings[id].label, answerLabel: feelingAnswerLabel(world, id),
  }));
  const favouriteTreats = world.treats
    .filter((treat) => treat.favourites.includes(species)).map((treat) => treat.name);
  const formations = BIOME_FORMATIONS.filter((formation) =>
    formation.critterIds.some((id) => kindIds.has(id)),
  ).map((formation) => formation.title);

  return {
    stickerId: entry.id, critterId: critter.id, species, frame: entry.frame, category,
    calmed: true, displayName: entry.name, chaosName: critter.name, level: critter.level,
    baseDodgePct: baseCritterDodgePct(world, critter.level), regionHint, lands, calms,
    oldFriend, feelings, favouriteTreats, checkStyle: checkStyleInfo(critter.burst.check.kind),
    windUpTell: windUpTellFor(world, critter, recurring),
    phase2Tell: category === "boss" ? phase2TellFor(critter) : null, formations,
  };
}

export function buildBestiarySummary(world: BestiaryWorld, state: BestiaryState): BestiarySummary {
  const entries: BestiaryEntry[] = [];
  for (const item of world.stickers.catalogue) {
    const entry = buildBestiaryEntry(world, state, item.id);
    if (entry !== null) entries.push(entry);
  }
  let calmedCount = 0, bossesCalmed = 0, bossesTotal = 0;
  for (const entry of entries) {
    if (entry.calmed) calmedCount += 1;
    if (entry.category === "boss") { bossesTotal += 1; if (entry.calmed) bossesCalmed += 1; }
  }
  return { calmedCount, totalCount: entries.length, bossesCalmed, bossesTotal, entries };
}

export function filterBestiaryEntries(
  entries: readonly BestiaryEntry[], filter: BestiaryFilter,
): BestiaryEntry[] {
  if (filter === "all") return [...entries];
  if (filter === "calmed") return entries.filter((entry) => entry.calmed);
  if (filter === "uncalmed") return entries.filter((entry) => !entry.calmed);
  return entries.filter((entry) => entry.category === "boss");
}
