import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as audio from "../../../src/platform/audio";
import * as audioSfxRouter from "../../../src/platform/audio-sfx-router";
import {
  loadContent,
  parseBattleContent,
  storyTagErrors,
} from "../../../src/content/load";
import { isActionFrame } from "../../../src/content/script";
import {
  applyHomeRecord,
  battleView,
  blankInput,
  createCheck,
  createState,
  HOME_RECORD_AREAS,
  isJukeboxTrack,
  isMysteryCutscene,
  isSoundCue,
  isStingerCue,
  JUKEBOX_ALBUM,
  jukeboxTracks,
  newCook,
  nextRandom,
  pickShuffleTrack,
  rollBurstDefenseGrade,
  setInkVariables,
  soundCues,
  soundtrackFor,
  STINGER_CUES,
  step,
  trackAlbumEntry,
  trackTitles,
  type ActionFrame,
  type AmbienceBed,
  type Battle,
  type CutsceneState,
  type JukeboxTrack,
  type MusicTrack,
  type SoundCue,
  type SoundtrackState,
  type State,
} from "../../../src/core";
import { createInkState, inkVariable, runInk, type InkFacts } from "../../../src/core/ink";
import { trackForArea } from "../../../src/core/music";
import { trackForArea as trackForAreaDirect } from "../../../src/core/music-areas";
import { weatherBiomeForArea, type CozyWeatherKind } from "../../../src/core/weather";
import { ambiencePan } from "../../../src/platform/ambience";
import {
  shouldResumeAudioOnVisible,
  soundCueRecipe as audioSoundCueRecipe,
  type AudioState,
} from "../../../src/platform/audio";
import {
  dramaEffectRecipes,
  type DramaAudioEffect,
} from "../../../src/platform/audio-cue-recipes-drama";
import {
  effectRecipe,
  effectRecipes,
  type CompanionAudioEffect,
} from "../../../src/platform/audio-effects";
import {
  ambientChatterSegments,
  extractBlipChar,
  resolveCueRecipe,
  scaleChoiceRecipe,
  scaleRecipePitch,
  voiceBlipSegments,
} from "../../../src/platform/audio-playback";
import {
  ambientChatterSegments as ambientChatterSegmentsDirect,
  extractBlipChar as extractBlipCharDirect,
  resolveCueRecipe as resolveCueRecipeDirect,
  scaleChoiceRecipe as scaleChoiceRecipeDirect,
  scaleRecipePitch as scaleRecipePitchDirect,
  voiceBlipSegments as voiceBlipSegmentsDirect,
} from "../../../src/platform/audio-cue-recipes-pitch";
import { soundCueRecipe, soundCueRecipes } from "../../../src/platform/audio-recipes";
import { worldCueRecipes } from "../../../src/platform/audio-cue-recipes-world";
import { chunkGroups } from "../../../vite.config";
import {
  DEFAULT_AUDIO_LEVEL,
  DEFAULT_MUSIC_LEVEL,
  gainForAmbienceLevel,
  gainForAudioLevel,
  gainForMusicLevel,
  readAudioPreferences,
  writeAudioPreferences,
} from "../../../src/platform/audio-settings";
import {
  FOOTSTEP_CLIP_PATHS,
  FOOTSTEP_SURFACES,
  footstepCueRecipes,
  footstepStepVariation,
  footstepSurfaceOf,
  isFootstepCue,
  varyFootstepRecipe,
} from "../../../src/platform/footstep-foley";
import {
  combineInputFrames,
  gamepadFrame,
  GamepadLatch,
  type StandardGamepad,
} from "../../../src/platform/gamepad";
import {
  createHomeRecordController,
  HOME_RECORD_PREF_KEY,
  parseHomeRecord,
  serializeHomeRecord,
} from "../../../src/platform/home-record-prefs";
import { keyboardFrame } from "../../../src/platform/keyboard";
import {
  FRESH_START_TRACKS,
  phraseDynamics,
  resumeBarStep,
  VOICE_PAN,
} from "../../../src/platform/music";
import * as music from "../../../src/platform/music";
import * as musicScheduler from "../../../src/platform/music-scheduler";
import {
  AMBIENCE_JOURNAL_FILTER_HZ,
  AMBIENCE_JOURNAL_GAIN_SCALE,
  AMBIENCE_OPEN_FILTER_HZ,
  battleTensionNotes,
  DUCK_FILTER_HZ,
  hzToMidi,
  JOURNAL_DUCK_GAIN,
  JOURNAL_FILTER_HZ,
  LANTERN_SHIMMER_GAIN,
  lanternShimmerNote,
  nextBarAdaptiveState,
  NORMAL_DUCK_GAIN,
  OPEN_FILTER_HZ,
  projectMusicMix,
  TENSION_PERCUSSION_BOOST,
  trackScaleMidi,
} from "../../../src/platform/music-mix";
import type { PreferenceAdapter } from "../../../src/platform/preference-store";
import { scores, type InstrumentVoice, type PlayableTrack } from "../../../src/platform/scores";
import { wave3Scores } from "../../../src/platform/scores-wave3";
import {
  STINGER_ARRANGEMENTS,
  STINGER_IDS,
  stingerCueRecipes,
  stingerDuration,
} from "../../../src/platform/stingers";
import { TouchInput } from "../../../src/platform/touch";
import { TRACK_SCALES, trackScaleNotes } from "../../../src/platform/voices";
import {
  resolveSoundtrackWeather,
  WEATHER_AMBIENCE_SPECS,
  weatherAmbiencePan,
  weatherAmbienceSpec,
} from "../../../src/platform/weather-ambience";
import { resolveSoundtrack, stepJukeboxTrack } from "../../../src/shell/feedback";
import {
  albumCategoryCounts,
  soundtrackTrackPosition,
} from "../../../src/ui/journal-jukebox-shell";
import { postcardMetadata, postcardWeatherLabel } from "../../../src/ui/postcard";

const content = loadContent();
const { world } = content;
const newGame = content.fixtures["new-game"];
const harness = content.fixtures.harness;
const plaza = content.fixtures.plaza;
if (newGame === undefined || harness === undefined || plaza === undefined) {
  throw new Error("Missing core audio fixtures");
}
const baseState = createState(world, newGame);
const none: ActionFrame = blankInput();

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

function makeCutscene(id: string, tick = 0, tickSfx: SoundCue[] = []): CutsceneState {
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

describe("gameplay sound cues, music room story, and lasso battle assist", () => {
  it("derives dialogue, journal, footstep, microwave, and battle check cues cleanly", () => {
    const positioned: State = { ...baseState, player: { x: 610, y: 345 }, facing: "up" };
    const opened = step(world, positioned, { ...none, confirm: true }).state;
    expect(soundCues(positioned, opened, world)).toContain("dialogue-open");
    const typed = step(world, step(world, opened, none).state, none).state;
    expect(soundCues(opened, typed, world)).toContain("dialogue-blip");
    expect(soundCues(baseState, step(world, baseState, { ...none, menu: true }).state, world))
      .toEqual(["journal-open"]);

    let walkState = createState(world, harness);
    const stepCues: string[] = [];
    for (let i = 0; i < 32; i += 1) {
      const next = step(world, walkState, { ...none, move: { x: 1, y: 0 } }).state;
      stepCues.push(...soundCues(walkState, next, world));
      walkState = next;
    }
    expect(stepCues).toEqual(["footstep-grass", "footstep-grass"]);
    const stopped = step(world, walkState, none).state;
    const blocked: State = {
      ...stopped,
      motion: { distance: stopped.motion.distance, moving: true },
    };
    expect(soundCues(stopped, blocked, world)).toEqual([]);

    const readyCook: State = { ...createState(world, harness), arcade: newCook("nuggets") };
    const cooking = step(world, readyCook, { ...none, confirm: true }).state;
    expect(soundCues(readyCook, cooking, world)).toEqual(["cook-start"]);
    const paused = step(world, cooking, none).state;
    expect(soundCues(cooking, paused, world)).toEqual(["cook-frozen"]);

    const frog = world.critters["fountain-frog"];
    if (frog === undefined || frog.burst.check.kind !== "chain") {
      throw new Error("missing fountain-frog chain check");
    }
    const plazaStart = createState(world, plaza);
    const hitStart: State = { ...plazaStart, player: { x: 1080, y: 820 }, facing: "left" };
    const battleHit = step(world, hitStart, { ...none, move: { x: -1, y: 0 } }).state;
    expect(soundCues(hitStart, battleHit, world)).toEqual(["battle-start"]);

    let chainState: State = {
      ...plazaStart,
      battle: makeBattle(frog.id, { phase: "check", check: createCheck(frog.burst.check, "fae") }),
    };
    let beats = 0;
    let hits = 0;
    for (const arrival of frog.burst.check.arrivals) {
      while (chainState.battle?.check?.tick !== arrival - 1)
        chainState = step(world, chainState, none).state;
      const next = step(world, chainState, { ...none, confirm: true }).state;
      const cues = soundCues(chainState, next, world);
      beats += cues.filter((c) => c === "battle-beat").length;
      hits += cues.filter((c) => c === "battle-hit").length;
      chainState = next;
    }
    expect(beats).toBe(frog.burst.check.arrivals.length);
    expect(hits).toBe(1);
  });

  it("plays music room xylophone story, emits chime/flute cues, and validates sound tags", () => {
    const quiet: InkFacts = {
      calmed: {},
      coins: 0,
      snacks: 0,
      prizes: [],
      plushesLeft: 0,
      tickets: 0,
    };
    const calmBird: InkFacts = { ...quiet, calmed: { "music-bird": true } };
    const playKnot = (ink: string, knot: string, facts = quiet, choices: number[] = []) => {
      const lines: string[] = [];
      const sounds: string[] = [];
      let res = runInk(world.story, ink, { type: "start", knot }, facts);
      let idx = 0;
      for (let i = 0; i < 60; i += 1) {
        if (res.line !== null) {
          lines.push(res.line.text);
          if (res.line.sound !== undefined) sounds.push(res.line.sound);
        }
        if (res.ended) break;
        res = res.choices.length > 0
          ? runInk(world.story, res.ink, { type: "choose", index: choices[idx++] ?? 0 }, facts)
          : runInk(world.story, res.ink, { type: "next" }, facts);
      }
      return { lines, sounds, ink: res.ink };
    };

    const freshInk = createInkState(world.story, 1);
    expect(storyTagErrors(["sound: kazoo"], {})).toEqual(['unknown sound in "sound: kazoo"']);
    const met = playKnot(freshInk, "music_teacher", calmBird);
    expect(inkVariable(world.story, met.ink, "song_start")).toBe(true);
    const heard = playKnot(met.ink, "music_bird_calm", calmBird);
    expect(heard.sounds).toEqual(["chime-red"]);
    const solved = playKnot(heard.ink, "xylophone", calmBird, [0, 1, 3, 0]);
    expect(solved.sounds).toEqual([
      "chime-red",
      "chime-yellow",
      "chime-blue",
      "chime-red",
      "flute",
    ]);
    expect(inkVariable(world.story, solved.ink, "has_flute")).toBe(true);
    expect(inkVariable(world.story, solved.ink, "recess")).toBe(true);
  });

  it("handles lassoAssist config, input mapping, Steady Snag, and wind-up popping", () => {
    const rawBattle: unknown = JSON.parse(readFileSync("content/battle.json", "utf8"));
    const parsed = parseBattleContent(rawBattle, "content/battle.json");
    expect(parsed.lassoAssist).toMatchObject({ calm: 15, coins: 4 });

    const pad = (buttons: readonly number[] = []): StandardGamepad => ({
      mapping: "standard",
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, (_, idx) => ({
        pressed: buttons.includes(idx),
        value: buttons.includes(idx) ? 1 : 0,
      })),
    });
    expect(keyboardFrame(new Set(["KeyR"])).lasso).toBe(true);
    expect(gamepadFrame([pad([4])]).lasso).toBe(true);
    const latch = new GamepadLatch();
    latch.update(gamepadFrame([pad([4])]));
    latch.update(blankInput());
    expect(latch.frame().lasso).toBe(true);
    const touch = new TouchInput();
    touch.tapButton("lasso");
    expect(touch.sample().lasso).toBe(true);
    expect(combineInputFrames(none, none, { ...none, lasso: true }).lasso).toBe(true);
    expect(isActionFrame({ ...none, lasso: true })).toBe(true);

    const plazaParty = content.fixtures["plaza-party"];
    if (plazaParty === undefined) throw new Error("missing plaza-party fixture");
    const base = createState(world, plazaParty);
    const start: State = {
      ...base,
      ink: setInkVariables(base.ink, { has_lasso: true }),
      battle: makeBattle("fountain-frog"),
    };
    const after = step(world, start, { ...none, lasso: true }).state;
    expect(after.battle).toMatchObject({ calm: 15, lassoUsed: true, lassoSteady: true });
    expect(after.coins).toBe(start.coins + 4);
    expect(soundCues(start, after, world)).toEqual(expect.arrayContaining(["lasso-twirl", "coin"]));
    expect(battleView(world, after)?.lassoAssist).toEqual({ available: false, windUp: false });

    const frog = world.critters["fountain-frog"];
    if (frog === undefined) throw new Error("missing fountain-frog");
    const burstProbe: State = { ...start, battle: makeBattle("fountain-frog", { phase: "burst" }) };
    let bigMissSeed = -1;
    for (let seed = 1; seed < 5000; seed += 1) {
      const [roll, afterBig] = nextRandom({ ...burstProbe, rng: seed });
      if (roll >= frog.burst.bigChance || burstProbe.battle === null) continue;
      const [grade] = rollBurstDefenseGrade(world, afterBig, burstProbe.battle, frog, false);
      if (grade === "miss") {
        bigMissSeed = seed;
        break;
      }
    }
    expect(bigMissSeed).toBeGreaterThan(0);
    const normalAfter = step(world, { ...burstProbe, rng: bigMissSeed },
      { ...none, confirm: true }).state;
    const steadyAfter = step(
      world,
      {
        ...burstProbe,
        rng: bigMissSeed,
        battle: burstProbe.battle === null ? null : { ...burstProbe.battle, lassoSteady: true },
      },
      { ...none, confirm: true },
    ).state;
    expect(steadyAfter.battle?.energy).toBe((normalAfter.battle?.energy ?? 0) + 1);
    expect(steadyAfter.rng).toBe(normalAfter.rng);

    const windUpStart: State = {
      ...start,
      battle: makeBattle("gull", {
        windUp: { feelings: ["grumpy", "hungry"], popped: [false, false], left: 2 },
      }),
    };
    const windUpAfter = step(world, windUpStart, { ...none, lasso: true }).state;
    expect(windUpAfter.battle?.windUp?.popped).toEqual([true, false]);
    expect(windUpAfter.coins).toBe(windUpStart.coins);
  });
});

describe("40-track OST routing, composed scores, stingers, and footstep foley", () => {
  it("routes title, areas, enchanted calm, battles, finale, and ducking cleanly", () => {
    expect(soundtrackFor(world, baseState, { titleOpen: true })).toEqual({
      track: "title",
      ambience: "none",
      duck: false,
      title: "Watercolor Morning",
    });

    const areaMap: Record<string, readonly [MusicTrack, AmbienceBed]> = {
      bedroom: ["morning-home", "none"],
      kitchen: ["morning-home", "none"],
      plaza: ["home", "town-breeze"],
      cafe: ["cafe", "cafe-murmur"],
      park: ["meadow-park", "town-breeze"],
      boardwalk: ["coastal-trail", "ocean"],
      sanctuary: ["sanctuary", "forest"],
      school: ["school", "none"],
      music: ["melody", "none"],
      "art-room": ["canvas", "none"],
      bay: ["bay", "ocean"],
      pass: ["pass", "mountain-wind"],
      lodge: ["lodge", "hearth"],
      cavern: ["cavern", "cavern-drips"],
      woods: ["woods", "forest"],
      clubhouse: ["clubhouse", "none"],
      arcade: ["arcade", "arcade-hum"],
      mist: ["misty-path", "enchanted-shimmer"],
      harness: ["silent", "none"],
    };
    for (const [area, [track, ambience]] of Object.entries(areaMap)) {
      expect(soundtrackFor(world, { ...baseState, area }, { titleOpen: false }), area).toEqual({
        track,
        ambience,
        duck: false,
        title: trackTitles[track],
      });
    }

    const fizzyWorld = {
      ...world,
      storyVariable: (_ink: string, name: string) => (name === "forest_fizzy" ? true : undefined),
    };
    const calmWorld = {
      ...world,
      storyVariable: (_ink: string, name: string) => (name === "forest_fizzy" ? false : undefined),
    };
    expect(soundtrackFor(fizzyWorld, { ...baseState, area: "enchanted" }, { titleOpen: false }))
      .toMatchObject({ track: "enchanted", title: "Misty Dream" });
    expect(soundtrackFor(calmWorld, { ...baseState, area: "enchanted" }, { titleOpen: false }))
      .toMatchObject({ track: "enchanted-calm", title: "Ancient Tree's Song" });

    expect(
      soundtrackFor(world, { ...baseState, battle: makeBattle("fountain-frog") },
        { titleOpen: false }).track,
    ).toBe("battle");
    expect(
      soundtrackFor(world, { ...baseState, battle: makeBattle("gull") },
        { titleOpen: false }).track,
    ).toBe("boss");
    expect(
      soundtrackFor(world, { ...baseState, battle: makeBattle("hooded-kid", { calm: 100 }) },
        { titleOpen: false }).track,
    ).toBe("talk");
    expect(
      soundtrackFor(world, { ...baseState, area: "plaza", journalOpen: true },
        { titleOpen: false }).duck,
    ).toBe(true);
    expect(
      soundtrackFor(world, { ...baseState, area: "bedroom", finale: "morning" },
        { titleOpen: false }),
    ).toMatchObject({ track: "morning", ambience: "town-breeze", duck: false });
  });

  it("verifies all 40 jukebox tracks, scores, scales, and Wave 3 bar-quantized resume", () => {
    expect(jukeboxTracks).toHaveLength(40);
    expect(new Set(jukeboxTracks).size).toBe(40);
    expect(JUKEBOX_ALBUM.map((e) => e.track)).toEqual([...jukeboxTracks]);

    const expectedNonSilent = Object.keys(trackTitles).filter((t) => t !== "silent");
    expect([...jukeboxTracks].sort()).toEqual([...expectedNonSilent].sort());
    expect(Object.keys(TRACK_SCALES).sort()).toEqual([...jukeboxTracks, "silent"].sort());

    for (const id of jukeboxTracks) {
      expect(trackTitles[id].trim().length, id).toBeGreaterThan(0);
      const entry = trackAlbumEntry(id);
      expect(entry.title).not.toMatch(/milo/i);
      const score = scores[id];
      expect(score.bpm).toBeGreaterThanOrEqual(60);
      expect(score.bpm).toBeLessThanOrEqual(160);
      expect(score.bars).toBeGreaterThanOrEqual(8);
      expect(score.tracks.length).toBeGreaterThanOrEqual(2);
      const totalSteps = score.stepsPerBar * score.bars;
      const pitches = new Set<number>();
      for (const track of score.tracks) {
        expect(track.gain).toBeGreaterThan(0);
        expect(track.gain).toBeLessThanOrEqual(1);
        for (const [stepIdx, midi, dur, vel] of track.notes) {
          expect(stepIdx).toBeGreaterThanOrEqual(0);
          expect(stepIdx).toBeLessThan(totalSteps);
          expect(dur).toBeGreaterThan(0);
          expect(midi).toBeGreaterThanOrEqual(24);
          expect(midi).toBeLessThanOrEqual(108);
          expect(vel).toBeGreaterThan(0);
          expect(vel).toBeLessThanOrEqual(1);
          pitches.add(midi);
        }
      }
      expect(pitches.size, id).toBeGreaterThanOrEqual(8);
      expect(trackScaleNotes(id).length, id).toBeGreaterThanOrEqual(5);
    }

    const wave3Ids: readonly ("morning-home" | "meadow-park" | "coastal-trail" | "misty-path")[] = [
      "morning-home",
      "meadow-park",
      "coastal-trail",
      "misty-path",
    ];
    for (const id of wave3Ids) {
      expect(scores[id]).toBe(wave3Scores[id]);
      expect(FRESH_START_TRACKS.has(id)).toBe(false);
    }
    expect(resumeBarStep("morning-home", 37, 256, 16)).toBe(32);
    expect(resumeBarStep("misty-path", 41, 192, 12)).toBe(36);
  });

  it("validates all 5 cutscene stingers and emits them on exact transitions without double-fire",
    () => {
      expect(STINGER_CUES).toHaveLength(5);
      expect(STINGER_IDS).toEqual(STINGER_CUES);
      for (const id of STINGER_CUES) {
        expect(isStingerCue(id)).toBe(true);
        expect(isSoundCue(id)).toBe(true);
        const arr = STINGER_ARRANGEMENTS[id];
        expect(stingerDuration(id)).toBe(arr.durationSec);
        expect(arr.durationSec).toBeGreaterThanOrEqual(1.2);
        expect(arr.durationSec).toBeLessThanOrEqual(2.8);
        expect(new Set(arr.notes.map((n) => n.voice)).size).toBeGreaterThanOrEqual(3);
        const recipe = stingerCueRecipes[id];
        expect(soundCueRecipe(id)).toBe(recipe);
        for (const seg of recipe) expect(seg.wave).not.toBe("square");
      }
      expect(isStingerCue("coin")).toBe(false);
      expect(isMysteryCutscene("plaza-hood-sighting")).toBe(true);
      expect(isMysteryCutscene("sue-bay-intro")).toBe(false);

      const idle: State = { ...baseState, tick: 10, cutscene: undefined };
      const dawn0: State = { ...idle, cutscene: makeCutscene("dawn-wakeup", 0) };
      const dawn1: State = { ...idle, tick: 11, cutscene: makeCutscene("dawn-wakeup", 1) };
      expect(soundCues(dawn0, dawn1, world)).toContain("stinger-dawn");
      expect(soundCues(dawn1, { ...dawn1, tick: 12, cutscene: makeCutscene("dawn-wakeup", 2) },
        world)).not.toContain("stinger-dawn");
      expect(soundCues(idle, { ...idle, tick: 11, finale: "morning" }, world))
        .toContain("stinger-dawn");

      const hood0: State = { ...idle, cutscene: makeCutscene("plaza-hood-sighting", 0) };
      const hood1: State = { ...idle, tick: 11, cutscene: makeCutscene("plaza-hood-sighting", 1) };
      expect(soundCues(hood0, hood1, world)).toContain("stinger-hood");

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
      expect(soundCues(idle, sueJoined, world)).toContain("stinger-party-join");
      expect(soundCues(idle, { ...sueJoined, finale: "morning" }, world))
        .not.toContain("stinger-party-join");

      const sealWorld = {
        ...world,
        storyVariable: (ink: string, name: string) =>
          name === "seal_open" ? ink === "seal-after" : false,
      };
      expect(
        soundCues({ ...idle, ink: "seal-before" }, { ...idle, tick: 11, ink: "seal-after" },
          sealWorld),
      ).toContain("stinger-seal-open");

      const hoodBattle: State = {
        ...idle,
        area: "enchanted",
        battle: makeBattle("hooded-kid", { phase: "talk" }),
      };
      expect(
        soundCues(
          hoodBattle,
          { ...hoodBattle, tick: 11, battle: makeBattle("hooded-kid", { phase: "soothed" }) },
          world,
        ),
      ).toContain("stinger-milo-reveal");
    },
  );

  it("synthesizes 7 organic surface footsteps with variation and ships CC0 clips on disk", () => {
    expect(FOOTSTEP_SURFACES).toEqual([
      "grass",
      "sand",
      "wood",
      "snow",
      "stone",
      "tile",
      "carpet",
    ]);
    let totalBytes = 0;
    for (const surface of FOOTSTEP_SURFACES) {
      const cue = `footstep-${surface}` as const;
      expect(isFootstepCue(cue)).toBe(true);
      expect(footstepSurfaceOf(cue)).toBe(surface);
      const recipe = footstepCueRecipes[cue];
      expect(recipe.length).toBeGreaterThanOrEqual(4);
      for (const seg of recipe) expect(seg.wave).not.toBe("square");
      expect(resolveCueRecipe(cue, "home", 42)).toEqual(varyFootstepRecipe(surface, 42));

      const diskPath = resolve(process.cwd(), "public", FOOTSTEP_CLIP_PATHS[surface]);
      expect(existsSync(diskPath), diskPath).toBe(true);
      totalBytes += statSync(diskPath).size;
    }
    expect(totalBytes).toBeLessThan(150 * 1024);

    const pitches = new Set<number>();
    for (let tick = 0; tick < 60; tick += 1) {
      const v = footstepStepVariation(tick);
      expect(v.pitchFactor).toBeGreaterThanOrEqual(0.94);
      expect(v.pitchFactor).toBeLessThanOrEqual(1.06);
      pitches.add(v.pitchFactor);
    }
    expect(pitches.size).toBeGreaterThan(20);
  });
});

describe("audio preferences, stereo soundstage, phrasing, and visibility resume", () => {
  it("loads/clamps audio preferences, computes gains, and decides visibility resume", () => {
    expect(readAudioPreferences(null)).toEqual({
      muted: false,
      level: DEFAULT_AUDIO_LEVEL,
      musicMuted: false,
      musicLevel: DEFAULT_MUSIC_LEVEL,
      ambienceMuted: false,
    });
    expect(readAudioPreferences("true").muted).toBe(true);
    expect(readAudioPreferences('{"muted":false,"level":0.01}').level).toBe(0.25);
    expect(readAudioPreferences('{"muted":false,"level":9}').level).toBe(1);
    const full = {
      muted: true,
      level: 0.5 as const,
      musicMuted: true,
      musicLevel: 0.25 as const,
      ambienceMuted: true,
    };
    expect(readAudioPreferences(writeAudioPreferences(full))).toEqual(full);
    expect(gainForAudioLevel(1)).toBe(0.18);
    expect(gainForMusicLevel(1)).toBe(0.2);
    expect(gainForAmbienceLevel(1)).toBe(0.065);

    const resumeCases: readonly [boolean, AudioState, boolean][] = [
      [false, "interrupted", true],
      [false, "suspended", true],
      [false, "running", false],
      [false, "closed", false],
      [false, "unavailable", false],
      [true, "interrupted", false],
      [true, "suspended", false],
    ];
    for (const [hidden, state, expected] of resumeCases) {
      expect(shouldResumeAudioOnVisible(hidden, state)).toBe(expected);
    }
  });

  it("balances VOICE_PAN, shapes phraseDynamics, and spatializes ambiencePan", () => {
    const allVoices: readonly InstrumentVoice[] = [
      "piano",
      "celesta",
      "marimba",
      "harp",
      "flute",
      "bass",
      "pad",
      "chip",
      "shaker",
      "woodblock",
    ];
    expect(Object.keys(VOICE_PAN).sort()).toEqual([...allVoices].sort());
    for (const voice of allVoices) {
      expect(VOICE_PAN[voice]).toBeGreaterThanOrEqual(-0.4);
      expect(VOICE_PAN[voice]).toBeLessThanOrEqual(0.4);
    }

    expect(phraseDynamics(4, 256, 1, "harp", 64)).toEqual(phraseDynamics(4, 256, 1, "harp", 64));
    expect(phraseDynamics(3, 256, 0, "piano", 60).gainScale)
      .toBeCloseTo(phraseDynamics(19, 256, 0, "piano", 60).gainScale, 8);
    expect(phraseDynamics(8, 256, 0, "bass", 48).microDelaySec).toBe(0);
    expect(phraseDynamics(0, 256, 0, "harp", 60).sparkleMidi).toBeNull();
    expect(phraseDynamics(0, 256, 1, "harp", 60).sparkleMidi).toBe(72);
    expect(phraseDynamics(0, 256, 1, "harp", 77).sparkleMidi).toBeNull();

    expect(ambiencePan("none", 7)).toBe(0);
    const forestSamples = Array.from({ length: 12 }, (_, seed) => ambiencePan("forest", seed));
    expect(forestSamples.some((p) => p < 0)).toBe(true);
    expect(forestSamples.some((p) => p > 0)).toBe(true);
    for (const pan of forestSamples) {
      expect(pan).toBeGreaterThanOrEqual(-0.55);
      expect(pan).toBeLessThanOrEqual(0.55);
    }
  });
});

describe("adaptive music mix, weather ambience, and home record player", () => {
  it("projects journal warm filter, lantern shimmer, battle tension, and UI foley recipes", () => {
    expect(
      projectMusicMix(world, { ...baseState, area: "plaza", journalOpen: true }, {
        titleOpen: false,
        jukeboxActive: false,
        track: "home",
        duck: true,
      }),
    ).toEqual({
      journalWarm: true,
      lanternLayer: false,
      tensionLayer: false,
      filterCutoffHz: JOURNAL_FILTER_HZ,
      duckGain: JOURNAL_DUCK_GAIN,
      ambienceFilterHz: AMBIENCE_JOURNAL_FILTER_HZ,
      ambienceGainScale: AMBIENCE_JOURNAL_GAIN_SCALE,
    });

    expect(
      projectMusicMix(world, { ...baseState, area: "plaza", journalOpen: false }, {
        titleOpen: false,
        jukeboxActive: false,
        track: "home",
        duck: true,
      }),
    ).toMatchObject({
      journalWarm: false,
      filterCutoffHz: DUCK_FILTER_HZ,
      duckGain: NORMAL_DUCK_GAIN,
      ambienceFilterHz: AMBIENCE_OPEN_FILTER_HZ,
    });

    expect(
      projectMusicMix(world, { ...baseState, area: "woods", lantern: true }, {
        titleOpen: false,
        jukeboxActive: false,
        track: "woods",
        duck: false,
      }).lanternLayer,
    ).toBe(true);
    expect(
      projectMusicMix(world, { ...baseState, area: "woods", lantern: true }, {
        titleOpen: false,
        jukeboxActive: true,
        track: "woods",
        duck: false,
      }),
    ).toMatchObject({ lanternLayer: false, filterCutoffHz: OPEN_FILTER_HZ });

    const gull = world.critters.gull;
    if (gull === undefined) throw new Error("missing gull");
    expect(
      projectMusicMix(
        world,
        { ...baseState, battle: makeBattle("gull", { calm: Math.ceil(gull.calmMax / 2) }) },
        { titleOpen: false, jukeboxActive: false, track: "boss", duck: false },
      ).tensionLayer,
    ).toBe(true);
    expect(TENSION_PERCUSSION_BOOST).toBe(1.18);

    expect(nextBarAdaptiveState(false, true, 5)).toBe(false);
    expect(nextBarAdaptiveState(false, true, 0)).toBe(true);
    expect(nextBarAdaptiveState(true, false, 7, true)).toBe(false);
    expect(hzToMidi(440)).toBe(69);
    expect(trackScaleMidi("home").every((m) => m >= 79 && m <= 93)).toBe(true);
    expect(lanternShimmerNote("home", 0, 16, 0)).toMatchObject({
      voice: "celesta",
      gain: LANTERN_SHIMMER_GAIN,
    });
    expect(battleTensionNotes("home", 0, 16, 0)).toEqual([]);
    expect(battleTensionNotes("boss", 0, 16, 0).some((n) => n.voice === "bass")).toBe(true);

    const organicEffects: readonly CompanionAudioEffect[] = [
      "paper-flip",
      "sticker-peel",
      "atlas-pin",
    ];
    for (const effect of organicEffects) {
      const recipe = effectRecipe(effect);
      expect(recipe.length).toBeGreaterThanOrEqual(3);
      for (const seg of recipe) {
        expect(seg.wave).not.toBe("square");
        expect(seg.gain).toBeLessThanOrEqual(0.06);
      }
    }
    expect(audioSoundCueRecipe("journal-open").find((s) => s.wave === "noise")?.attack).toBe(0.006);
  });

  it("defines weather ambience specs, stereo pan, indoor hushing, and postcard weather stamps",
    () => {
      const activeWeathers: readonly Exclude<CozyWeatherKind, "clear">[] = [
        "sunshower",
        "breeze-petals",
        "snow-flurry",
        "twilight-fireflies",
      ];
      expect(weatherAmbienceSpec("clear")).toBeNull();
      expect(weatherAmbiencePan("clear", 5)).toBe(0);
      for (const kind of activeWeathers) {
        const spec = weatherAmbienceSpec(kind);
        expect(spec).toBe(WEATHER_AMBIENCE_SPECS[kind]);
        if (spec !== null) {
          expect(["sine", "triangle"]).toContain(spec.waveform);
          expect(spec.bedGain).toBeLessThanOrEqual(0.05);
          const samples = Array.from({ length: 12 }, (_, seed) => weatherAmbiencePan(kind, seed));
          expect(samples.some((p) => p < 0) && samples.some((p) => p > 0)).toBe(true);
        }
      }

      const plazaState: State = { ...baseState, area: "plaza" };
      expect(resolveSoundtrackWeather(plazaState, "sunshower", true)).toBe("clear");
      expect(resolveSoundtrackWeather(plazaState, "sunshower", false)).toBe("sunshower");
      const indoorAreas = Object.keys(world.areas).filter(
        (id) => id !== "harness" && weatherBiomeForArea(id) === "indoor",
      );
      expect(indoorAreas.length).toBeGreaterThanOrEqual(19);
      for (const id of indoorAreas) {
        expect(resolveSoundtrackWeather({ ...plazaState, area: id }, "sunshower", false))
          .toBe("clear");
      }

      expect(postcardWeatherLabel("clear")).toBe("");
      expect(postcardWeatherLabel("sunshower")).toBe("Rainbow Sunshower");
      expect(
        postcardMetadata("plaza", "Cloverhollow Plaza", "Cloverhollow", ["Maddie"], "sunshower")
          .subcaption,
      ).toBe("Cloverhollow · with Maddie · Rainbow Sunshower");
    },
  );

  it("overrides bedroom/clubhouse music via Home Record prefs and shuffles deterministically",
    async () => {
      expect([...HOME_RECORD_AREAS].sort()).toEqual(["bedroom", "clubhouse"]);
      expect(isJukeboxTrack("festival")).toBe(true);
      expect(isJukeboxTrack("silent")).toBe(false);

      const bedroomBase: SoundtrackState = {
        track: "home",
        ambience: "none",
        duck: false,
        title: trackTitles.home,
      };
      expect(applyHomeRecord({ ...baseState, area: "bedroom" }, bedroomBase, "festival"))
        .toMatchObject({ track: "festival", title: "Cloverhollow Jubilee" });
      expect(applyHomeRecord({ ...baseState, area: "plaza" }, bedroomBase, "festival"))
        .toBe(bedroomBase);
      expect(
        applyHomeRecord(
          { ...baseState, area: "clubhouse", arcade: newCook("nuggets") },
          bedroomBase,
          "festival",
        ),
      ).toBe(bedroomBase);
      expect(
        resolveSoundtrack(world, { ...baseState, area: "bedroom" }, null, true, "festival")
          .soundtrack.track,
      ).toBe("title");

      const festIdx = jukeboxTracks.indexOf("festival");
      expect(stepJukeboxTrack(world, { ...baseState, area: "clubhouse" }, null, 1, false,
        "festival")).toBe(jukeboxTracks[(festIdx + 1) % jukeboxTracks.length]);

      expect(pickShuffleTrack([], null, 0)).toBeNull();
      const pool: readonly JukeboxTrack[] = ["festival", "arcade", "taco", "enchanted-calm"];
      for (let seed = 0; seed < 20; seed += 1) {
        const picked = pickShuffleTrack(pool, "festival", seed);
        expect(picked).not.toBe("festival");
        expect(pool).toContain(picked);
      }

      expect(HOME_RECORD_PREF_KEY).toBe("cloverhollow-home-record");
      expect(parseHomeRecord(serializeHomeRecord("canvas"))).toBe("canvas");
      expect(parseHomeRecord('{"track":"silent"}')).toBeNull();
      const stored = new Map<string, string>();
      const adapter: PreferenceAdapter = {
        get: async (key) => stored.get(key) ?? null,
        set: async (key, value) => {
          stored.set(key, value);
        },
      };
      const ctrl = createHomeRecordController(adapter);
      await ctrl.ready;
      ctrl.set("melody");
      await new Promise((r) => setTimeout(r, 0));
      const reloaded = createHomeRecordController(adapter);
      await reloaded.ready;
      expect(reloaded.get()).toBe("melody");
    },
  );

  it("re-exports zero-cycle audio-sfx-router and music-scheduler helpers identically", () => {
    expect(audio.shouldResumeAudioOnVisible).toBe(audioSfxRouter.shouldResumeAudioOnVisible);
    expect(audio.shouldResumeAudioOnVisible(false, "suspended")).toBe(true);
    expect(audio.shouldResumeAudioOnVisible(true, "suspended")).toBe(false);
    expect(audio.shouldResumeAudioOnVisible(false, "running")).toBe(false);

    expect(music.duckFilterCutoff).toBe(musicScheduler.duckFilterCutoff);
    expect(music.resumeBarStep).toBe(musicScheduler.resumeBarStep);
    expect(music.FRESH_START_TRACKS).toBe(musicScheduler.FRESH_START_TRACKS);
    expect(music.DUCK_FILTER_OPEN_HZ).toBe(musicScheduler.DUCK_FILTER_OPEN_HZ);
    expect(music.DUCK_FILTER_DUCKED_HZ).toBe(musicScheduler.DUCK_FILTER_DUCKED_HZ);
    expect(music.duckFilterCutoff(false)).toBe(musicScheduler.DUCK_FILTER_OPEN_HZ);
    expect(music.duckFilterCutoff(true)).toBe(musicScheduler.DUCK_FILTER_DUCKED_HZ);
    expect(musicScheduler.isPlayableTrack("silent")).toBe(false);
    expect(musicScheduler.isPlayableTrack("home")).toBe(true);
    expect(musicScheduler.compileScore(scores.home).totalSteps).toBe(
      scores.home.stepsPerBar * scores.home.bars,
    );

    const audioGroup = chunkGroups.find((group) => group.name === "audio-scores");
    expect(audioGroup?.test.test("/src/platform/audio-cue-recipes-world.ts")).toBe(true);
    const cueRecipesSrc = readFileSync("src/platform/audio-cue-recipes.ts", "utf8");
    const worldRecipesSrc = readFileSync("src/platform/audio-cue-recipes-world.ts", "utf8");
    expect(worldRecipesSrc).not.toContain("./audio-cue-recipes");
    expect(cueRecipesSrc.trimEnd().split("\n").length).toBeLessThan(225);
    expect(worldRecipesSrc.trimEnd().split("\n").length).toBeLessThan(200);
    const worldCueEntries = Object.entries(worldCueRecipes);
    expect(worldCueEntries.length).toBe(34);
    for (const [cue, recipe] of worldCueEntries) {
      expect(isSoundCue(cue), cue).toBe(true);
      if (isSoundCue(cue)) {
        expect(soundCueRecipes[cue], cue).toBe(recipe);
        expect(soundCueRecipe(cue).length, cue).toBeGreaterThan(0);
      }
    }
    expect(Object.keys(soundCueRecipes).length).toBeGreaterThanOrEqual(75);

    // Soundtrack Album Cutscene Stingers live audition progress sweep & tooltips (Milestone 542)
    const stingerUiSrc = readFileSync("src/ui/journal-jukebox-stingers.ts", "utf8");
    const stingerCss = readFileSync("src/ui/journal-jukebox-stingers.css", "utf8");
    expect(stingerUiSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(320);
    expect(stingerUiSrc.trimEnd().split("\n").length).toBeLessThan(165);
    expect(stingerUiSrc).toContain(
      "btn.title = `Play stinger ${numLabel}: ${meta.title} (${durationLabel})`;",
    );
    expect(stingerUiSrc).toContain('"journal-stinger-progress"');
    expect(stingerUiSrc).toContain('"journal-stinger-progress-fill"');
    expect(stingerUiSrc).toContain('setStyle(btn, "--stinger-duration", `${durationMs}ms`)');
    expect(stingerUiSrc).toContain('"is-sweeping"');
    expect(stingerCss).toContain(".journal-stinger-progress");
    expect(stingerCss).toContain(".journal-stinger-progress-fill");
    expect(stingerCss).toContain("#6b9e56");
    expect(stingerCss).toContain("-webkit-touch-callout: none");
    expect(stingerCss).toContain("@media (forced-colors: active)");
    expect(stingerCss).toContain("prefers-reduced-motion: reduce");
    expect(stingerCss).toContain('data-reduced-motion="on"');
    const sweepIdx = stingerCss.indexOf("@keyframes journal-stinger-sweep");
    expect(sweepIdx).toBeGreaterThan(-1);
    const sweepBlock = stingerCss.slice(sweepIdx, sweepIdx + 120);
    expect(sweepBlock).toContain("width: 0%");
    expect(sweepBlock).toContain("width: 100%");
    expect(sweepBlock).not.toMatch(/\bscale\s*\(/i);

    expect(trackForArea).toBe(trackForAreaDirect);
    expect(trackForArea("harness")).toBe("silent");
    expect(trackForArea("enchanted", undefined, { enchantedCalm: true })).toBe("enchanted-calm");
    expect(trackForArea("sanctuary", undefined, { festival: true })).toBe("festival");
    const musicCoreSrc = readFileSync("src/core/music.ts", "utf8");
    const musicAreasSrc = readFileSync("src/core/music-areas.ts", "utf8");
    expect(musicCoreSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(musicAreasSrc.trimEnd().split("\n").length).toBeLessThan(150);
    expect(musicAreasSrc).not.toMatch(/from\s+["']\.\/music["']/);
    expect(musicCoreSrc).toContain('from "./music-areas"');
    const matchedMusicAreas = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/core/music-areas.ts"));
    expect(matchedMusicAreas?.name).toBe("core-engine");

    // Milestone 567 & Milestone 617: Soundtrack Album Room Record jump chip tooltip + studio liner
    // strip ARIA role="status" & live BPM/instrumentation hover tooltip parity.
    const vizSrc = readFileSync("src/ui/journal-jukebox-visualizer.ts", "utf8");
    expect(vizSrc.trimEnd().split("\n").length).toBeLessThan(132);
    expect(vizSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
    expect(vizSrc).toContain("const jumpLabel = `Play pinned room record: ${title} (R)`;");
    expect(vizSrc).toContain('setAttribute(jumpBtn, "aria-label", jumpLabel);');
    expect(vizSrc).toContain('setAttribute(jumpBtn, "title", jumpLabel);');
    expect(vizSrc).toContain('setAttribute(tempo, "role", "status");');
    expect(vizSrc).toContain('setAttribute(tempo, "aria-live", "polite");');
    expect(vizSrc).toContain('setAttribute(tempo, "aria-atomic", "true");');
    expect(vizSrc).toContain(
      'const IDLE_LINER_SUMMARY = "40 original Cloverhollow themes — select any track to listen";',
    );
    expect(vizSrc).toContain(
      '`Playing at ${note.bpm} BPM (${note.bars}-bar loop): ${note.voices.join(", ")}`',
    );
    expect(vizSrc).toContain('setAttribute(tempo, "title", linerSummary);');
    expect(vizSrc).toContain('setAttribute(tempo, "aria-label", linerSummary);');
    expect(vizSrc).toContain('setAttribute(tempo, "title", IDLE_LINER_SUMMARY);');
    expect(vizSrc).toContain('setAttribute(tempo, "aria-label", IDLE_LINER_SUMMARY);');

    // Milestone 588: Soundtrack Album 40-track BPM & transport hover tooltips.
    const jukeboxCardSrc = readFileSync("src/ui/journal-jukebox-card.ts", "utf8");
    expect(jukeboxCardSrc.trimEnd().split("\n").length).toBeLessThan(205);
    expect(jukeboxCardSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(285);
    expect(jukeboxCardSrc).toContain(
      "btn.title = `Play track ${numLabel}: ${meta.title} (${meta.region} · ${liner.bpm} BPM)`;",
    );
    expect(jukeboxCardSrc).toContain('prevBtn.title = "Previous soundtrack track (,)";');
    expect(jukeboxCardSrc).toContain('nextBtn.title = "Next soundtrack track (.)";');

    // Grand Landmark Milestone 600: Soundtrack Album live category track counts & 40-track
    // position ARIA progressbar.
    const counts = albumCategoryCounts();
    const categoryKeys = ["town", "interiors", "wilds", "festive", "story"] as const;
    let sum = 0;
    for (const cat of categoryKeys) {
      expect(counts[cat], `category ${cat}`).toBeGreaterThan(0);
      sum += counts[cat];
    }
    expect(sum).toBe(JUKEBOX_ALBUM.length);
    expect(sum).toBe(40);

    expect(soundtrackTrackPosition(null)).toEqual({ index: 0, total: 40, label: "0/40" });
    const firstTrack = JUKEBOX_ALBUM[0]?.track;
    const lastTrack = JUKEBOX_ALBUM[JUKEBOX_ALBUM.length - 1]?.track;
    expect(firstTrack).toBeDefined();
    expect(lastTrack).toBeDefined();
    if (firstTrack !== undefined) {
      expect(soundtrackTrackPosition(firstTrack)).toEqual({
        index: 1,
        total: 40,
        label: "#01/40",
      });
    }
    if (lastTrack !== undefined) {
      expect(soundtrackTrackPosition(lastTrack)).toEqual({
        index: 40,
        total: 40,
        label: "#40/40",
      });
    }

    const jukeboxShellSrc = readFileSync("src/ui/journal-jukebox-shell.ts", "utf8");
    const jukeboxCss = readFileSync("src/ui/journal-jukebox.css", "utf8");
    expect(jukeboxShellSrc.trimEnd().split("\n").length).toBeLessThan(185);
    expect(jukeboxShellSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(275);
    expect(jukeboxShellSrc).toContain(
      'import { createJournalMeterBar, type JournalMeterBar } from "./journal-meter-bar";',
    );
    expect(jukeboxShellSrc).toContain(
      'titleWrap, "lavender", "Soundtrack album track position"',
    );
    expect(jukeboxShellSrc).toContain('trackMeter.root.classList.add("is-inline", "is-shelf");');
    expect(jukeboxShellSrc).toContain(
      "treasuresBtn.title = `Open Soundtrack Album (${JUKEBOX_ALBUM.length} original themes)`;",
    );
    expect(jukeboxShellSrc).toContain("const pos = soundtrackTrackPosition(activeTrack);");
    expect(jukeboxShellSrc).toContain("trackMeter.update(pos.index, pos.total, pos.label);");
    expect(jukeboxCss).toContain(".journal-jukebox-title-wrap .journal-meter-bar.is-shelf");
    expect(jukeboxCss).toContain("#6b9e56");
    expect(jukeboxCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(jukeboxCss).toContain("@media (forced-colors: active)");
    expect(jukeboxCss).toContain("prefers-reduced-motion: reduce");
    expect(jukeboxCss).toContain('data-reduced-motion="on"');
    expect(jukeboxCss).toContain("-webkit-touch-callout: none");
  });

  it("crafts 5-of-5 bespoke peak-safe overworld celebration audio fanfares within <=265 lines",
    () => {
      const celebrationEffects = [
        "ribbon-earned",
        "gem-found",
        "heart-shared",
        "party-join",
        "skill-learned",
      ] as const satisfies readonly CompanionAudioEffect[];

      const signatures = new Set<string>();
      for (const effect of celebrationEffects) {
        const recipe = effectRecipes[effect];
        expect(recipe, `${effect} exists in effectRecipes`).toBeDefined();
        expect(effectRecipe(effect), `${effect} lookup matches`).toBe(recipe);
        expect(recipe.length, `${effect} note count`).toBeGreaterThanOrEqual(5);
        const freqs: number[] = [];
        for (const seg of recipe) {
          expect(seg.wave, `${effect} avoids harsh square wave`).not.toBe("square");
          expect(seg.duration, `${effect} positive duration`).toBeGreaterThan(0);
          expect(seg.gain, `${effect} positive gain`).toBeGreaterThan(0);
          expect(seg.gain, `${effect} peak-safe <= 0.085`).toBeLessThanOrEqual(0.085);
          expect(seg.gain, `${effect} peak-safe <= 0.1`).toBeLessThanOrEqual(0.1);
          if (seg.wave !== "noise") freqs.push(seg.frequency);
        }
        signatures.add(`${recipe.length}:${freqs.join(",")}`);
      }
      expect(signatures.size).toBe(5);

      const tonalFreqs = (effect: CompanionAudioEffect): number[] =>
        effectRecipes[effect].flatMap((s) => (s.wave === "noise" ? [] : [s.frequency]));
      expect(tonalFreqs("gem-found")).toEqual([659.25, 987.77, 1318.51, 1661.22, 2637]);
      expect(tonalFreqs("heart-shared")).toEqual([349.23, 440, 523.25, 659.25, 880]);
      expect(tonalFreqs("party-join")).toEqual([392, 493.88, 587.33, 783.99, 987.77, 196]);
      expect(tonalFreqs("skill-learned")).toEqual([
        523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98,
      ]);

      const audioEffectsLines = readFileSync("src/platform/audio-effects.ts", "utf8")
        .trimEnd()
        .split("\n").length;
      expect(audioEffectsLines).toBeLessThanOrEqual(235);
      expect(audioEffectsLines).toBeLessThanOrEqual(265);
    },
  );

  it("splits audio-cue-recipes-drama with zero cycles and 13-of-13 peak-safe fanfares (M627)",
    () => {
      const matched = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((group) => group.test.test("/src/platform/audio-cue-recipes-drama.ts"));
      expect(matched?.name).toBe("audio-scores");

      const dramaSrc = readFileSync("src/platform/audio-cue-recipes-drama.ts", "utf8");
      const effectsSrc = readFileSync("src/platform/audio-effects.ts", "utf8");
      expect(dramaSrc).not.toMatch(/from\s+["']\.\/audio-effects["']/);
      expect(dramaSrc).not.toMatch(/^import\s+\{[^}]*\}\s+from\s+["']\.\/audio-recipes["']/m);
      expect(dramaSrc).toContain('import type { AudioRecipe } from "./audio-recipes";');
      expect(effectsSrc).toContain('from "./audio-cue-recipes-drama"');
      expect(dramaSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(125);
      expect(dramaSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);
      expect(effectsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(235);
      expect(effectsSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(265);

      const allDramaEffects = [
        "gem-found",
        "heart-shared",
        "party-join",
        "skill-learned",
        "boss-phase2",
        "ally-revive",
        "bubble-block",
        "shield-up",
        "arcade-best",
        "counter-bell",
        "encore-sparkle",
        "treat-saver",
        "encore-trophy",
      ] as const satisfies readonly DramaAudioEffect[];
      expect(allDramaEffects).toHaveLength(13);
      expect(Object.keys(dramaEffectRecipes).sort()).toEqual([...allDramaEffects].sort());

      const signatures = new Set<string>();
      for (const effect of allDramaEffects) {
        const recipe = dramaEffectRecipes[effect];
        expect(effectRecipes[effect], `${effect} spread in effectRecipes`).toBe(recipe);
        expect(effectRecipe(effect), `${effect} lookup matches`).toBe(recipe);
        expect(recipe.length, `${effect} segment count`).toBeGreaterThanOrEqual(4);
        const freqs: string[] = [];
        for (const seg of recipe) {
          expect(seg.wave, `${effect} avoids harsh square wave`).not.toBe("square");
          expect(seg.duration, `${effect} positive duration`).toBeGreaterThan(0);
          expect(seg.gain, `${effect} positive gain`).toBeGreaterThan(0);
          expect(seg.gain, `${effect} peak-safe <= 0.085`).toBeLessThanOrEqual(0.085);
          expect(seg.attack ?? 0, `${effect} smooth attack`).toBeGreaterThan(0);
          freqs.push(seg.wave === "noise" ? `noise:${seg.lowpass}` : `${seg.frequency}`);
        }
        signatures.add(`${recipe.length}:${freqs.join(",")}`);
      }
      expect(signatures.size).toBe(13);

      const tonalFreqs = (effect: DramaAudioEffect): number[] =>
        effectRecipes[effect].flatMap((s) => (s.wave === "noise" ? [] : [s.frequency]));
      expect(tonalFreqs("boss-phase2")).toEqual([293.66, 349.23, 440, 587.33, 698.46, 1174.66]);
      expect(tonalFreqs("ally-revive")).toEqual([392, 493.88, 587.33, 739.99, 987.77]);
      expect(tonalFreqs("bubble-block")).toEqual([523.25, 783.99, 1046.5]);
      expect(effectRecipes["bubble-block"].some((s) => s.wave === "noise")).toBe(true);
      expect(tonalFreqs("shield-up")).toEqual([329.63, 493.88, 659.25, 783.99]);
      expect(tonalFreqs("arcade-best")).toEqual([523.25, 659.25, 783.99, 880, 1046.5, 2093]);
      expect(tonalFreqs("counter-bell")).toEqual([880, 1318.51, 1760, 2637.02]);
      expect(tonalFreqs("encore-sparkle")).toEqual([698.46, 880, 1046.5, 1396.91]);
      expect(tonalFreqs("treat-saver")).toEqual([587.33, 739.99, 880, 1174.66]);
      expect(tonalFreqs("encore-trophy")).toEqual([392, 493.88, 587.33, 739.99, 880, 1174.66]);
    },
  );

  it("splits audio-cue-recipes-pitch with zero cycles and Web-Audio-free helpers (M649)", () => {
    expect(extractBlipChar).toBe(extractBlipCharDirect);
    expect(voiceBlipSegments).toBe(voiceBlipSegmentsDirect);
    expect(ambientChatterSegments).toBe(ambientChatterSegmentsDirect);
    expect(scaleChoiceRecipe).toBe(scaleChoiceRecipeDirect);
    expect(scaleRecipePitch).toBe(scaleRecipePitchDirect);
    expect(resolveCueRecipe).toBe(resolveCueRecipeDirect);

    const matched = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((group) => group.test.test("/src/platform/audio-cue-recipes-pitch.ts"));
    expect(matched?.name).toBe("audio-scores");

    const playbackSrc = readFileSync("src/platform/audio-playback.ts", "utf8");
    const pitchSrc = readFileSync("src/platform/audio-cue-recipes-pitch.ts", "utf8");
    expect(playbackSrc.trimEnd().split("\n").length).toBeLessThan(155);
    expect(pitchSrc.trimEnd().split("\n").length).toBeLessThan(135);
    expect(pitchSrc).not.toMatch(/from\s+["']\.\/audio-playback["']/);
    expect(pitchSrc).not.toContain("AudioContext");
    expect(playbackSrc).toContain('from "./audio-cue-recipes-pitch"');
  });
});
