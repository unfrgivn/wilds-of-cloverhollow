import arcadeGameData from "../../content/arcade.json";
import prizesData from "../../content/prizes.json";
import tunableData from "../../content/tunables.json";
import fountainFrogData from "../../content/critters/fountain-frog.json";
import frogData from "../../content/critters/frog.json";
import pupData from "../../content/critters/pup.json";
import catData from "../../content/critters/cat.json";
import raccoonData from "../../content/critters/raccoon.json";
import schoolRaccoonData from "../../content/critters/school-raccoon.json";
import bluebirdData from "../../content/critters/bluebird.json";
import hamsterData from "../../content/critters/hamster.json";
import bunnyData from "../../content/critters/bunny.json";
import lambData from "../../content/critters/lamb.json";
import hedgehogData from "../../content/critters/hedgehog.json";
import squirrelData from "../../content/critters/squirrel.json";
import gullData from "../../content/critters/gull.json";
import owlData from "../../content/critters/owl.json";
import arcadeKeeperData from "../../content/critters/arcade-keeper.json";
import lodgeKeeperData from "../../content/critters/lodge-keeper.json";
import lifeguardData from "../../content/critters/lifeguard.json";
import gymPupData from "../../content/critters/gym-pup.json";
import musicBirdData from "../../content/critters/music-bird.json";
import oakSquirrelData from "../../content/critters/oak-squirrel.json";
import hoodedKidData from "../../content/critters/hooded-kid.json";
import artTeacherData from "../../content/critters/art-teacher.json";
import crabData from "../../content/critters/crab.json";
import penguinData from "../../content/critters/penguin.json";
import principalData from "../../content/critters/principal.json";
import batData from "../../content/critters/bat.json";
import crystalMoleData from "../../content/critters/crystal-mole.json";
import moonOwlData from "../../content/critters/moon-owl.json";
import tacoChefData from "../../content/critters/taco-chef.json";
import dreamStagData from "../../content/critters/dream-stag.json";
import starMothData from "../../content/critters/star-moth.json";
import custodianData from "../../content/critters/custodian.json";
import millKeeperData from "../../content/critters/mill-keeper.json";
import quartzGuardianData from "../../content/critters/quartz-guardian.json";
import skiCaptainData from "../../content/critters/ski-captain.json";
import echoFoxData from "../../content/critters/echo-fox.json";
import quartzBadgerData from "../../content/critters/quartz-badger.json";
import harborMasterData from "../../content/critters/harbor-master.json";
import glassSculptorData from "../../content/critters/glass-sculptor.json";
import otterData from "../../content/critters/otter.json";
import pelicanData from "../../content/critters/pelican.json";
import charactersData from "../../content/characters.json";
import battleData from "../../content/battle.json";
import encoreData from "../../content/encore.json";
import gardenData from "../../content/garden.json";
import badgesData from "../../content/badges.json";
import skillsData from "../../content/skills.json";
import levelsData from "../../content/levels.json";
import treatsData from "../../content/treats.json";
import npcProfilesData from "../../content/npc-profiles.json";
import stickerData from "../../content/stickers.json";
import maddieData from "../../content/party/maddie.json";
import sueData from "../../content/party/sue.json";
import jordanData from "../../content/party/jordan.json";
import pondPupData from "../../content/party/pond-pup.json";
import acornSquirrelData from "../../content/party/acorn-squirrel.json";
import ribbonBunnyData from "../../content/party/ribbon-bunny.json";
import landsData from "../../content/lands.json";
import { CUTSCENE_FILES } from "./cutscene-manifest";
import { RAW_AREAS, RAW_FIXTURES } from "./raw-bundle";
import { createInkState, createStoryReader } from "../core/ink";
import { parsePropCatalogue, propRuleErrors } from "./props";
import { field } from "./parsers";
import {
  completeSurfaceMaps, parseArea, parseCharacters, parseFixture, parseLands, parseTunables,
} from "./area-parsers";
import { parseArcade } from "./arcade-parsers";
import {
  critterErrors, feelingErrors, parseBadges, parseBattleContent, parseCritter, parseEncoreContent,
  parseLevels, parsePartyMember, parseStickers, parseTreatBaskets, parseTreats, partyErrors,
  partyJoinErrors, talkErrors,
} from "./battle-parsers";
import { npcScheduleErrors, parseNpcProfiles } from "./npc-parsers";
import { parseCutscene } from "./cutscene-parsers";
import { parseGardenContent } from "./garden-parsers";
import { parseSkills } from "./skill-parsers";
import { endingContentErrors, parseStoryJson, storyTagErrors, storyTags } from "./story-checks";
import type {
  Area, Critter, CutsceneScript, Fixture, NpcProfile, PartyContent, World,
} from "../core";

export {
  parseArcade, parseClawCalibration, parseCometCalibration, parseCookCalibration,
  parseFishCalibration, parseMoleCalibration, parseSkeeCalibration, parseTacoCalibration,
} from "./arcade-parsers";
export {
  completeSurfaceMaps, parseArea, parseCharacters, parseFixture, parseGroundManifest,
  parseLands, parseMapCentres, parseTunables,
} from "./area-parsers";
export {
  critterErrors, feelingErrors, parseBadges, parseBattleContent, parseCritter, parseEncoreContent,
  parseLevels, parsePartyMember, parseStickers, parseTreatBaskets, parseTreats, partyErrors,
  partyJoinErrors, talkErrors,
} from "./battle-parsers";
export { npcScheduleErrors, parseNpcProfiles, parseNpcStroll } from "./npc-parsers";
export { parseCutscene, type CutsceneValidationContext } from "./cutscene-parsers";
export { parseGardenContent } from "./garden-parsers";
export { parseAreaPuzzles } from "./puzzle-parsers";
export { parseSkills } from "./skill-parsers";
export * from "./story-checks";

export const STORY_ASSET_PATH = "assets/story/main.ink.json";
export type StoryFetcher = (input: string) => Promise<Response>;

export function storyAssetUrl(baseUrl?: string): string {
  const envBase: unknown = import.meta.env?.BASE_URL;
  const raw = baseUrl !== undefined
    ? baseUrl
    : typeof envBase === "string" && envBase.trim().length > 0
      ? envBase
      : "./";
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "." || trimmed === "./") {
    return `./${STORY_ASSET_PATH}`;
  }
  const prefix = trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
  return `${prefix}${STORY_ASSET_PATH}`;
}

export async function fetchStoryJson(options?: {
  baseUrl?: string;
  fetcher?: StoryFetcher;
}): Promise<Record<string, unknown>> {
  const url = storyAssetUrl(options?.baseUrl);
  const fetcher: StoryFetcher = options?.fetcher ?? fetch;
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  }
  const data: unknown = await response.json();
  return parseStoryJson(data, url);
}

export function loadStoryFromDisk(): Record<string, unknown> {
  if (typeof process === "undefined" || typeof process.getBuiltinModule !== "function") {
    throw new Error(
      "loadContent() without options.story requires Node/Bun; use loadBrowserContent()",
    );
  }
  const fsMod = process.getBuiltinModule("node:fs");
  const pathMod = process.getBuiltinModule("node:path");
  const urlMod = process.getBuiltinModule("node:url");
  if (
    typeof fsMod?.readFileSync !== "function" ||
    typeof pathMod?.dirname !== "function" ||
    typeof pathMod?.resolve !== "function" ||
    typeof urlMod?.fileURLToPath !== "function"
  ) {
    throw new Error("Node/Bun builtin modules unavailable for loadStoryFromDisk()");
  }
  const currentDir = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
  const storyPath = pathMod.resolve(
    currentDir, "..", "..", "public", "assets", "story", "main.ink.json",
  );
  const raw: unknown = JSON.parse(fsMod.readFileSync(storyPath, "utf8"));
  return parseStoryJson(raw, storyPath);
}

export async function loadBrowserContent(options?: {
  baseUrl?: string;
  fetcher?: StoryFetcher;
}): Promise<{
  world: World;
  fixtures: Record<string, Fixture>;
}> {
  const story = await fetchStoryJson(options);
  return loadContent({ story, storyFile: storyAssetUrl(options?.baseUrl) });
}

export function loadContent(options?: {
  story?: unknown;
  storyFile?: string;
}): {
  world: World;
  fixtures: Record<string, Fixture>;
} {
  const levels = parseLevels(levelsData, "content/levels.json");
  const areas: Record<string, Area> = {};
  const surfaceData: Record<string, unknown> = {};
  for (const entry of RAW_AREAS) {
    const parsed = entry.props === undefined
      ? parseArea(entry.area, `content/areas/${entry.id}.json`)
      : parseArea(
          entry.area,
          `content/areas/${entry.id}.json`,
          parsePropCatalogue(entry.props, `content/props/${entry.id}.json`),
        );
    if (entry.id === "bay") {
      Object.defineProperty(parsed.spawns, "bus-stop", {
        value: { x: 355, y: 545, facing: "down" },
        enumerable: false,
      });
    }
    areas[parsed.id] = parsed;
    surfaceData[entry.id] = entry.surface;
  }
  const lands = parseLands(landsData, "content/lands.json");
  const story = options?.story !== undefined
    ? parseStoryJson(options.story, options.storyFile ?? STORY_ASSET_PATH)
    : loadStoryFromDisk();
  const critterFiles: [unknown, string][] = [
    [fountainFrogData, "fountain-frog"], [frogData, "frog"], [pupData, "pup"], [catData, "cat"],
    [raccoonData, "raccoon"], [schoolRaccoonData, "school-raccoon"], [bluebirdData, "bluebird"],
    [hamsterData, "hamster"], [bunnyData, "bunny"], [lambData, "lamb"], [hedgehogData, "hedgehog"],
    [squirrelData, "squirrel"], [gullData, "gull"], [owlData, "owl"],
    [arcadeKeeperData, "arcade-keeper"], [lodgeKeeperData, "lodge-keeper"],
    [lifeguardData, "lifeguard"], [gymPupData, "gym-pup"], [musicBirdData, "music-bird"],
    [oakSquirrelData, "oak-squirrel"], [hoodedKidData, "hooded-kid"],
    [artTeacherData, "art-teacher"], [crabData, "crab"], [penguinData, "penguin"],
    [principalData, "principal"], [batData, "bat"], [crystalMoleData, "crystal-mole"],
    [moonOwlData, "moon-owl"], [tacoChefData, "taco-chef"],
    [dreamStagData, "dream-stag"], [starMothData, "star-moth"],
    [custodianData, "custodian"], [millKeeperData, "mill-keeper"],
    [quartzGuardianData, "quartz-guardian"], [skiCaptainData, "ski-captain"],
    [echoFoxData, "echo-fox"], [quartzBadgerData, "quartz-badger"],
    [harborMasterData, "harbor-master"], [glassSculptorData, "glass-sculptor"],
    [otterData, "otter"], [pelicanData, "pelican"],
  ];
  const critters: Record<string, Critter> = {};
  for (const [data, name] of critterFiles) {
    const file = `content/critters/${name}.json`;
    const critter = parseCritter(data, file);
    field(critter.id === name, file, "id (it must be the file's name)");
    const levelData = levels.critters[critter.id];
    field(levelData !== undefined, file, "missing level table entry");
    if (levelData !== undefined)
      field(levelData.level === critter.level, file, "level must match content/levels.json");
    critters[critter.id] = critter;
  }
  const battle = parseBattleContent(battleData, "content/battle.json");
  const treats = parseTreats(treatsData, "content/treats.json", critters);
  const treatBaskets = parseTreatBaskets(treatsData, "content/treats.json", treats);
  const arcadeGames = parseArcade(arcadeGameData, prizesData);
  const stickers = parseStickers(stickerData, "content/stickers.json");
  const characters = parseCharacters(charactersData, "content/characters.json");
  const partyFiles: [unknown, string][] = [
    [maddieData, "maddie"], [sueData, "sue"], [jordanData, "jordan"],
    [pondPupData, "pond-pup"], [acornSquirrelData, "acorn-squirrel"],
    [ribbonBunnyData, "ribbon-bunny"],
  ];
  const party: Record<string, PartyContent> = {};
  for (const [data, name] of partyFiles) {
    const member = parsePartyMember(data, `content/party/${name}.json`);
    party[member.id] = member;
  }
  const storyVariable = createStoryReader(story);
  const initialInk = createInkState(story, 1);
  const badges = parseBadges(
    badgesData, "content/badges.json", stickers, (name) => storyVariable(initialInk, name),
  );
  const skills = parseSkills(skillsData, "content/skills.json", party);
  const joinProblems = partyJoinErrors(party, (name) => storyVariable(initialInk, name));
  if (joinProblems.length > 0) throw new Error(`content/party: ${joinProblems.join("; ")}`);
  const partyProblems = [...partyErrors(party, critters), ...feelingErrors(battle, party)];
  if (partyProblems.length > 0) throw new Error(`content/party: ${partyProblems.join("; ")}`);
  const fixtures: Record<string, Fixture> = {};
  for (const [name, data] of RAW_FIXTURES) {
    fixtures[name] = parseFixture(data, `content/fixtures/${name}.json`);
  }
  for (const [name, fixture] of Object.entries(fixtures))
    for (const id of fixture.party ?? [])
      if (party[id] === undefined)
        throw new Error(`content/fixtures/${name}.json: unknown party member ${id}`);
  const surfaces = completeSurfaceMaps(areas, surfaceData);
  const ruleProblems = propRuleErrors(areas, (name) => storyVariable(initialInk, name));
  if (ruleProblems.length > 0) throw new Error(`content/areas: ${ruleProblems.join("; ")}`);
  const critterProblems = critterErrors(areas, critters, stickers);
  if (critterProblems.length > 0)
    throw new Error(`content/critters: ${critterProblems.join("; ")}`);
  const garden = parseGardenContent(gardenData, "content/garden.json", critters, treats);
  const shopBadgePrices = Object.fromEntries(
    badges.badges.flatMap((item) =>
      item.unlock.kind === "shop" ? [[item.id, item.unlock.price]] : []),
  );
  const tagProblems = storyTagErrors(
    storyTags(story),
    areas,
    Object.fromEntries(arcadeGames.counter.prizes.map((item) => [item.prize, item.price])),
    Object.fromEntries(treats.map((item) => [item.id, item.price])),
    Object.fromEntries(treatBaskets.map((item) => [item.id, item.price])),
    Object.fromEntries(garden.seeds.map((item) => [item.id, item.price])),
    shopBadgePrices,
    new Set(badges.badges.map((item) => item.id)),
  );
  if (tagProblems.length > 0)
    throw new Error(`content/story/main.ink: ${tagProblems.join("; ")}`);
  const talkProblems = talkErrors(story, initialInk, Object.values(critters));
  if (talkProblems.length > 0)
    throw new Error(`content/critters: ${talkProblems.join("; ")}`);
  const endingProblems = endingContentErrors(story, areas);
  if (endingProblems.length > 0)
    throw new Error(`content/story/main.ink: ${endingProblems.join("; ")}`);
  const scheduleProblems = npcScheduleErrors(
    areas, critters, (name) => storyVariable(initialInk, name),
  );
  if (scheduleProblems.length > 0)
    throw new Error(`content/areas: ${scheduleProblems.join("; ")}`);
  const parsedProfiles = parseNpcProfiles(
    npcProfilesData, characters, areas, critters, party,
    (name) => storyVariable(initialInk, name),
  );
  const npcProfiles: Record<string, NpcProfile> = Object.fromEntries(
    parsedProfiles.profiles.map((profile) => [profile.id, profile]),
  );
  const cutsceneCtx = {
    areas, characters, party, story,
    storyVariable: (name: string) => storyVariable(initialInk, name),
  };
  const cutscenes: Record<string, CutsceneScript> = {};
  for (const [data, name] of CUTSCENE_FILES) {
    const parsed = parseCutscene(data, `content/cutscenes/${name}.json`, cutsceneCtx);
    cutscenes[parsed.id] = parsed;
  }
  return {
    world: {
      tunables: parseTunables(tunableData, "content/tunables.json"),
      areas, surfaces, lands, story, critters, battle, stickers, characters, party, storyVariable,
      arcade: arcadeGames, levels, treats, treatBaskets, npcProfiles,
      npcBanter: parsedProfiles.banter, partyBanter: parsedProfiles.partyBanter ?? [],
      toolEvents: parsedProfiles.toolEvents ?? [], cutscenes,
      encore: parseEncoreContent(encoreData, "content/encore.json", critters),
      garden,
      badges,
      skills,
    },
    fixtures,
  };
}
