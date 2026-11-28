import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  isMysteryCutscene,
  isSoundCue,
  isStingerCue,
  JUKEBOX_ALBUM,
  jukeboxTracks,
  soundCues,
  soundtrackFor,
  STINGER_CUES,
  trackAlbumEntry,
  trackTitles,
  type Battle,
  type CutsceneState,
  type MusicTrack,
  type SoundCue,
  type State,
} from "../../src/core";
import { resolveCueRecipe } from "../../src/platform/audio-playback";
import { soundCueRecipe } from "../../src/platform/audio-recipes";
import {
  FOOTSTEP_CLIP_PATHS,
  FOOTSTEP_SURFACES,
  footstepCueRecipes,
  footstepStepVariation,
  footstepSurfaceOf,
  isFootstepCue,
  varyFootstepRecipe,
} from "../../src/platform/footstep-foley";
import { FRESH_START_TRACKS, resumeBarStep } from "../../src/platform/music";
import { scores } from "../../src/platform/scores";
import { wave3Scores } from "../../src/platform/scores-wave3";
import {
  STINGER_ARRANGEMENTS,
  STINGER_IDS,
  stingerCueRecipes,
  stingerDuration,
} from "../../src/platform/stingers";
import { TRACK_SCALES, trackScaleNotes } from "../../src/platform/voices";
import { chunkGroups } from "../../vite.config";

const content = loadContent();
const newGameFixture = content.fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing new-game fixture");
const baseState = createState(content.world, newGameFixture);

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function makeCutscene(
  id: string,
  tick = 0,
  tickSfx: SoundCue[] = [],
): CutsceneState {
  return {
    id,
    tick,
    stepIndex: 0,
    progress: { kind: "ticks", elapsed: 0 },
    camera: null,
    tempActors: [],
    actorOverrides: {},
    emotes: [],
    effects: [],
    propOverrides: {},
    flags: {},
    tickSfx,
    cancelHoldTicks: 0,
    dialogueWaiting: false,
  };
}

function makeBattle(critterId: string, overrides: Partial<Battle> = {}): Battle {
  return {
    critterId,
    den: null,
    entry: { x: 100, y: 100 },
    phase: "command",
    message: "",
    revealed: 0,
    selected: 0,
    command: null,
    energy: 5,
    calm: 0,
    rest: {},
    check: null,
    lastGrade: null,
    feelings: [],
    answered: false,
    lanternPeek: false,
    turn: 1,
    windUp: null,
    rewardSticker: null,
    phaseTicks: 0,
    ...overrides,
  };
}

describe("E25 Deliverable 1: Complete 40-Track Studio OST", () => {
  it("expands jukeboxTracks & JUKEBOX_ALBUM to 40 spoiler-free themes preserving adjacency", () => {
    expect(jukeboxTracks).toHaveLength(40);
    expect(new Set(jukeboxTracks).size).toBe(40);
    expect(JUKEBOX_ALBUM).toHaveLength(40);
    expect(JUKEBOX_ALBUM.map((entry) => entry.track)).toEqual([...jukeboxTracks]);

    // Existing opening sequence stays intact (indices 0..6).
    expect(jukeboxTracks.slice(0, 7)).toEqual([
      "title", "home", "cafe", "market", "parlor", "loft", "bloom",
    ]);
    // Wave 3 placements preserve all existing adjacencies.
    const bloomIdx = jukeboxTracks.indexOf("bloom");
    expect(jukeboxTracks.indexOf("morning-home")).toBe(bloomIdx + 1);
    expect(jukeboxTracks.indexOf("meadow-park")).toBe(bloomIdx + 2);
    expect(jukeboxTracks.indexOf("school")).toBe(bloomIdx + 3);

    const islandIdx = jukeboxTracks.indexOf("island");
    expect(jukeboxTracks.indexOf("coastal-trail")).toBe(islandIdx + 1);
    expect(jukeboxTracks.indexOf("pass")).toBe(islandIdx + 2);

    const tacoIdx = jukeboxTracks.indexOf("taco");
    expect(jukeboxTracks.indexOf("misty-path")).toBe(tacoIdx + 1);
    expect(jukeboxTracks.indexOf("enchanted")).toBe(tacoIdx + 2);

    expect(jukeboxTracks.at(-1)).toBe("morning");

    const wave3Ids = ["morning-home", "meadow-park", "coastal-trail", "misty-path"] as const;
    const expectedTitles = {
      "morning-home": "Pancake Sunbeams",
      "meadow-park": "Clover & Swings",
      "coastal-trail": "Sea-Glass Breeze",
      "misty-path": "Lantern in the Mist",
    } as const;

    for (const id of wave3Ids) {
      expect(trackTitles[id]).toBe(expectedTitles[id]);
      const entry = trackAlbumEntry(id);
      expect(entry.title).toBe(expectedTitles[id]);
      expect(entry.title).not.toMatch(/milo/i);
      expect(entry.region).not.toMatch(/milo/i);
      expect(entry.mood).not.toMatch(/milo/i);
      expect(scores[id]).toBe(wave3Scores[id]);
      expect(TRACK_SCALES[id]).toHaveLength(6);
      expect(trackScaleNotes(id)).toBe(TRACK_SCALES[id]);
      expect(FRESH_START_TRACKS.has(id)).toBe(false);
    }

    const allTracks: readonly MusicTrack[] = [...jukeboxTracks, "silent"];
    expect(Object.keys(TRACK_SCALES).sort()).toEqual([...allTracks].sort());

    // Bar-quantized resume for all 4 new themes.
    expect(resumeBarStep("morning-home", 37, 256, 16)).toBe(32);
    expect(resumeBarStep("meadow-park", 85, 256, 16)).toBe(80);
    expect(resumeBarStep("coastal-trail", 133, 256, 16)).toBe(128);
    expect(resumeBarStep("misty-path", 41, 192, 12)).toBe(36);
  });

  it("composes all 4 wave3Scores as lush 16-bar multi-voice chamber themes", () => {
    const specs = [
      {
        id: "morning-home",
        bpm: 92,
        stepsPerBar: 16,
        voices: ["harp", "celesta", "flute", "piano", "bass"],
      },
      {
        id: "meadow-park",
        bpm: 112,
        stepsPerBar: 16,
        voices: ["harp", "marimba", "flute", "woodblock", "shaker", "bass"],
      },
      {
        id: "coastal-trail",
        bpm: 102,
        stepsPerBar: 16,
        voices: ["harp", "marimba", "celesta", "flute", "shaker", "bass"],
      },
      {
        id: "misty-path",
        bpm: 82,
        stepsPerBar: 12,
        voices: ["harp", "celesta", "flute", "pad", "bass"],
      },
    ] as const;

    for (const spec of specs) {
      const score = wave3Scores[spec.id];
      expect(score.bpm, `${spec.id} bpm`).toBe(spec.bpm);
      expect(score.stepsPerBar, `${spec.id} stepsPerBar`).toBe(spec.stepsPerBar);
      expect(score.bars, `${spec.id} bars`).toBe(16);
      expect(score.tracks.map((track) => track.voice)).toEqual([...spec.voices]);

      const totalSteps = score.stepsPerBar * score.bars;
      const uniquePitches = new Set<number>();
      for (const track of score.tracks) {
        expect(track.gain, `${spec.id}:${track.voice} gain`).toBeGreaterThan(0);
        expect(track.gain, `${spec.id}:${track.voice} gain`).toBeLessThanOrEqual(1);
        expect(track.notes.length, `${spec.id}:${track.voice} notes`).toBeGreaterThanOrEqual(16);
        for (const [step, midi, dur, vel] of track.notes) {
          expect(step, `${spec.id}:${track.voice} step >= 0`).toBeGreaterThanOrEqual(0);
          expect(step, `${spec.id}:${track.voice} step < ${totalSteps}`).toBeLessThan(totalSteps);
          expect(midi, `${spec.id}:${track.voice} midi >= 36`).toBeGreaterThanOrEqual(36);
          expect(midi, `${spec.id}:${track.voice} midi <= 96`).toBeLessThanOrEqual(96);
          expect(dur, `${spec.id}:${track.voice} dur > 0`).toBeGreaterThan(0);
          expect(vel, `${spec.id}:${track.voice} vel > 0`).toBeGreaterThan(0);
          expect(vel, `${spec.id}:${track.voice} vel <= 1`).toBeLessThanOrEqual(1);
          uniquePitches.add(midi);
        }
      }
      expect(uniquePitches.size, `${spec.id} unique pitches`).toBeGreaterThanOrEqual(20);
    }
  });

  it("routes Wave 3 areas while preserving plaza, school interiors, bay, and enchanted", () => {
    const cases: readonly (readonly [string, MusicTrack, string])[] = [
      ["bedroom", "morning-home", "Pancake Sunbeams"],
      ["kitchen", "morning-home", "Pancake Sunbeams"],
      ["plaza", "home", "Cloverhollow Town"],
      ["park", "meadow-park", "Clover & Swings"],
      ["field", "meadow-park", "Clover & Swings"],
      ["school", "school", "Bell & Chalk"],
      ["east-hall", "school", "Bell & Chalk"],
      ["classroom", "school", "Bell & Chalk"],
      ["gym", "school", "Bell & Chalk"],
      ["bay", "bay", "Bubblegum Breeze"],
      ["boardwalk", "coastal-trail", "Sea-Glass Breeze"],
      ["trail", "coastal-trail", "Sea-Glass Breeze"],
      ["mist", "misty-path", "Lantern in the Mist"],
    ];
    for (const [area, track, title] of cases) {
      const state: State = { ...baseState, area };
      const projected = soundtrackFor(content.world, state, { titleOpen: false });
      expect({ track: projected.track, title: projected.title }, area).toEqual({ track, title });
    }

    const fizzyWorld = {
      ...content.world,
      storyVariable: (_ink: string, name: string) => (name === "forest_fizzy" ? true : undefined),
    };
    const calmWorld = {
      ...content.world,
      storyVariable: (_ink: string, name: string) => (name === "forest_fizzy" ? false : undefined),
    };
    expect(
      soundtrackFor(fizzyWorld, { ...baseState, area: "enchanted" }, { titleOpen: false }).track,
    ).toBe("enchanted");
    expect(
      soundtrackFor(calmWorld, { ...baseState, area: "enchanted" }, { titleOpen: false }).track,
    ).toBe("enchanted-calm");
  });
});

describe("E25 Deliverable 2: 5 Dramatic Cutscene Musical Stingers", () => {
  it("defines lush multi-voice arrangements & cozy recipes in [1.2, 2.8]s with zero square", () => {
    expect(STINGER_CUES).toHaveLength(5);
    expect(STINGER_IDS).toEqual(STINGER_CUES);

    for (const id of STINGER_CUES) {
      expect(isStingerCue(id)).toBe(true);
      expect(isSoundCue(id)).toBe(true);

      const arr = STINGER_ARRANGEMENTS[id];
      expect(stingerDuration(id)).toBe(arr.durationSec);
      expect(arr.durationSec, `${id} duration`).toBeGreaterThanOrEqual(1.2);
      expect(arr.durationSec, `${id} duration`).toBeLessThanOrEqual(2.8);
      expect(arr.filterStartHz).toBeGreaterThan(0);
      expect(arr.filterEndHz).toBeGreaterThan(arr.filterStartHz);
      expect(arr.filterQ).toBeGreaterThan(0);
      expect(arr.reverbMix).toBeGreaterThan(0);
      expect(arr.reverbMix).toBeLessThan(1);

      const voices = new Set(arr.notes.map((note) => note.voice));
      expect(voices.size, `${id} voice count`).toBeGreaterThanOrEqual(3);
      for (const note of arr.notes) {
        expect(note.offsetSec).toBeGreaterThanOrEqual(0);
        expect(note.durationSec).toBeGreaterThan(0);
        expect(note.midi).toBeGreaterThanOrEqual(36);
        expect(note.midi).toBeLessThanOrEqual(96);
        expect(note.gain).toBeGreaterThan(0);
        expect(note.gain).toBeLessThanOrEqual(0.35);
        expect(note.velocity).toBeGreaterThan(0);
        expect(note.velocity).toBeLessThanOrEqual(1);
      }

      const recipe = stingerCueRecipes[id];
      expect(soundCueRecipe(id)).toBe(recipe);
      expect(recipe.length).toBeGreaterThanOrEqual(5);
      const maxEnd = Math.max(...recipe.map((seg) => seg.offset + seg.duration));
      expect(maxEnd, `${id} recipe duration`).toBeGreaterThanOrEqual(1.2);
      expect(maxEnd, `${id} recipe duration`).toBeLessThanOrEqual(2.8);
      for (const seg of recipe) {
        expect(seg.wave).not.toBe("square");
        expect(seg.gain).toBeLessThanOrEqual(0.11);
        expect(seg.attack ?? 0).toBeGreaterThanOrEqual(0.004);
      }
    }
    expect(isStingerCue("coin")).toBe(false);
    expect(isMysteryCutscene("plaza-hood-sighting")).toBe(true);
    expect(isMysteryCutscene("sue-bay-intro")).toBe(false);
  });

  it("emits all 5 stingers cleanly on transitions without false positives or double-fire", () => {
    const idle: State = { ...baseState, tick: 10, cutscene: undefined };

    // 1. stinger-dawn on dawn-wakeup tick 0 -> 1, no repeat on tick 2, no double-fire with tickSfx.
    const dawn0: State = { ...idle, tick: 10, cutscene: makeCutscene("dawn-wakeup", 0) };
    const dawn1: State = { ...idle, tick: 11, cutscene: makeCutscene("dawn-wakeup", 1) };
    const dawn2: State = { ...idle, tick: 12, cutscene: makeCutscene("dawn-wakeup", 2) };
    expect(soundCues(dawn0, dawn1, content.world)).toContain("stinger-dawn");
    expect(soundCues(dawn1, dawn2, content.world)).not.toContain("stinger-dawn");

    const dawnExplicit: State = {
      ...idle,
      tick: 11,
      cutscene: makeCutscene("dawn-wakeup", 1, ["stinger-dawn"]),
    };
    expect(
      soundCues(dawn0, dawnExplicit, content.world).filter((c) => c === "stinger-dawn"),
    ).toHaveLength(1);

    // Also fires when finale transitions into "morning".
    const morningFinale: State = { ...idle, tick: 11, finale: "morning" };
    expect(soundCues(idle, morningFinale, content.world)).toContain("stinger-dawn");
    expect(
      soundCues(morningFinale, { ...morningFinale, tick: 12 }, content.world),
    ).not.toContain("stinger-dawn");

    // 2. stinger-hood on mystery cutscenes only.
    const hood0: State = { ...idle, tick: 10, cutscene: makeCutscene("plaza-hood-sighting", 0) };
    const hood1: State = { ...idle, tick: 11, cutscene: makeCutscene("plaza-hood-sighting", 1) };
    expect(soundCues(hood0, hood1, content.world)).toContain("stinger-hood");
    const sueIntro0: State = { ...idle, tick: 10, cutscene: makeCutscene("sue-bay-intro", 0) };
    const sueIntro1: State = { ...idle, tick: 11, cutscene: makeCutscene("sue-bay-intro", 1) };
    expect(soundCues(sueIntro0, sueIntro1, content.world)).not.toContain("stinger-hood");

    // 3. stinger-party-join when Sue or Jordan joins during non-finale play.
    const sueJoined: State = {
      ...idle,
      tick: 11,
      party: [
        ...idle.party,
        {
          id: "sue",
          xp: 0,
          x: 100,
          y: 100,
          facing: "down",
          motion: { distance: 0, moving: false },
          stillTicks: 0,
          trail: [],
        },
      ],
    };
    expect(soundCues(idle, sueJoined, content.world)).toContain("stinger-party-join");
    expect(
      soundCues(sueJoined, { ...sueJoined, tick: 12 }, content.world),
    ).not.toContain("stinger-party-join");
    expect(
      soundCues(idle, { ...sueJoined, finale: "morning" }, content.world),
    ).not.toContain("stinger-party-join");

    // 4. stinger-seal-open when seal_open flips false -> true.
    const sealWorld = {
      ...content.world,
      storyVariable: (ink: string, name: string) =>
        name === "seal_open" ? ink === "seal-after" : false,
    };
    expect(
      soundCues(
        { ...idle, ink: "seal-before" },
        { ...idle, tick: 11, ink: "seal-after" },
        sealWorld,
      ),
    ).toContain("stinger-seal-open");
    expect(
      soundCues(
        { ...idle, ink: "seal-after" },
        { ...idle, tick: 11, ink: "seal-after" },
        sealWorld,
      ),
    ).not.toContain("stinger-seal-open");

    // 5. stinger-milo-reveal on hooded-kid soothed (non-encore) and on milo_revealed flip.
    const hoodBattle: State = {
      ...idle,
      area: "enchanted",
      battle: makeBattle("hooded-kid", { phase: "talk" }),
    };
    const hoodSoothed: State = {
      ...hoodBattle,
      tick: 11,
      battle: makeBattle("hooded-kid", { phase: "soothed" }),
    };
    expect(soundCues(hoodBattle, hoodSoothed, content.world)).toContain("stinger-milo-reveal");

    // Encore rematch does NOT fire stinger-milo-reveal.
    const encoreSoothed: State = {
      ...hoodBattle,
      tick: 11,
      battle: makeBattle("hooded-kid", {
        phase: "soothed",
        encore: {
          bossId: "hooded-kid",
          modifiers: [],
          trophyId: "trophy-hood",
          trophyName: "Hooded Kid Encore",
          bonusCoins: 30,
        },
      }),
    };
    expect(soundCues(hoodBattle, encoreSoothed, content.world)).not.toContain(
      "stinger-milo-reveal",
    );

    const revealWorld = {
      ...content.world,
      storyVariable: (ink: string, name: string) =>
        name === "milo_revealed" ? ink === "revealed" : false,
    };
    expect(
      soundCues(
        { ...idle, ink: "hidden" },
        { ...idle, tick: 11, ink: "revealed" },
        revealWorld,
      ),
    ).toContain("stinger-milo-reveal");
  });
});

describe("E25 Deliverable 3: Organic Surface Footstep Foley", () => {
  it("defines 4-5 cozy acoustic layers per surface with deterministic organic variation", () => {
    expect(FOOTSTEP_SURFACES).toEqual([
      "grass", "sand", "wood", "snow", "stone", "tile", "carpet",
    ]);

    for (const surface of FOOTSTEP_SURFACES) {
      const cue = `footstep-${surface}` as const;
      expect(isFootstepCue(cue)).toBe(true);
      expect(footstepSurfaceOf(cue)).toBe(surface);
      const recipe = footstepCueRecipes[cue];
      expect(soundCueRecipe(cue)).toBe(recipe);
      expect(recipe.length, `${cue} layers`).toBeGreaterThanOrEqual(4);
      expect(recipe.length, `${cue} layers`).toBeLessThanOrEqual(5);
      for (const seg of recipe) {
        expect(seg.wave).not.toBe("square");
        expect(seg.attack ?? 0).toBeGreaterThanOrEqual(0.002);
        expect(seg.gain).toBeLessThanOrEqual(0.036);
      }

      const resolved = resolveCueRecipe(cue, "home", 42);
      const direct = varyFootstepRecipe(surface, 42);
      expect(resolved).toEqual(direct);
      expect(direct).toHaveLength(recipe.length);
    }

    expect(isFootstepCue("coin")).toBe(false);

    const seenPitch = new Set<number>();
    const seenTimbre = new Set<number>();
    const seenGain = new Set<number>();
    const seenSpread = new Set<number>();
    for (let tick = 0; tick < 60; tick += 1) {
      const v = footstepStepVariation(tick);
      expect(v).toEqual(footstepStepVariation(tick));
      expect(v.pitchFactor).toBeGreaterThanOrEqual(0.94);
      expect(v.pitchFactor).toBeLessThanOrEqual(1.06);
      expect(v.timbreFactor).toBeGreaterThanOrEqual(0.88);
      expect(v.timbreFactor).toBeLessThanOrEqual(1.12);
      expect(v.gainFactor).toBeGreaterThanOrEqual(0.9);
      expect(v.gainFactor).toBeLessThanOrEqual(1.08);
      expect(v.heelToeSpread).toBeGreaterThanOrEqual(0.92);
      expect(v.heelToeSpread).toBeLessThanOrEqual(1.08);
      seenPitch.add(v.pitchFactor);
      seenTimbre.add(v.timbreFactor);
      seenGain.add(v.gainFactor);
      seenSpread.add(v.heelToeSpread);
    }
    expect(seenPitch.size).toBeGreaterThan(20);
    expect(seenTimbre.size).toBeGreaterThan(20);
    expect(seenGain.size).toBeGreaterThan(20);
    expect(seenSpread.size).toBeGreaterThan(20);
  });

  it("ships all 7 level-matched CC0 MP3 footstep clips under 150 KB total with recipe", () => {
    const recipePath = resolve(process.cwd(), "art/recipes/footsteps.json");
    expect(existsSync(recipePath)).toBe(true);
    const parsed: unknown = JSON.parse(readFileSync(recipePath, "utf8"));
    const clips =
      typeof parsed === "object" &&
      parsed !== null &&
      "clips" in parsed &&
      Array.isArray(parsed.clips)
        ? parsed.clips
        : [];
    expect(clips).toHaveLength(7);

    let totalBytes = 0;
    const surfacesInRecipe = new Set<string>();
    for (const surface of FOOTSTEP_SURFACES) {
      const rel = FOOTSTEP_CLIP_PATHS[surface];
      expect(rel).toBe(`assets/audio/footsteps/${surface}.mp3`);
      const diskPath = resolve(process.cwd(), "public", rel);
      expect(existsSync(diskPath), diskPath).toBe(true);
      const size = statSync(diskPath).size;
      expect(size, `${surface} non-empty`).toBeGreaterThan(500);
      totalBytes += size;
    }
    for (const entry of clips) {
      if (typeof entry === "object" && entry !== null && "surface" in entry && "license" in entry) {
        surfacesInRecipe.add(String(entry.surface));
        expect(String(entry.license)).toMatch(/CC0/i);
      }
    }
    for (const surface of FOOTSTEP_SURFACES) {
      expect(surfacesInRecipe.has(surface), `${surface} in recipe`).toBe(true);
    }
    expect(totalBytes).toBeLessThan(150 * 1024);
  });
});

describe("E25 Architecture: Vite audio-scores Chunk Routing & Strict Line Caps", () => {
  it("routes Wave 3 scores, stingers, and footstep-foley cleanly into audio-scores", () => {
    const routed = [
      "/repo/src/platform/scores-wave3.ts",
      "/repo/src/platform/stingers.ts",
      "/repo/src/platform/footstep-foley.ts",
      "/repo/src/platform/scores.ts",
      "/repo/src/platform/scores-school.ts",
      "/repo/src/platform/audio-cue-recipes.ts",
      "/repo/src/platform/audio-playback.ts",
    ] as const;
    for (const path of routed) {
      expect(routeModule(path), path).toBe("audio-scores");
    }

    expect(routeModule("/repo/src/core/music.ts")).toBe("core-engine");
    expect(routeModule("/repo/src/main.ts")).toBeNull();
    expect(routeModule("/repo/src/platform/audio.ts")).toBeNull();
    expect(routeModule("/repo/src/platform/music.ts")).toBeNull();

    if (existsSync("dist/assets")) {
      const jsFiles = readdirSync("dist/assets").filter((name) => name.endsWith(".js"));
      const indexChunk = jsFiles.find((name) => name.startsWith("index-"));
      const audioChunk = jsFiles.find((name) => name.startsWith("audio-scores-"));
      expect(indexChunk, "production index chunk").toBeDefined();
      expect(audioChunk, "production audio-scores chunk").toBeDefined();
      if (indexChunk !== undefined) {
        expect(statSync(`dist/assets/${indexChunk}`).size).toBeLessThan(360 * 1024);
      }
      if (audioChunk !== undefined) {
        expect(statSync(`dist/assets/${audioChunk}`).size).toBeLessThan(500 * 1024);
      }
      for (const file of jsFiles) {
        if (file.startsWith("vendor-")) continue;
        expect(statSync(`dist/assets/${file}`).size, file).toBeLessThan(500 * 1024);
      }
    }
  });

  it("enforces every strict file line cap across modified and created modules", () => {
    expect(lineCount("src/core/music.ts")).toBeLessThan(520);
    expect(lineCount("src/platform/scores-wave3.ts")).toBeLessThan(460);
    expect(lineCount("src/platform/voice-catalog.ts")).toBeLessThan(580);
    expect(lineCount("src/platform/voices.ts")).toBeLessThan(390);
    expect(lineCount("src/platform/audio-cue-recipes.ts")).toBeLessThan(420);
    expect(lineCount("src/platform/audio-playback.ts")).toBeLessThan(290);
    expect(lineCount("src/platform/audio.ts")).toBeLessThan(440);
  });
});
