import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  loadContent,
  npcScheduleErrors,
  parseCharacters,
  parseCutscene,
  parseNpcProfiles,
  parseNpcStroll,
  type CutsceneValidationContext,
} from "../../../src/content/load";
import { STORY_EXPRESSIONS, STORY_POSES, storyTagErrors } from "../../../src/content/story-checks";
import { parseCameraTarget, parseTrigger } from "../../../src/content/cutscene-trigger-parsers";
import {
  CUTSCENE_EFFECT_TICKS,
  CUTSCENE_LETTERBOX_TICKS,
  CUTSCENE_SKIP_HOLD_TICKS,
  HEART_TO_HEARTS,
  LULLABY_FLUTE_SPOTS,
  PLAYGROUND_SANDBOX_LOCKET_KNOT,
  PLAYGROUND_SWING_MEMORY_KNOT,
  PLAYGROUND_SWING_MEMORY_VAR,
  SANDBOX_DIG_DURATION,
  autosaveNeeded,
  blankInput,
  bossesCalmedCount,
  calmedFact,
  createInkState,
  createState,
  cutsceneSpriteIds,
  cutsceneView,
  distanceToPolygon,
  evaluateNpcLife,
  findLullabyFluteSpot,
  findTriggeredCutscene,
  heartToHeartSpotsInArea,
  heartToHeartSummary,
  inkFacts,
  isCutsceneSeen,
  journalNotes,
  matchesNpcCondition,
  npcFacing,
  npcLiveFootprint,
  npcLivePoint,
  npcStrollAt,
  npcStrollCycleTicks,
  npcVisible,
  npcWorldSituation,
  parseSave,
  pointInPolygon,
  reactionRippleTicks,
  runInk,
  sceneryArea,
  serializeSave,
  setInkVariables,
  soundCues,
  spawnParty,
  stableHash,
  startBattle,
  startCutscene,
  startDialogue,
  step,
  targetInteractable,
  type ActionFrame,
  type CutsceneEffectKind,
  type CutscenePose,
  type CutsceneScript,
  type NpcLifeMemory,
  type NpcStroll,
  type State,
  type World,
} from "../../../src/core";
import {
  addEffect as addEffectActor,
  applyDespawnTemp as applyDespawnTempActor,
  applyFlagStep as applyFlagStepActor,
  applySpawnTemp as applySpawnTempActor,
  cutsceneSpriteIds as cutsceneSpriteIdsActor,
  dominantDirection as dominantDirectionActor,
  finishCutscene as finishCutsceneActor,
  markCutsceneSeen as markCutsceneSeenActor,
  prepareTickCutscene as prepareTickCutsceneActor,
  withCutscene as withCutsceneActor,
} from "../../../src/core/cutscene-actors";
import {
  addEffect as addEffectDirect,
  applyDespawnTemp as applyDespawnTempDirect,
  applyFlagStep as applyFlagStepDirect,
  applySpawnTemp as applySpawnTempDirect,
  cutsceneSpriteIds as cutsceneSpriteIdsDirect,
  dominantDirection as dominantDirectionDirect,
  finishCutscene as finishCutsceneDirect,
  markCutsceneSeen as markCutsceneSeenDirect,
  prepareTickCutscene as prepareTickCutsceneDirect,
  withCutscene as withCutsceneDirect,
} from "../../../src/core/cutscene-steps";
import { cutsceneCameraPoint } from "../../../src/render/camera";
import {
  CUTSCENE_LETTERBOX_MAX_PX as CUTSCENE_LETTERBOX_MAX_PX_MATH,
  computeCutsceneBurstParticles as computeCutsceneBurstParticlesMath,
  computeCutscenePoseTransform as computeCutscenePoseTransformMath,
  computeLetterboxHeight as computeLetterboxHeightMath,
  cutsceneEmoteTextureKey as cutsceneEmoteTextureKeyMath,
} from "../../../src/render/cutscene-math";
import {
  CUTSCENE_LETTERBOX_MAX_PX as CUTSCENE_LETTERBOX_MAX_PX_FX,
  computeCutsceneBurstParticles as computeCutsceneBurstParticlesFx,
  computeCutscenePoseTransform as computeCutscenePoseTransformFx,
  computeLetterboxHeight as computeLetterboxHeightFx,
  cutsceneEmoteTextureKey as cutsceneEmoteTextureKeyFx,
} from "../../../src/render/cutscene-math-fx";
import {
  CUTSCENE_LETTERBOX_MAX_PX,
  computeCutsceneBurstParticles,
  computeCutscenePoseTransform,
  computeLetterboxHeight,
} from "../../../src/render/cutscene-render";
import { evaluateOverworldEmotes } from "../../../src/render/emotes";
import { npcLivingPose, resolveCharacterWalkCycleUnits } from "../../../src/render/motion";
import { isAdultNpc } from "../../../src/render/npc-life";
import {
  applyReducedMotionNpcSnapshot,
  buildNpcLifeRenderInfo,
} from "../../../src/render/npc-life-draw";
import { computePromptScreenView } from "../../../src/render/view-projections";
import { clampChatterPosition, createNpcChatter } from "../../../src/ui/npc-chatter";
import { createDialogueBox } from "../../../src/ui/sticker";
import { chunkGroups } from "../../../vite.config";

const content = loadContent();
const world = content.world;
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });
const settledMemory: NpcLifeMemory = {
  areaTicks: 120,
  lastCalmedTick: null,
  lastTalkNpcId: null,
  lastTalkTick: null,
};

function makeState(
  area: string,
  spawn: string,
  variables?: Record<string, boolean>,
  party?: string[],
): State {
  return createState(world, { area, spawn, seed: 1, variables, party }, 1);
}

function findNpc(areaId: string, npcId: string) {
  const npc = world.areas[areaId]?.npcs.find((n) => n.id === npcId);
  if (npc === undefined) throw new Error(`missing npc ${areaId}/${npcId}`);
  return npc;
}

function advanceDialogue(
  targetWorld: World,
  initial: State,
  choiceIndex = 0,
  cutscenes = false,
): { state: State; lines: string[]; choicesSeen: string[] } {
  let state = initial;
  const lines: string[] = [];
  const choicesSeen: string[] = [];
  const opts = cutscenes ? { cutscenes: true } : undefined;
  for (let i = 0; i < 300 && state.dialogue !== null; i += 1) {
    const dlg = state.dialogue;
    if (dlg.revealed < dlg.text.length) {
      state = step(targetWorld, state, press({ confirm: true }), opts).state;
      if (state.dialogue !== null) state = step(targetWorld, state, none, opts).state;
      continue;
    }
    if (lines.at(-1) !== dlg.text) lines.push(dlg.text);
    if (dlg.choices.length > 0) {
      choicesSeen.push(...dlg.choices);
      state = step(targetWorld, state, press({ choose: choiceIndex }), opts).state;
      if (state.dialogue !== null) state = step(targetWorld, state, none, opts).state;
      continue;
    }
    state = step(targetWorld, state, press({ confirm: true }), opts).state;
    if (state.dialogue !== null) state = step(targetWorld, state, none, opts).state;
  }
  return { state, lines, choicesSeen };
}

describe("NPC targeting, facing, solidity, and visibility", () => {
  const mom = findNpc("kitchen", "mom");

  it("targets NPCs from front, faces Fae during dialogue, and blocks Fae and Maddie", () => {
    const inKitchen = (x: number, y: number, facing: State["facing"]): State => ({
      ...makeState("kitchen", "stairs"),
      player: { x, y },
      facing,
    });
    const below = inKitchen(mom.point.x, mom.point.y + 55, "up");
    expect(targetInteractable(world, below)).toMatchObject({
      id: "npc:mom",
      knot: "mom",
      prompt: "Talk",
    });
    expect(targetInteractable(world, { ...below, facing: "down" })).toBeUndefined();
    const far = inKitchen(mom.point.x, mom.point.y + 90, "up");
    expect(targetInteractable(world, far)).toBeUndefined();

    const talking: State = {
      ...inKitchen(mom.point.x + 40, mom.point.y + 5, "left"),
      dialogue: {
        knot: "mom",
        speaker: "Mom",
        text: "Hi",
        revealed: 2,
        choices: [],
        selected: 0,
        ended: false,
      },
    };
    expect(npcFacing(inKitchen(mom.point.x + 40, mom.point.y, "left"), mom)).toBe(mom.facing);
    expect(npcFacing(talking, mom)).toBe("right");

    // Solid for Fae and Maddie
    let walker = inKitchen(mom.point.x + 45, mom.point.y, "left");
    for (let i = 0; i < 30; i += 1) {
      walker = step(world, walker, press({ move: { x: -1, y: 0 } })).state;
      expect(pointInPolygon(walker.player, mom.footprint)).toBe(false);
      expect(distanceToPolygon(walker.player, mom.footprint)).toBeGreaterThanOrEqual(
        world.tunables.playerRadius - 0.01,
      );
    }

    // Characters schema & knot coverage across all areas
    expect(() => parseCharacters({ mom: { atlas: "a.json", idleTicks: [] } }, "c.json")).toThrow();
    const freshInk = createInkState(world.story, 1);
    for (const area of Object.values(world.areas)) {
      for (const npc of area.npcs) {
        expect(npc.footprint.length, `${area.id}/${npc.id}`).toBeGreaterThanOrEqual(3);
        const res = runInk(world.story, freshInk, { type: "start", knot: npc.knot });
        expect(res.line).not.toBeNull();
      }
    }
  });

  it("hides non-solid un-talkable NPCs until visibleWhile holds", () => {
    const kitchen = world.areas.kitchen;
    if (!kitchen) throw new Error("kitchen missing");
    const gatedMom = { ...mom, visibleWhile: "ate_breakfast" };
    const gatedWorld: World = {
      ...world,
      areas: {
        ...world.areas,
        kitchen: {
          ...kitchen,
          npcs: kitchen.npcs.map((n) => (n.id === "mom" ? gatedMom : n)),
        },
      },
    };
    const hiddenBase: State = {
      ...createState(gatedWorld, { area: "kitchen", spawn: "stairs", seed: 1 }, 1),
      player: { x: mom.point.x, y: mom.point.y + 55 },
      facing: "up",
    };
    expect(npcVisible(gatedWorld, hiddenBase, gatedMom)).toBe(false);
    expect(targetInteractable(gatedWorld, hiddenBase)?.id).not.toBe("npc:mom");

    let walked: State = {
      ...hiddenBase,
      player: { x: mom.point.x + 45, y: mom.point.y },
      facing: "left",
    };
    for (let i = 0; i < 40; i += 1) {
      walked = step(gatedWorld, walked, press({ move: { x: -1, y: 0 } })).state;
    }
    expect(walked.player.x).toBeLessThanOrEqual(605);

    const visibleState: State = {
      ...hiddenBase,
      ink: setInkVariables(hiddenBase.ink, { ate_breakfast: true }),
    };
    expect(npcVisible(gatedWorld, visibleState, gatedMom)).toBe(true);
    expect(targetInteractable(gatedWorld, visibleState)?.id).toBe("npc:mom");
  });
});

describe("Living NPC schedules, brain, strolling, banter, and scale invariants", () => {
  it("evaluates schedules, relocations, story stages, conditions, and attention priorities", () => {
    expect(Object.keys(world.npcProfiles)).toHaveLength(53);
    expect(world.npcBanter).toHaveLength(34);
    expect(
      npcScheduleErrors(world.areas, world.critters, (name) =>
        world.storyVariable(makeState("plaza", "front-door").ink, name),
      ),
    ).toEqual([]);

    // Dynamic relocations: Sammy (plaza -> arcade) & Maya (field -> art-room)
    const before = makeState("plaza", "front-door");
    expect(npcVisible(world, before, findNpc("plaza", "sammy"))).toBe(true);
    expect(npcVisible(world, before, findNpc("arcade", "sammy"))).toBe(false);
    const calmedArcade: State = {
      ...before,
      critters: { ...before.critters, "arcade-keeper": "calm" },
    };
    expect(npcVisible(world, calmedArcade, findNpc("plaza", "sammy"))).toBe(false);
    expect(npcVisible(world, calmedArcade, findNpc("arcade", "sammy"))).toBe(true);

    const fieldRecess = makeState("field", "gym", { recess: true });
    expect(npcVisible(world, fieldRecess, findNpc("field", "maya"))).toBe(true);
    const artRecess = makeState("art-room", "door", { recess: true, art_open: true });
    expect(npcVisible(world, artRecess, findNpc("art-room", "maya"))).toBe(true);

    expect(calmedFact(world, { ...before, stickers: ["fountain-frog"] }, "frog")).toBe(true);
    expect(bossesCalmedCount(world, calmedArcade)).toBe(1);

    // Story stages & NpcCondition matching
    const flora = findNpc("plaza", "flora");
    const richState: State = {
      ...makeState("plaza", "front-door", { garden_ripe: true }, ["maddie", "ribbon-bunny"]),
      tick: 200,
      lantern: true,
      stickers: ["fountain-frog", "pond-pup", "bay-bluebird"],
      treats: { "orchard-apple": 2 },
      critters: { ...before.critters, "fountain-frog": "calm", "arcade-keeper": "calm" },
    };
    const situation = npcWorldSituation(world, richState);
    expect(situation.storyStage).toBe("park_trail");
    expect(
      matchesNpcCondition(
        world,
        richState,
        situation,
        flora,
        { ...settledMemory, lastCalmedTick: 180, lastFluteTick: 150 },
        {
          variable: "garden_ripe",
          calmed: "fountain-frog",
          withParty: "ribbon-bunny",
          lanternOn: true,
          justCalmed: true,
          recentFlute: true,
          hasTreats: true,
          minStickers: 3,
          storyStage: "park_trail",
        },
      ),
    ).toBe(true);

    // Attention priorities: lantern-awe, celebrate, music-delight, banter, tool micro-event
    const nearFlora: State = {
      ...richState,
      tick: 24,
      player: { x: flora.point.x, y: flora.point.y + 70 },
    };
    const lanternLife = evaluateNpcLife(world, nearFlora, settledMemory);
    expect(lanternLife.npcs.find((n) => n.id === "flora")?.attention).toBe("lantern-awe");
    expect(reactionRippleTicks(220)).toBe(10);

    const pebble = findNpc("cavern", "pebble");
    const cavernState: State = {
      ...makeState("cavern", "entrance", { has_lantern: true }, ["maddie", "sue", "jordan"]),
      tick: 24,
      lantern: true,
      player: { x: pebble.point.x - 120, y: pebble.point.y + 40 },
    };
    expect(
      evaluateNpcLife(world, cavernState, { ...settledMemory, areaTicks: 10, lanternOnTick: 4 })
        .activeToolEventId,
    ).toBe("cavern-crystal-resonance");

    // Pre-reveal Milo secrecy across all NPC profiles & banter
    for (const profile of Object.values(world.npcProfiles)) {
      for (const rule of profile.rules) {
        if (rule.when?.calmed !== "hooded-kid") {
          expect(rule.text, `${profile.id}/${rule.id}`).not.toMatch(/\bmilo\b/i);
        }
      }
    }
    for (const pair of world.npcBanter) {
      if (pair.when?.calmed !== "hooded-kid") {
        for (const line of pair.lines) expect(line, pair.id).not.toMatch(/\bmilo\b/i);
      }
    }

    // Adult/kid scale calibration & chatter/emote clamping
    for (const profile of Object.values(world.npcProfiles)) {
      if (!profile.adult) continue;
      const scale = world.characters[profile.id]?.scale ?? 0;
      expect(scale, profile.id).toBeGreaterThanOrEqual(0.41);
      expect(scale, profile.id).toBeLessThanOrEqual(0.43);
      expect(isAdultNpc(world, profile.id)).toBe(true);
    }
    expect(npcLivingPose("gardener", "player-greet", 60, 0, 8).offsetY).toBeLessThan(-4);
    expect(
      evaluateOverworldEmotes({
        areaId: "plaza",
        tick: 37,
        player: { x: 475, y: 450 },
        dialogueOpen: false,
        roamers: [],
        calmedCritters: [],
        nappingMembers: [],
        npcEmotes: [{ id: "flora", x: 475, y: 410, height: 174, kind: "worry", index: 0 }],
        reducedMotion: true,
      })[0]?.rotation,
    ).toBe(0);
    const chatterPos = clampChatterPosition(120, 30, 220, 64, 1280, 720, {
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(chatterPos.placement).toBe("right");

    // Profile schema validation
    const readVar = (name: string) => world.storyVariable(before.ink, name);
    expect(() =>
      parseNpcProfiles(
        {
          profiles: [
            {
              id: "flora",
              name: "Flora",
              adult: true,
              personality: "gardener",
              greetRange: 140,
              lookAroundTicks: 180,
              favoriteParty: [],
              rules: [{ id: "bad", text: "Hi", priority: 1, when: { variable: "not_a_var" } }],
            },
          ],
          banter: [],
        },
        world.characters,
        world.areas,
        world.critters,
        world.party,
        readVar,
        "t.json",
      ),
    ).toThrow(/not_a_var/);
  });

  it("steps periodic strolling NPCs, translates live footprints, and freezes on dialogue", () => {
    const stroll: NpcStroll = {
      waypoints: [
        { x: 100, y: 200 },
        { x: 160, y: 200 },
        { x: 160, y: 140 },
      ],
      speed: 1,
      pauseTicks: 60,
    };
    const cycle = npcStrollCycleTicks(stroll);
    expect(npcStrollAt(stroll, 0)).toEqual({
      x: 100,
      y: 200,
      facing: "down",
      moving: false,
      distance: 0,
    });
    expect(npcStrollAt(stroll, 60)).toMatchObject({
      x: 101,
      y: 200,
      facing: "right",
      moving: true,
    });
    expect(npcStrollAt(stroll, 60 + cycle)).toEqual(npcStrollAt(stroll, 60));

    const sunny = findNpc("hills", "sunny");
    if (!sunny.stroll) throw new Error("sunny.stroll missing");
    const midTick = sunny.stroll.pauseTicks + 35;
    const midPose = npcStrollAt(sunny.stroll, midTick);
    const liveFp = npcLiveFootprint(sunny, midPose);
    expect(pointInPolygon(midPose, liveFp)).toBe(true);

    const nearSunny: State = {
      ...makeState("hills", "park"),
      tick: midTick,
      wild: [],
      player: { x: midPose.x, y: midPose.y + 42 },
      facing: "up",
    };
    const opened = step(world, nearSunny, press({ confirm: true })).state;
    expect(opened.dialogue?.partnerPoint).toEqual({ x: midPose.x, y: midPose.y });
    expect(npcLivePoint(opened, sunny).moving).toBe(false);
    expect(() =>
      parseNpcStroll(
        { waypoints: [{ x: 100, y: 200 }], speed: 1, pauseTicks: 60 },
        { x: 100, y: 200 },
        "t.json",
        "s",
      ),
    ).toThrow(/waypoints/);
  });
});

describe("cutscene engine, direction triggers, skip safety, and pure render math", () => {
  it("executes actor movement, poses, emotes, cameraPan, parallel, sfx, sayKnot, and flags", () => {
    const start = makeState("plaza", "fountain");
    const script: CutsceneScript = {
      id: "test-engine",
      area: "plaza",
      steps: [
        {
          type: "moveActor",
          actor: "fae",
          to: { x: start.player.x + 30, y: start.player.y + 40 },
          speed: 10,
          facing: "left",
        },
        { type: "pose", actor: "fae", pose: "cheer", ticks: 2, effect: "sparkle-burst" },
        { type: "emote", actor: "fae", kind: "heart", ticks: 2 },
        {
          type: "parallel",
          steps: [
            { type: "sfx", cue: "chime-yellow" },
            { type: "cameraPan", to: { x: 500, y: 400 }, ticks: 2, zoom: 1.2 },
            { type: "setFlag", flag: "read_notice", value: true, scope: "ink" },
          ],
        },
        { type: "spawnTempActor", id: "scout", sprite: "hooded-kid", at: { x: 700, y: 450 } },
        { type: "despawnTempActor", id: "scout", effect: "purple-puff" },
      ],
    };
    const customWorld: World = { ...world, cutscenes: { ...world.cutscenes, [script.id]: script } };
    expect(cutsceneSpriteIds(script)).toEqual(["hooded-kid"]);

    let state = startCutscene(customWorld, start, script.id);
    for (let i = 0; i < 5; i += 1) state = step(customWorld, state, none).state;
    expect(state.player).toEqual({ x: start.player.x + 30, y: start.player.y + 40 });
    expect(state.facing).toBe("left");

    // Pose + emote + parallel sfx/camera/ink flag
    state = step(customWorld, state, none).state;
    expect(state.cutscene?.actorOverrides.fae?.pose).toBe("cheer");
    state = step(customWorld, state, none).state;
    state = step(customWorld, state, none).state;
    expect(state.cutscene?.emotes[0]?.kind).toBe("heart");
    state = step(customWorld, state, none).state;
    const beforeSfx = state;
    state = step(customWorld, state, none).state;
    expect(soundCues(beforeSfx, state, customWorld)).toContain("chime-yellow");
    expect(customWorld.storyVariable(state.ink, "read_notice")).toBe(true);
    for (let i = 0; i < 10 && state.cutscene !== undefined; i += 1) {
      state = step(customWorld, state, none).state;
    }
    expect(state.cutscene).toBeUndefined();
    expect(isCutsceneSeen(state, script.id)).toBe(true);
  });

  it("handles opt-in triggers, hold-cancel skip, save safety, and schema validation", () => {
    const newGame = content.fixtures["new-game"];
    const bayFixture = content.fixtures.bay;
    if (!newGame || !bayFixture) throw new Error("fixtures missing");

    const start = createState(world, newGame, 1);
    expect(step(world, start, none).state.cutscene).toBeUndefined();
    const live = step(world, start, none, { cutscenes: true }).state;
    expect(live.cutscene?.id).toBe("dawn-wakeup");
    expect(parseSave(serializeSave(live), start)).toBeNull();

    // autosaveNeeded stays false mid-cutscene and fires on completion tick
    let prev = live;
    let completionSaved = false;
    for (let i = 0; i < 600 && prev.cutscene !== undefined; i += 1) {
      const next = step(world, prev, none).state;
      if (next.cutscene === undefined) completionSaved = autosaveNeeded(prev, next);
      else expect(autosaveNeeded(prev, next)).toBe(false);
      prev = next;
    }
    expect(completionSaved).toBe(true);
    expect(parseSave(serializeSave(prev), start)?.cutscenesSeen).toEqual(["dawn-wakeup"]);

    // Hold-cancel for 29 ticks resets on release; 30 ticks fast-forwards sue-bay-intro to sayKnot
    let sueCs = startCutscene(world, createState(world, bayFixture, 1), "sue-bay-intro");
    for (let i = 0; i < CUTSCENE_SKIP_HOLD_TICKS - 1; i += 1) {
      sueCs = step(world, sueCs, press({ cancel: true })).state;
    }
    expect(step(world, sueCs, none).state.cutscene?.cancelHoldTicks).toBe(0);
    for (let i = 0; i < CUTSCENE_SKIP_HOLD_TICKS; i += 1) {
      sueCs = step(world, sueCs, press({ cancel: true })).state;
    }
    expect(sueCs.dialogue?.knot).toBe("sue");
    const recruited = advanceDialogue(world, sueCs, 0).state;
    expect(recruited.party.some((m) => m.id === "sue")).toBe(true);

    // after-calm trigger fires milo-hood-drop only on non-encore pre-reveal hooded-kid reward
    const kid = world.critters["hooded-kid"];
    if (!kid) throw new Error("hooded-kid missing");
    const ench = createState(world, {
      area: "enchanted",
      spawn: "mist",
      seed: 1,
      party: ["maddie", "sue", "jordan"],
      variables: { seal_open: true, forest_fizzy: true, milo_revealed: false },
    });
    const rewardState: State = {
      ...ench,
      tick: 10,
      battle: {
        ...startBattle(world, ench, kid, undefined, ench.player, "instant"),
        phase: "reward",
        message: "Done!",
        revealed: 5,
        rewardSticker: kid.sticker.id,
      },
    };
    const dropped = step(world, rewardState, press({ confirm: true }), { cutscenes: true }).state;
    expect(dropped.cutscene?.id).toBe("milo-hood-drop");

    // on-variable trigger does not fire on re-entry when already true
    const alreadyOpen = makeState("mist", "field", { seal_open: true });
    expect(
      findTriggeredCutscene(
        world,
        { ...alreadyOpen, area: "field", tick: 5 },
        { ...alreadyOpen, tick: 6 },
      ),
    ).toBeUndefined();

    // Schema validation for cutscenes
    const ctx: CutsceneValidationContext = {
      areas: world.areas,
      characters: world.characters,
      party: world.party,
      story: world.story,
      storyVariable: (name) => world.storyVariable(start.ink, name),
    };
    expect(() =>
      parseCutscene(
        { id: "sample", area: "plaza", steps: [{ type: "sayKnot", knot: "missing_xyz" }] },
        "content/cutscenes/sample.json",
        ctx,
      ),
    ).toThrow();
    expect(
      parseCutscene(
        {
          id: "sample",
          area: "enchanted",
          trigger: { kind: "after-calm", area: "enchanted", critter: "hooded-kid" },
          steps: [{ type: "wait", ticks: 4 }],
        },
        "content/cutscenes/sample.json",
        ctx,
      ).trigger?.kind,
    ).toBe("after-calm");
  });

  it("computes deterministic letterbox, pose transforms, burst particles, and camera math", () => {
    const start = startCutscene(world, makeState("bedroom", "bed"), "dawn-wakeup");
    expect(computeLetterboxHeight(null, 720, false)).toBe(0);
    expect(computeLetterboxHeight(cutsceneView(start), 720, true)).toBe(CUTSCENE_LETTERBOX_MAX_PX);
    let cur = start;
    for (let i = 0; i < CUTSCENE_LETTERBOX_TICKS; i += 1) cur = step(world, cur, none).state;
    expect(computeLetterboxHeight(cutsceneView(cur), 720, false)).toBe(CUTSCENE_LETTERBOX_MAX_PX);

    const poses: readonly CutscenePose[] = [
      "idle",
      "hop",
      "cheer",
      "shock",
      "toss",
      "taunt",
      "wave",
      "sit",
    ];
    for (const pose of poses) {
      const t = computeCutscenePoseTransform(pose, 5, false);
      expect(Number.isFinite(t.offsetY)).toBe(true);
      expect(computeCutscenePoseTransform(pose, 0, true)).toEqual(
        computeCutscenePoseTransform(pose, 15, true),
      );
    }

    const effects: readonly CutsceneEffectKind[] = [
      "purple-fizz",
      "purple-puff",
      "sparkle-burst",
      "pinecone-burst",
    ];
    for (const kind of effects) {
      const particles = computeCutsceneBurstParticles(
        { kind, x: 500, y: 400, elapsed: 6, duration: CUTSCENE_EFFECT_TICKS },
        false,
      );
      expect(particles.length).toBeGreaterThan(0);
    }

    expect(
      cutsceneCameraPoint(
        { x: 50, y: 50 },
        { width: 1280, height: 720 },
        { width: 2400, height: 1400 },
      ),
    ).toEqual({ x: 0, y: 0 });
    expect(resolveCharacterWalkCycleUnits(world, "maddie")).toBe(84);
    expect(resolveCharacterWalkCycleUnits(world, "sue")).toBe(126);
  });
});

describe("Heart-to-Hearts, multi-step quests, and playground story moments", () => {
  it("enforces Heart-to-Heart unlocks, spots, warm prompt, gifts, and Milo secrecy", () => {
    const fresh = makeState("bedroom", "bed");
    expect(HEART_TO_HEARTS).toHaveLength(6);
    expect(heartToHeartSummary(world, fresh).completed).toBe(0);

    const unlocked = {
      ...fresh,
      ink: setInkVariables(fresh.ink, {
        ate_breakfast: true,
        sue_joined: true,
        bluebird_calmed: true,
        jordan_joined: true,
        has_lantern: true,
        clubhouse_claimed: true,
        milo_revealed: true,
      }),
    };
    expect(heartToHeartSummary(world, unlocked).entries.every((e) => e.unlocked)).toBe(true);
    expect(heartToHeartSpotsInArea(world, unlocked, "park")).toHaveLength(1);
    expect(heartToHeartSpotsInArea(world, { ...unlocked, finale: "morning" }, "park")).toEqual([]);

    // Warm ♥ HEART prompt on Heart-to-Heart spot & before-knot cutscene trigger
    const faeMaddie = HEART_TO_HEARTS.find((h) => h.id === "fae-maddie");
    if (!faeMaddie) throw new Error("fae-maddie missing");
    const placed: State = {
      ...unlocked,
      area: faeMaddie.area,
      player: { x: faeMaddie.point.x + 28, y: faeMaddie.point.y },
      facing: "left",
      party: spawnParty(
        world,
        unlocked.ink,
        world.areas[faeMaddie.area]!,
        { x: faeMaddie.point.x + 28, y: faeMaddie.point.y, facing: "left" },
        ["maddie"],
      ),
    };
    expect(targetInteractable(world, placed)?.prompt).toBe("Heart");
    expect(
      computePromptScreenView(world, placed, placed.player, 1280, 720, 1280, 720).tone,
    ).toBe("heart");

    // Pre-reveal Clubhouse Trio never mentions Milo; Sanctuary journal note gated on milo_revealed
    const preClub = makeState("clubhouse", "ladder", {
      clubhouse_claimed: true,
      sue_joined: true,
      jordan_joined: true,
      milo_revealed: false,
    });
    const trio = advanceDialogue(world, startDialogue(world, preClub, "h2h_clubhouse_trio"), 0);
    expect(trio.lines.join(" ")).not.toMatch(/\bmilo\b/i);
    expect(trio.state.coins).toBe(preClub.coins + 15);
    const replayTrio = advanceDialogue(
      world,
      startDialogue(world, trio.state, "h2h_clubhouse_trio"),
      0,
    );
    expect(replayTrio.state.coins).toBe(trio.state.coins);

    const preNotes = journalNotes(world, {
      ...fresh,
      ink: setInkVariables(fresh.ink, { h2h_sanctuary_encore_done: true, milo_revealed: false }),
    });
    expect(preNotes.join(" ")).not.toMatch(/\bmilo\b/i);

    // # expr: and # pose: tag validation
    expect(
      storyTagErrors(
        [...STORY_EXPRESSIONS.map((e) => `expr: ${e}`), ...STORY_POSES.map((p) => `pose: ${p}`)],
        world.areas,
      ),
    ).toEqual([]);
    expect(storyTagErrors(["expr: grumpy", "pose: backflip"], world.areas)).toHaveLength(2);

    // Lullaby flute spot 115u range boundary
    const plazaSpot = LULLABY_FLUTE_SPOTS.find((s) => s.id === "lullaby-plaza");
    if (!plazaSpot) throw new Error("lullaby-plaza missing");
    const questActive = makeState("plaza", "fountain", { has_flute: true, lullaby_quest: true });
    expect(
      findLullabyFluteSpot(world, {
        ...questActive,
        player: { x: plazaSpot.point.x + 115, y: plazaSpot.point.y },
      })?.id,
    ).toBe("lullaby-plaza");
    expect(
      findLullabyFluteSpot(world, {
        ...questActive,
        player: { x: plazaSpot.point.x + 116, y: plazaSpot.point.y },
      }),
    ).toBeUndefined();
  });

  it("triggers Flora's sandbox locket and the playground swing childhood memory once", () => {
    const pg = world.areas.playground;
    const sandbox = pg?.playground?.find((p) => p.id === "park-sandbox");
    const swing = pg?.playground?.find((p) => p.id === "park-swing");
    if (!pg || !sandbox || !swing) throw new Error("playground defs missing");

    const digOnce = (initial: State): State => {
      let s = step(world, initial, press({ confirm: true })).state;
      for (let t = 0; t < SANDBOX_DIG_DURATION + 4 && s.playground?.active !== undefined; t += 1) {
        s = step(world, s, none).state;
      }
      return s;
    };

    const atBox: State = {
      ...makeState("playground", "plaza-path", undefined, ["maddie", "sue", "jordan"]),
      player: { x: sandbox.x, y: sandbox.y + 28 },
    };
    const dig1 = digOnce(atBox);
    expect(dig1.dialogue).toBeNull();
    const dig2 = digOnce(step(world, dig1, none).state);
    expect(dig2.dialogue?.knot).toBe(PLAYGROUND_SANDBOX_LOCKET_KNOT);
    expect(world.storyVariable(dig2.ink, "playground_locket_found")).toBe(true);

    // Swing childhood memory fires on 3rd high pump, stays Milo-free pre-reveal, runs once
    let sw: State = {
      ...makeState("playground", "plaza-path", undefined, ["maddie", "sue", "jordan"]),
      player: { x: swing.x, y: swing.y + 34 },
    };
    sw = step(world, sw, press({ confirm: true })).state;
    for (let i = 0; i < 3; i += 1) {
      sw = step(world, step(world, sw, none).state, press({ confirm: true })).state;
    }
    expect(sw.dialogue?.knot).toBe(PLAYGROUND_SWING_MEMORY_KNOT);
    expect(world.storyVariable(sw.ink, PLAYGROUND_SWING_MEMORY_VAR)).toBe(true);
    const finished = advanceDialogue(world, sw, 0);
    expect(finished.lines.join(" ")).not.toMatch(/\bMilo\b/i);
    expect(finished.lines.join(" ")).toContain("four-note countdown");

    const revealedPg = makeState("playground", "plaza-path", { milo_revealed: true });
    const postReveal = advanceDialogue(
      world,
      startDialogue(world, revealedPg, PLAYGROUND_SWING_MEMORY_KNOT),
      0,
    );
    expect(postReveal.lines.join(" ")).toMatch(/\bMilo\b/);
  });

  it("splits npc-life-draw zero-cycle into render-engine with reduced-motion and info helpers",
    () => {
      const renderGroup = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((group) => group.test.test("/src/render/npc-life-draw.ts"));
      expect(renderGroup?.name).toBe("render-engine");

      const npcLifeTs = readFileSync("src/render/npc-life.ts", "utf8");
      const npcLifeDrawTs = readFileSync("src/render/npc-life-draw.ts", "utf8");
      expect(npcLifeTs.trimEnd().split("\n").length).toBeLessThan(240);
      expect(npcLifeDrawTs.trimEnd().split("\n").length).toBeLessThan(160);
      expect(npcLifeDrawTs).not.toContain('./npc-life"');
      expect(npcLifeDrawTs).not.toContain("./npc-life'");

      expect(buildNpcLifeRenderInfo(null)).toEqual({
        stage: "morning",
        activeToolEventId: null,
        npcs: [],
        party: [],
        chatter: null,
      });

      const plazaState = makeState("plaza", "fountain");
      const raw = evaluateNpcLife(world, plazaState, settledMemory);
      const plazaArea = world.areas.plaza;
      expect(applyReducedMotionNpcSnapshot(raw, plazaArea, false)).toBe(raw);
      const reduced = applyReducedMotionNpcSnapshot(raw, plazaArea, true);
      const strolling = plazaArea?.npcs.filter((n) => n.stroll !== undefined) ?? [];
      for (const npc of strolling) {
        const entry = reduced.npcs.find((item) => item.id === npc.id);
        if (entry !== undefined) {
          expect(entry.x).toBe(npc.point.x);
          expect(entry.y).toBe(npc.point.y);
          expect(entry.moving).toBe(false);
        }
      }
      const info = buildNpcLifeRenderInfo(reduced);
      expect(info.npcs).toHaveLength(reduced.npcs.length);
      expect(info.stage).toBe(reduced.situation.storyStage);

      // Pure zero-cycle cutscene-steps headroom split routed into core-engine
      const coreGroup = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((group) => group.test.test("/src/core/cutscene-steps.ts"));
      expect(coreGroup?.name).toBe("core-engine");
      expect(markCutsceneSeenActor).toBe(markCutsceneSeenDirect);
      expect(finishCutsceneActor).toBe(finishCutsceneDirect);
      expect(dominantDirectionActor).toBe(dominantDirectionDirect);
      expect(withCutsceneActor).toBe(withCutsceneDirect);
      expect(addEffectActor).toBe(addEffectDirect);
      expect(applyFlagStepActor).toBe(applyFlagStepDirect);
      expect(applySpawnTempActor).toBe(applySpawnTempDirect);
      expect(applyDespawnTempActor).toBe(applyDespawnTempDirect);
      expect(prepareTickCutsceneActor).toBe(prepareTickCutsceneDirect);
      expect(cutsceneSpriteIdsActor).toBe(cutsceneSpriteIdsDirect);
      expect(cutsceneSpriteIds).toBe(cutsceneSpriteIdsDirect);
      const cutsceneActorsTs = readFileSync("src/core/cutscene-actors.ts", "utf8");
      const cutsceneStepsTs = readFileSync("src/core/cutscene-steps.ts", "utf8");
      expect(cutsceneActorsTs.trimEnd().split("\n").length).toBeLessThan(240);
      expect(cutsceneStepsTs.trimEnd().split("\n").length).toBeLessThan(185);
      expect(cutsceneStepsTs).not.toContain('./cutscene-actors"');
      expect(cutsceneStepsTs).not.toContain("./cutscene-actors'");

      // Milestone 655 / Track E19IO: Pure zero-cycle cutscene-advance.ts headroom split
      // routed into core-engine.
      const advanceGroup = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((group) => group.test.test("/src/core/cutscene-advance.ts"));
      expect(advanceGroup?.name).toBe("core-engine");
      const cutsceneTs = readFileSync("src/core/cutscene.ts", "utf8");
      const cutsceneAdvanceTs = readFileSync("src/core/cutscene-advance.ts", "utf8");
      expect(cutsceneTs.trimEnd().split("\n").length).toBeLessThan(115);
      expect(cutsceneAdvanceTs.trimEnd().split("\n").length).toBeLessThan(170);
      expect(cutsceneAdvanceTs).not.toMatch(/from\s+["']\.\/cutscene["']/);
      expect(cutsceneTs).toContain('from "./cutscene-advance"');

      // Zero-cycle npc-chatter-icons headroom split routed into ui-overlays
      const chatterGroup = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((group) => group.test.test("/src/ui/npc-chatter-icons.ts"));
      expect(chatterGroup?.name).toBe("ui-overlays");
      const chatterSrc = readFileSync("src/ui/npc-chatter.ts", "utf8");
      const chatterIconsSrc = readFileSync("src/ui/npc-chatter-icons.ts", "utf8");
      expect(chatterSrc.trimEnd().split("\n").length).toBeLessThan(195);
      expect(chatterIconsSrc.trimEnd().split("\n").length).toBeLessThan(130);
      expect(chatterIconsSrc).not.toMatch(/from\s+["']\.\/npc-chatter["']/);
      expect(chatterIconsSrc).toContain('setAttribute("aria-hidden", "true")');
      expect(chatterIconsSrc).not.toContain("<text");
      expect(chatterIconsSrc).not.toMatch(/svgElement\(\s*["']text["']/);

      // Milestone 582: pure zero-cycle cutscene-math-fx.ts headroom split into render-engine.
      const cutsceneMathFxGroup = [...chunkGroups]
        .sort((a, b) => b.priority - a.priority)
        .find((group) => group.test.test("/src/render/cutscene-math-fx.ts"));
      expect(cutsceneMathFxGroup?.name).toBe("render-engine");
      expect(CUTSCENE_LETTERBOX_MAX_PX_MATH).toBe(CUTSCENE_LETTERBOX_MAX_PX_FX);
      expect(CUTSCENE_LETTERBOX_MAX_PX).toBe(CUTSCENE_LETTERBOX_MAX_PX_FX);
      expect(computeLetterboxHeightMath).toBe(computeLetterboxHeightFx);
      expect(computeLetterboxHeight).toBe(computeLetterboxHeightFx);
      expect(computeCutscenePoseTransformMath).toBe(computeCutscenePoseTransformFx);
      expect(computeCutscenePoseTransform).toBe(computeCutscenePoseTransformFx);
      expect(cutsceneEmoteTextureKeyMath).toBe(cutsceneEmoteTextureKeyFx);
      expect(computeCutsceneBurstParticlesMath).toBe(computeCutsceneBurstParticlesFx);
      expect(computeCutsceneBurstParticles).toBe(computeCutsceneBurstParticlesFx);
      const cutsceneMathSrc = readFileSync("src/render/cutscene-math.ts", "utf8");
      const cutsceneMathFxSrc = readFileSync("src/render/cutscene-math-fx.ts", "utf8");
      expect(cutsceneMathSrc.trimEnd().split("\n").length).toBeLessThan(145);
      expect(cutsceneMathFxSrc.trimEnd().split("\n").length).toBeLessThan(185);
      expect(cutsceneMathFxSrc).not.toMatch(/from\s+["']\.\/cutscene-math["']/);
      expect(cutsceneMathFxSrc).not.toContain("pixi.js");
      expect(cutsceneMathFxSrc).not.toMatch(/\b(?:document|window)\b/);
    });

  it("sets dialogue advance hover tooltips on click-to-advance and clears on choices/hide", () => {
    class MiniNode {
      className = "";
      hidden = false;
      tabIndex = -1;
      type = "";
      disabled = false;
      textContent: string | null = "";
      private readonly styles = new Map<string, string>();
      style = {
        display: "",
        getPropertyValue: (name: string) => this.styles.get(name) ?? "",
        setProperty: (name: string, value: string) => { this.styles.set(name, value); },
      };
      dataset: Record<string, string> = {};
      private readonly attrs = new Map<string, string>();
      private readonly classes = new Set<string>();
      readonly nodes: MiniNode[] = [];
      parent: MiniNode | null = null;
      readonly classList = {
        add: (...names: string[]) => { for (const n of names) this.classes.add(n); },
        remove: (...names: string[]) => { for (const n of names) this.classes.delete(n); },
        toggle: (name: string, force?: boolean) => {
          const next = force ?? !this.classes.has(name);
          if (next) this.classes.add(name);
          else this.classes.delete(name);
          return next;
        },
      };
      get children(): { length: number; item: (i: number) => MiniNode | null } {
        return {
          length: this.nodes.length,
          item: (i: number): MiniNode | null => this.nodes[i] ?? null,
        };
      }
      get title(): string { return this.attrs.get("title") ?? ""; }
      set title(value: string) { this.attrs.set("title", value); }
      get lastElementChild(): MiniNode | null { return this.nodes.at(-1) ?? null; }
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      hasAttribute(name: string): boolean { return this.attrs.has(name); }
      append(...items: (MiniNode | string)[]): void {
        for (const item of items) {
          if (item instanceof MiniNode) {
            item.parent = this;
            this.nodes.push(item);
          }
        }
      }
      replaceChildren(): void { this.nodes.length = 0; }
      remove(): void {
        if (this.parent === null) return;
        const idx = this.parent.nodes.indexOf(this);
        if (idx >= 0) this.parent.nodes.splice(idx, 1);
        this.parent = null;
      }
      addEventListener(): void { /* no-op */ }
    }
    class MiniButton extends MiniNode {}

    const created: MiniNode[] = [];
    const prevDocument = globalThis.document;
    const prevButton = globalThis.HTMLButtonElement;
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: (tag: string) => {
          const node = tag === "button" ? new MiniButton() : new MiniNode();
          created.push(node);
          return node;
        },
        createElementNS: () => new MiniNode(),
        createTextNode: (text: string) => text,
      },
    });
    Object.defineProperty(globalThis, "HTMLButtonElement", {
      configurable: true,
      value: MiniButton,
    });

    try {
      const root = document.createElement("div");
      const dialogue = createDialogueBox(root);
      const findByClass = (token: string): MiniNode => {
        const hit = created.find((n) => n.className.split(/\s+/).includes(token));
        if (hit === undefined) throw new Error(`Missing dialogue node .${token}`);
        return hit;
      };
      const advanceTap = findByClass("dialogue-advance-tap");
      const box = findByClass("sticker-dialogue");
      const advance = findByClass("sticker-advance");

      expect(advanceTap.title).toBe("Click or press Enter to continue");
      expect(advance.title).toBe("Ready to advance (Enter / Space / Z)");
      expect(box.hasAttribute("title")).toBe(false);

      // Clickable line sets desktop hover title on .sticker-dialogue.
      dialogue.render({
        speaker: "Fae", text: "Morning sun over Cloverhollow.", revealed: 30,
        choices: [], selected: -1, canAdvance: true,
      });
      expect(box.getAttribute("title")).toBe("Click or press Enter to continue");
      expect(advanceTap.hidden).toBe(false);

      // Showing choices disables click-to-advance and removes title cleanly.
      dialogue.render({
        speaker: "Fae", text: "Where to next?", revealed: 14,
        choices: [{ text: "Meadow Park" }, { text: "Bubblegum Bay" }],
        selected: 0, canAdvance: false,
      });
      expect(box.hasAttribute("title")).toBe(false);
      expect(advanceTap.hidden).toBe(true);

      // Returning to clickable line restores title; hide() clears it cleanly.
      dialogue.render({
        speaker: "Maddie", text: "Purr!", revealed: 5,
        choices: [], selected: -1, canAdvance: true,
      });
      expect(box.getAttribute("title")).toBe("Click or press Enter to continue");
      dialogue.hide();
      expect(box.hidden).toBe(true);
      expect(box.hasAttribute("title")).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: prevDocument });
      Object.defineProperty(globalThis, "HTMLButtonElement", {
        configurable: true, value: prevButton,
      });
    }

    const stickerSrc = readFileSync("src/ui/sticker.ts", "utf8");
    expect(stickerSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(260);
    expect(stickerSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(256);
  });

  it("syncs zero-churn aria-label on Ambient NPC Chatter bubbles and clears on hide", () => {
    class ChatterNode {
      className = "";
      hidden = false;
      textContent: string | null = "";
      offsetWidth = 140;
      offsetHeight = 46;
      dataset: Record<string, string> = {};
      private readonly attrs = new Map<string, string>();
      private readonly styles = new Map<string, string>();
      private readonly classes = new Set<string>();
      readonly style = {
        getPropertyValue: (name: string) => this.styles.get(name) ?? "",
        setProperty: (name: string, value: string) => { this.styles.set(name, value); },
      };
      readonly classList = {
        add: (...names: string[]) => { for (const n of names) this.classes.add(n); },
        remove: (...names: string[]) => { for (const n of names) this.classes.delete(n); },
        toggle: (name: string, force?: boolean) => {
          const next = force ?? !this.classes.has(name);
          if (next) this.classes.add(name);
          else this.classes.delete(name);
          return next;
        },
      };
      setAttribute(name: string, value: string): void { this.attrs.set(name, value); }
      getAttribute(name: string): string | null { return this.attrs.get(name) ?? null; }
      removeAttribute(name: string): void { this.attrs.delete(name); }
      hasAttribute(name: string): boolean { return this.attrs.has(name); }
      append(): void { /* no-op */ }
      replaceChildren(): void { /* no-op */ }
    }
    const created: ChatterNode[] = [];
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    const prevComputed = globalThis.getComputedStyle;
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        createElement: () => {
          const node = new ChatterNode();
          created.push(node);
          return node;
        },
        createElementNS: () => new ChatterNode(),
        fonts: undefined,
      },
    });
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        innerWidth: 1280,
        innerHeight: 720,
        addEventListener: () => { /* no-op */ },
      },
    });
    Object.defineProperty(globalThis, "getComputedStyle", {
      configurable: true,
      value: () => ({ paddingTop: "0", paddingRight: "0", paddingBottom: "0", paddingLeft: "0" }),
    });
    try {
      const root = document.createElement("div");
      const chatter = createNpcChatter(root);
      const bubble = created.find((n) => n.className.includes("npc-chatter"));
      if (bubble === undefined) throw new Error("Missing .npc-chatter node");
      expect(bubble.hasAttribute("aria-label")).toBe(false);

      chatter.render({
        visible: true,
        npcId: "mom",
        speakerName: "Mom",
        text: "Don't forget your sweater!",
        tone: "warm",
        x: 420,
        y: 300,
        alpha: 1,
      });
      expect(bubble.hidden).toBe(false);
      expect(bubble.getAttribute("aria-label")).toBe("Mom: Don't forget your sweater!");

      chatter.render(null);
      expect(bubble.hidden).toBe(true);
      expect(bubble.hasAttribute("aria-label")).toBe(false);
    } finally {
      Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
      Object.defineProperty(globalThis, "window", { configurable: true, value: prevWin });
      Object.defineProperty(globalThis, "getComputedStyle", {
        configurable: true,
        value: prevComputed,
      });
    }

    const chatterSrc = readFileSync("src/ui/npc-chatter.ts", "utf8");
    expect(chatterSrc).toContain(
      'setAttribute(bubble, "aria-label", `${view.speakerName}: ${view.text}`)',
    );
    expect(chatterSrc).toContain('bubble.removeAttribute("aria-label")');
    expect(chatterSrc).not.toContain(".style.");
    expect(chatterSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(174);
    expect(chatterSrc.trimEnd().split("\n").length).toBeLessThanOrEqual(250);

    // Milestone 662 / Track E19IR: Pure zero-cycle cutscene-trigger-parsers.ts headroom split
    // off cutscene-parsers.ts with world-content routing and clean context re-export.
    const cutsceneParsersSrc = readFileSync("src/content/cutscene-parsers.ts", "utf8");
    const cutsceneTriggersSrc = readFileSync("src/content/cutscene-trigger-parsers.ts", "utf8");
    expect(cutsceneParsersSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(cutsceneTriggersSrc.trimEnd().split("\n").length).toBeLessThan(110);
    expect(cutsceneTriggersSrc).not.toMatch(/from\s+["']\.\/cutscene-parsers["']/);
    expect(cutsceneParsersSrc).toContain('from "./cutscene-trigger-parsers"');
    expect(cutsceneParsersSrc).toContain("export type { CutsceneValidationContext }");
    const matchedCutsceneTriggers = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/content/cutscene-trigger-parsers.ts"));
    expect(matchedCutsceneTriggers?.name).toBe("world-content");

    const ctx: CutsceneValidationContext = {
      areas: world.areas,
      characters: world.characters,
      party: world.party,
      story: world.story,
      storyVariable: () => true,
    };
    expect(parseCameraTarget("fae", "test.json", "to")).toBe("fae");
    expect(parseCameraTarget("actor:maddie", "test.json", "to")).toBe("actor:maddie");
    expect(parseCameraTarget({ x: 12, y: 34 }, "test.json", "to")).toEqual({ x: 12, y: 34 });
    expect(parseTrigger({ kind: "manual" }, "test.json", ctx)).toEqual({ kind: "manual" });
    expect(parseTrigger(undefined, "test.json", ctx)).toBeUndefined();
  });
});
