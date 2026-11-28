import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  applyHomeRecord,
  createState,
  cutsceneSoundtrackTrack,
  JUKEBOX_ALBUM,
  jukeboxTracks,
  soundtrackFor,
  trackAlbumEntry,
  trackTitles,
  type CutsceneState,
  type MusicTrack,
  type SoundCue,
  type State,
} from "../../src/core";
import { FRESH_START_TRACKS, resumeBarStep } from "../../src/platform/music";
import { scores } from "../../src/platform/scores";
import { schoolScores } from "../../src/platform/scores-school";
import { TRACK_SCALES } from "../../src/platform/voice-catalog";
import { trackScaleNotes } from "../../src/platform/voices";
import { formatDocumentTitle } from "../../src/shell/document-title";
import { hapticForTick } from "../../src/shell/feedback";

const content = loadContent();
const newGameFixture = content.fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing new-game fixture");
const baseState = createState(content.world, newGameFixture);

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

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe("Milestone 241: 36th OST Theme Footprints in Purple & Cutscene Scoring", () => {
  it("rounds jukeboxTracks & JUKEBOX_ALBUM to 40 spoiler-free themes with mystery score", () => {
    expect(jukeboxTracks).toHaveLength(40);
    expect(new Set(jukeboxTracks).size).toBe(40);
    expect(JUKEBOX_ALBUM).toHaveLength(40);
    expect(JUKEBOX_ALBUM.map((entry) => entry.track)).toEqual([...jukeboxTracks]);

    const heartsIdx = jukeboxTracks.indexOf("hearts");
    expect(jukeboxTracks.indexOf("mystery")).toBe(heartsIdx + 1);
    expect(jukeboxTracks.indexOf("morning")).toBe(heartsIdx + 2);

    const entry = trackAlbumEntry("mystery");
    expect(entry).toEqual({
      track: "mystery",
      number: heartsIdx + 2,
      title: "Footprints in Purple",
      region: "Purple Hood",
      category: "story",
      mood: "Hushed celesta, harp & flute mystery motif",
      accent: "#9f84d6",
    });

    // Strict spec §1.2 spoiler guard: zero mention of Milo in title or liner notes.
    expect(trackTitles.mystery).not.toMatch(/milo/i);
    expect(entry.title).not.toMatch(/milo/i);
    expect(entry.region).not.toMatch(/milo/i);
    expect(entry.mood).not.toMatch(/milo/i);

    // Exhaustive harmonic scale coverage across all 37 MusicTrack values (36 playable + silent).
    const allTracks: readonly MusicTrack[] = [...jukeboxTracks, "silent"];
    expect(Object.keys(TRACK_SCALES).sort()).toEqual([...allTracks].sort());
    expect(TRACK_SCALES.mystery).toHaveLength(6);
    expect(trackScaleNotes("mystery")).toBe(TRACK_SCALES.mystery);
    for (let i = 1; i < TRACK_SCALES.mystery.length; i += 1) {
      expect(TRACK_SCALES.mystery[i] ?? 0).toBeGreaterThan(TRACK_SCALES.mystery[i - 1] ?? 0);
    }

    // Fresh-start bar-1 discipline for every Purple-Hood sighting.
    expect(FRESH_START_TRACKS.has("mystery")).toBe(true);
    expect(resumeBarStep("mystery", 96, 256, 16)).toBe(0);
  });

  it("composes mysteryScore as a rich 92 BPM 4/4 16-bar 5-voice chamber mystery", () => {
    expect(scores.mystery).toBe(schoolScores.mystery);
    const score = schoolScores.mystery;
    expect(score.bpm).toBe(92);
    expect(score.stepsPerBar).toBe(16);
    expect(score.bars).toBe(16);
    expect(score.tracks.map((track) => track.voice)).toEqual([
      "celesta",
      "harp",
      "flute",
      "pad",
      "bass",
    ]);

    const totalSteps = score.stepsPerBar * score.bars;
    const uniquePitches = new Set<number>();
    for (const track of score.tracks) {
      expect(track.gain, `${track.voice} gain`).toBeGreaterThan(0);
      expect(track.gain, `${track.voice} gain`).toBeLessThanOrEqual(1);
      expect(track.notes.length, `${track.voice} notes`).toBeGreaterThanOrEqual(16);
      for (const [step, midi, dur, vel] of track.notes) {
        expect(step, `${track.voice} step >= 0`).toBeGreaterThanOrEqual(0);
        expect(step, `${track.voice} step < ${totalSteps}`).toBeLessThan(totalSteps);
        expect(dur, `${track.voice} dur > 0`).toBeGreaterThan(0);
        expect(midi, `${track.voice} midi >= 36`).toBeGreaterThanOrEqual(36);
        expect(midi, `${track.voice} midi <= 96`).toBeLessThanOrEqual(96);
        expect(vel, `${track.voice} vel > 0`).toBeGreaterThan(0);
        expect(vel, `${track.voice} vel <= 1`).toBeLessThanOrEqual(1);
        uniquePitches.add(midi);
      }
    }
    expect(uniquePitches.size).toBeGreaterThanOrEqual(18);
  });

  it("scores all 23 content/cutscenes/*.json cutscenes cleanly via cutsceneSoundtrackTrack", () => {
    const cutsceneDefs = Object.values(content.world.cutscenes);
    expect(cutsceneDefs).toHaveLength(23);

    const mysteryIds = [
      "plaza-hood-sighting",
      "milo-school-sketch",
      "milo-plaza-raccoon",
      "milo-bay-wrapper",
      "milo-pass-melody",
      "milo-loft-sketch",
    ];
    const talkIds = [
      "miniboss-ms-coral",
      "miniboss-mr-bell",
      "miniboss-mrs-flurry",
      "miniboss-ms-rowan",
      "miniboss-mr-pip",
      "miniboss-chef-mateo",
      "milo-hood-drop",
    ];
    const heartIds = [
      "hth-maddie",
      "hth-sue",
      "hth-jordan",
      "hth-sue-jordan",
      "hth-trio",
      "hth-sanctuary",
    ];
    const arrivalIds = ["sue-bay-intro", "jordan-pass-intro"];

    expect(
      [
        ...mysteryIds,
        ...talkIds,
        ...heartIds,
        ...arrivalIds,
        "dawn-wakeup",
        "forest-seal-ritual",
      ].sort(),
    ).toEqual(cutsceneDefs.map((def) => def.id).sort());

    for (const id of mysteryIds) {
      expect(cutsceneSoundtrackTrack(id), id).toBe("mystery");
      const def = content.world.cutscenes[id];
      if (def === undefined) throw new Error(`Missing cutscene ${id}`);
      const state: State = {
        ...baseState,
        area: def.area,
        cutscene: makeCutscene(id),
      };
      const result = soundtrackFor(content.world, state, { titleOpen: false });
      expect(result.track, `${id} track`).toBe("mystery");
      expect(result.title, `${id} title`).toBe("Footprints in Purple");
      expect(result.duck, `${id} unducked without dialogue`).toBe(false);

      const withDialogue: State = {
        ...state,
        dialogue: {
          knot: "test",
          speaker: "Fae",
          text: "Wait...",
          revealed: 7,
          choices: [],
          selected: 0,
          ended: false,
        },
      };
      const ducked = soundtrackFor(content.world, withDialogue, { titleOpen: false });
      expect(ducked.track, `${id} track with dialogue`).toBe("mystery");
      expect(ducked.duck, `${id} ducks during cutscene dialogue`).toBe(true);
    }

    for (const id of talkIds) {
      expect(cutsceneSoundtrackTrack(id), id).toBe("talk");
      const def = content.world.cutscenes[id];
      if (def === undefined) throw new Error(`Missing cutscene ${id}`);
      const state: State = {
        ...baseState,
        area: def.area,
        cutscene: makeCutscene(id),
      };
      const result = soundtrackFor(content.world, state, { titleOpen: false });
      expect(result.track, `${id} track`).toBe("talk");
      expect(result.title, `${id} title`).toBe("Listening Heart");
    }

    for (const id of heartIds) {
      expect(cutsceneSoundtrackTrack(id), id).toBe("hearts");
      const def = content.world.cutscenes[id];
      if (def === undefined) throw new Error(`Missing cutscene ${id}`);
      const state: State = {
        ...baseState,
        area: def.area,
        cutscene: makeCutscene(id),
      };
      const result = soundtrackFor(content.world, state, { titleOpen: false });
      expect(result.track, `${id} track`).toBe("hearts");
    }

    expect(cutsceneSoundtrackTrack("dawn-wakeup")).toBe("morning");
    const dawnState: State = {
      ...baseState,
      area: "bedroom",
      cutscene: makeCutscene("dawn-wakeup"),
    };
    const dawnProjected = soundtrackFor(content.world, dawnState, { titleOpen: false });
    expect(dawnProjected).toEqual({
      track: "morning",
      ambience: "none",
      duck: false,
      title: "Waking Up",
    });
    // Home Record yields cleanly during scored story cutscenes in Bedroom.
    expect(applyHomeRecord(dawnState, dawnProjected, "festival")).toEqual(dawnProjected);

    // Climactic 3-tool seal ritual rises into "enchanted" ("Misty Dream") over mist's shimmer.
    expect(cutsceneSoundtrackTrack("forest-seal-ritual")).toBe("enchanted");
    const sealState: State = {
      ...baseState,
      area: "mist",
      cutscene: makeCutscene("forest-seal-ritual"),
    };
    expect(soundtrackFor(content.world, sealState, { titleOpen: false })).toEqual({
      track: "enchanted",
      ambience: "enchanted-shimmer",
      duck: false,
      title: "Misty Dream",
    });

    // Arrival intros and unknown IDs preserve each area's natural theme.
    expect(cutsceneSoundtrackTrack("sue-bay-intro")).toBeNull();
    expect(cutsceneSoundtrackTrack("jordan-pass-intro")).toBeNull();
    expect(cutsceneSoundtrackTrack("unknown-cutscene")).toBeNull();

    const sueState: State = {
      ...baseState,
      area: "bay",
      cutscene: makeCutscene("sue-bay-intro"),
    };
    expect(soundtrackFor(content.world, sueState, { titleOpen: false })).toEqual({
      track: "bay",
      ambience: "ocean",
      duck: false,
      title: "Bubblegum Breeze",
    });

    const jordanState: State = {
      ...baseState,
      area: "pass",
      cutscene: makeCutscene("jordan-pass-intro"),
    };
    expect(soundtrackFor(content.world, jordanState, { titleOpen: false })).toEqual({
      track: "pass",
      ambience: "mountain-wind",
      duck: false,
      title: "Pinecone Snowfall",
    });
  });

  it("formats spoiler-free Story Scene browser tab titles during active cutscenes", () => {
    const plazaExploration: State = { ...baseState, area: "plaza" };
    expect(
      formatDocumentTitle(content.world, plazaExploration, {
        titleOpen: false,
        creditsOpen: false,
      }),
    ).toBe("Town plaza · Wilds of Cloverhollow");

    const plazaCutscene: State = {
      ...plazaExploration,
      cutscene: makeCutscene("plaza-hood-sighting"),
    };
    expect(
      formatDocumentTitle(content.world, plazaCutscene, {
        titleOpen: false,
        creditsOpen: false,
      }),
    ).toBe("Story Scene · Town plaza · Wilds of Cloverhollow");

    // Spoiler check: even milo-* cutscene IDs never leak Milo into document.title.
    const loftCutscene: State = {
      ...baseState,
      area: "bay",
      cutscene: makeCutscene("milo-bay-wrapper"),
    };
    const loftTitle = formatDocumentTitle(content.world, loftCutscene, {
      titleOpen: false,
      creditsOpen: false,
    });
    expect(loftTitle).toBe("Story Scene · Bubblegum Bay · Wilds of Cloverhollow");
    expect(loftTitle).not.toMatch(/milo/i);

    const unknownAreaCutscene: State = {
      ...baseState,
      area: "unknown-area",
      cutscene: makeCutscene("plaza-hood-sighting"),
    };
    expect(
      formatDocumentTitle(content.world, unknownAreaCutscene, {
        titleOpen: false,
        creditsOpen: false,
      }),
    ).toBe("Story Scene · Wilds of Cloverhollow");

    // Title screen and credits still take priority over active cutscene.
    expect(
      formatDocumentTitle(content.world, plazaCutscene, {
        titleOpen: true,
        creditsOpen: false,
      }),
    ).toBe("Wilds of Cloverhollow");
    expect(
      formatDocumentTitle(content.world, plazaCutscene, {
        titleOpen: false,
        creditsOpen: true,
      }),
    ).toBe("Thank You for Playing · Wilds of Cloverhollow");
  });

  it("emits light & celebrate cutscene SFX haptics without double-fire", () => {
    const idle = { battle: null, cutscene: undefined };
    const tick0Flute = {
      battle: null,
      cutscene: makeCutscene("plaza-hood-sighting", 0, ["flute-blue"]),
    };
    const tick1Silent = {
      battle: null,
      cutscene: makeCutscene("plaza-hood-sighting", 1, []),
    };
    const tick2ChimeBlue = {
      battle: null,
      cutscene: makeCutscene("milo-loft-sketch", 2, ["chime-blue"]),
    };
    const tick3Sticker = {
      battle: null,
      cutscene: makeCutscene("sue-bay-intro", 3, ["sticker"]),
    };
    const tick4Prize = {
      battle: null,
      cutscene: makeCutscene("sue-bay-intro", 4, ["prize-won"]),
    };
    const tick5Red = {
      battle: null,
      cutscene: makeCutscene("miniboss-mr-bell", 5, ["chime-red"]),
    };

    expect(hapticForTick(idle, tick0Flute, [])).toBe("light");
    expect(hapticForTick(tick0Flute, tick0Flute, [])).toBeNull();
    expect(hapticForTick(tick0Flute, tick1Silent, [])).toBeNull();
    expect(hapticForTick(tick1Silent, tick2ChimeBlue, [])).toBe("celebrate");
    expect(hapticForTick(tick2ChimeBlue, tick2ChimeBlue, [])).toBeNull();
    expect(hapticForTick(tick2ChimeBlue, tick3Sticker, [])).toBe("celebrate");
    expect(hapticForTick(tick3Sticker, tick4Prize, [])).toBe("celebrate");
    expect(hapticForTick(tick4Prize, tick5Red, [])).toBe("light");

    // Higher-priority medium haptic cue still outranks a light cutscene SFX step.
    expect(hapticForTick(tick4Prize, tick5Red, ["comet-bump"])).toBe("medium");
  });

  it("keeps all modified implementation files well below line caps", () => {
    expect(lineCount("src/core/music.ts")).toBeLessThan(900);
    expect(lineCount("src/platform/scores-school.ts")).toBeLessThan(400);
    expect(lineCount("src/platform/scores.ts")).toBeLessThan(900);
    expect(lineCount("src/platform/voice-catalog.ts")).toBeLessThan(900);
    expect(lineCount("src/platform/music.ts")).toBeLessThan(900);
    expect(lineCount("src/shell/document-title.ts")).toBeLessThan(900);
    expect(lineCount("src/shell/feedback.ts")).toBeLessThan(900);
  });
});
