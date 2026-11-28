import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, type CutscenePose, type State } from "../../src/core";
import {
  CHARACTER_POSE_ATLASES,
  parsePoseTags,
  poseAtlasIdForCharacter,
  selectCutsceneSpritePose,
  selectFaeOverworldPose,
  selectNpcOverworldPose,
} from "../../src/render/animation";
import { parseAtlasJson } from "../../src/ui/atlas";
import {
  CORE_EXPRESSION_CAST_IDS,
  cropPortraitFrame,
  EXPRESSION_CAST_IDS,
  expressionAtlasForCast,
  expressionPortraitSource,
  isExpressionPortraitAtlas,
  PORTRAIT_ATLASES,
  PORTRAIT_EXPRESSIONS,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
  speakerPortraitSource,
  WAVE_D_EXPRESSION_CAST_IDS,
  type ExpressionCastId,
} from "../../src/ui/portraits";

const { world, fixtures } = loadContent();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function makeClassroomState(overrides?: Partial<State>): State {
  const fixture = fixtures.classroom;
  if (fixture === undefined) throw new Error("Missing classroom fixture");
  return { ...createState(world, fixture), ...overrides };
}

describe("E21: Art Wave D1 Full Cast Multi-Expression Portraits", () => {
  it("resolves all 22 expression cast IDs across 5 expressions with spoiler safety", () => {
    expect(CORE_EXPRESSION_CAST_IDS).toHaveLength(10);
    expect(WAVE_D_EXPRESSION_CAST_IDS).toHaveLength(12);
    expect(EXPRESSION_CAST_IDS).toHaveLength(22);
    expect(PORTRAIT_ATLASES).toEqual([PORTRAITS_ATLAS, PORTRAITS_CAST_ATLAS]);
    expect(isExpressionPortraitAtlas(PORTRAITS_ATLAS)).toBe(true);
    expect(isExpressionPortraitAtlas(PORTRAITS_CAST_ATLAS)).toBe(true);
    expect(isExpressionPortraitAtlas("assets/characters/fae/fae.json")).toBe(false);

    const speakerAliases: readonly [string, ExpressionCastId][] = [
      // Core Wave A2 (10)
      ["Fae", "fae"],
      ["Maddie", "maddie"],
      ["Sue", "sue"],
      ["Jordan", "jordan"],
      ["Milo", "milo"],
      ["Mom", "mom"],
      ["Dad", "dad"],
      ["Grandpa Barnaby", "barnaby"],
      ["Ms. Maple", "teacher"],
      ["Nurse Holly", "nurse"],
      // Wave D1 Mini-Bosses (6) — calm, Fizzy, and role aliases
      ["Chef Mateo", "taco-chef"],
      ["Fizzy Chef Mateo", "taco-chef"],
      ["Taco Chef", "taco-chef"],
      ["Mr. Bell", "principal"],
      ["Fizzy Mr. Bell", "principal"],
      ["Principal", "principal"],
      ["Mr. Pip", "arcade-keeper"],
      ["Fizzy Mr. Pip", "arcade-keeper"],
      ["Arcade Keeper", "arcade-keeper"],
      ["Mrs. Flurry", "lodge-keeper"],
      ["Fizzy Mrs. Flurry", "lodge-keeper"],
      ["Lodge Keeper", "lodge-keeper"],
      ["Ms. Coral", "lifeguard"],
      ["Fizzy Ms. Coral", "lifeguard"],
      ["Lifeguard", "lifeguard"],
      ["Ms. Rowan", "art-teacher"],
      ["Fizzy Ms. Rowan", "art-teacher"],
      ["Art Teacher", "art-teacher"],
      // Wave D1 Townsfolk (6)
      ["Coach Ash", "coach"],
      ["Coach", "coach"],
      ["Buster", "buster"],
      ["Ranger Fern", "fern"],
      ["Fern", "fern"],
      ["Rosie", "rosie"],
      ["Grocer Pippin", "pippin"],
      ["Grocer", "pippin"],
      ["Pippin", "pippin"],
      ["Scooper Penny", "penny"],
      ["Scoops", "penny"],
      ["Penny", "penny"],
    ];

    const covered = new Set<ExpressionCastId>();
    for (const [speaker, castId] of speakerAliases) {
      covered.add(castId);
      const expectedAtlas = expressionAtlasForCast(castId);
      for (const expr of PORTRAIT_EXPRESSIONS) {
        const expected = {
          atlas: expectedAtlas,
          frame: `${castId}_${expr}`,
          cropMode: "bust" as const,
        };
        expect(expressionPortraitSource(speaker, expr), `${speaker} (${expr})`).toEqual(expected);
        expect(speakerPortraitSource(world, speaker, expr), `${speaker} (${expr})`).toEqual(
          expected,
        );
      }
    }
    expect([...covered].sort()).toEqual([...EXPRESSION_CAST_IDS].sort());

    // Calling speakerPortraitSource without expression retains base sprite crop behavior.
    const baseMateo = speakerPortraitSource(world, "Chef Mateo");
    expect(baseMateo).not.toBeNull();
    expect(baseMateo?.atlas).not.toBe(PORTRAITS_CAST_ATLAS);
    const baseRosie = speakerPortraitSource(world, "Rosie");
    expect(baseRosie).not.toBeNull();
    expect(baseRosie?.atlas).not.toBe(PORTRAITS_CAST_ATLAS);

    // Critical spoiler safety (§1.2): hooded kid identities NEVER resolve to Milo's portrait.
    for (const masked of ["Hooded kid", "Fizzy Kid", "Purple Hood", "Kid in Purple"]) {
      for (const expr of PORTRAIT_EXPRESSIONS) {
        expect(expressionPortraitSource(masked, expr), masked).toBeNull();
        const fallback = speakerPortraitSource(world, masked, expr);
        expect(fallback?.atlas).not.toBe(PORTRAITS_ATLAS);
        expect(fallback?.atlas).not.toBe(PORTRAITS_CAST_ATLAS);
      }
    }
  });

  it("ships portraits-cast.{json,webp} (60x 200x200), recipe, and review JPEGs", () => {
    const jsonDisk = join(process.cwd(), "public", PORTRAITS_CAST_ATLAS);
    const webpDisk = join(process.cwd(), "public/assets/portraits/portraits-cast.webp");
    expect(existsSync(jsonDisk)).toBe(true);
    expect(existsSync(webpDisk)).toBe(true);

    const atlas = parseAtlasJson(JSON.parse(readFileSync(jsonDisk, "utf8")), PORTRAITS_CAST_ATLAS);
    expect(atlas.meta.image).toBe("portraits-cast.webp");
    expect(atlas.meta.size?.w).toBeLessThanOrEqual(2048);
    expect(atlas.meta.size?.h).toBeLessThanOrEqual(2048);
    expect(Object.keys(atlas.frames)).toHaveLength(60);

    for (const castId of WAVE_D_EXPRESSION_CAST_IDS) {
      expect(expressionAtlasForCast(castId)).toBe(PORTRAITS_CAST_ATLAS);
      for (const expr of PORTRAIT_EXPRESSIONS) {
        const key = `${castId}_${expr}`;
        const frame = atlas.frames[key]?.frame;
        expect(frame, `missing frame ${key}`).toBeDefined();
        if (frame === undefined) continue;
        expect(frame.w).toBe(200);
        expect(frame.h).toBe(200);
        expect(frame.x + frame.w).toBeLessThanOrEqual(atlas.meta.size?.w ?? 0);
        expect(frame.y + frame.h).toBeLessThanOrEqual(atlas.meta.size?.h ?? 0);
        const cropped = cropPortraitFrame(frame, "bust");
        expect(cropped.w).toBe(cropped.h);
        expect(cropped.w).toBeGreaterThanOrEqual(170);
        expect(cropped.x).toBeGreaterThanOrEqual(frame.x);
        expect(cropped.y).toBeGreaterThanOrEqual(frame.y);
        expect(cropped.x + cropped.w).toBeLessThanOrEqual(frame.x + frame.w);
        expect(cropped.y + cropped.h).toBeLessThanOrEqual(frame.y + frame.h);
      }
    }

    const recipePath = join(process.cwd(), "art/recipes/portraits-wave-d.json");
    expect(existsSync(recipePath)).toBe(true);
    expect(isRecord(JSON.parse(readFileSync(recipePath, "utf8")))).toBe(true);
    expect(existsSync(join(process.cwd(), "art/review/e21-portraits-bosses.jpg"))).toBe(true);
    expect(existsSync(join(process.cwd(), "art/review/e21-portraits-townsfolk.jpg"))).toBe(true);
    expect(existsSync(join(process.cwd(), "art/review/e21-portraits-medallions.jpg"))).toBe(true);
  });
});

describe("E21: Art Wave D2 Milo Expressive Pose Sheet & Wiring", () => {
  it("ships milo-poses.{json,webp} (448x448, baseline 439, 6 poses), recipe, review JPEGs", () => {
    const relPath = CHARACTER_POSE_ATLASES.milo;
    expect(relPath).toBe("assets/characters/milo/milo-poses.json");
    if (relPath === undefined) return;

    const jsonDisk = join(process.cwd(), "public", relPath);
    const webpDisk = join(process.cwd(), "public/assets/characters/milo/milo-poses.webp");
    expect(existsSync(jsonDisk)).toBe(true);
    expect(existsSync(webpDisk)).toBe(true);

    const parsed: unknown = JSON.parse(readFileSync(jsonDisk, "utf8"));
    expect(isRecord(parsed)).toBe(true);
    if (!isRecord(parsed)) return;

    const meta = parsed.meta;
    expect(isRecord(meta)).toBe(true);
    if (isRecord(meta)) {
      expect(meta.image).toBe("milo-poses.webp");
      expect(meta.baseline).toBe(439);
      const size = meta.size;
      expect(isRecord(size)).toBe(true);
      if (isRecord(size)) {
        expect(typeof size.w === "number" && size.w <= 2048).toBe(true);
        expect(typeof size.h === "number" && size.h <= 2048).toBe(true);
      }
    }

    const expectedAnims = [
      "pose_sit",
      "pose_cheer",
      "pose_shock",
      "pose_sketch",
      "pose_shy_wave",
      "pose_hood_down",
    ] as const;
    expect(isRecord(parsed.frames)).toBe(true);
    expect(isRecord(parsed.animations)).toBe(true);
    if (isRecord(parsed.frames) && isRecord(parsed.animations)) {
      expect(Object.keys(parsed.animations).sort()).toEqual([...expectedAnims].sort());
      for (const anim of expectedAnims) {
        const list = parsed.animations[anim];
        expect(Array.isArray(list) && list.length === 1).toBe(true);
        if (!Array.isArray(list)) continue;
        const frameName = list[0];
        expect(typeof frameName).toBe("string");
        if (typeof frameName !== "string") continue;
        const entry = parsed.frames[frameName];
        expect(isRecord(entry)).toBe(true);
        if (!isRecord(entry)) continue;
        const rect = entry.frame;
        expect(isRecord(rect)).toBe(true);
        if (isRecord(rect)) {
          expect(rect.w).toBe(448);
          expect(rect.h).toBe(448);
        }
      }
    }

    const recipePath = join(process.cwd(), "art/recipes/milo-poses.json");
    expect(existsSync(recipePath)).toBe(true);
    expect(isRecord(JSON.parse(readFileSync(recipePath, "utf8")))).toBe(true);
    expect(existsSync(join(process.cwd(), "art/review/e21-milo-poses-cream.jpg"))).toBe(true);
    expect(existsSync(join(process.cwd(), "art/review/e21-milo-poses-dark.jpg"))).toBe(true);
  });

  it("parses Milo pose tags and aliases and keeps Fae immune to Milo-only poses", () => {
    expect(
      parsePoseTags([
        "pose: milo sketch",
        "pose: milo shy_wave",
        "pose: milo shy-wave",
        "pose: milo wave",
        "pose: milo hood_down",
        "pose: milo hood-down",
        "pose: milo hood_drop",
        "pose: milo-hoodie hood-drop",
        "pose: wave",
        "pose: hood-down",
        "pose: sketch",
      ]),
    ).toEqual([
      { target: "milo", pose: "sketch" },
      { target: "milo", pose: "shy_wave" },
      { target: "milo", pose: "shy_wave" },
      { target: "milo", pose: "shy_wave" },
      { target: "milo", pose: "hood_down" },
      { target: "milo", pose: "hood_down" },
      { target: "milo", pose: "hood_down" },
      { target: "milo-hoodie", pose: "hood_down" },
      { target: null, pose: "shy_wave" },
      { target: null, pose: "hood_down" },
      { target: null, pose: "sketch" },
    ]);

    expect(poseAtlasIdForCharacter("milo")).toBe("milo");
    expect(poseAtlasIdForCharacter("milo-hoodie")).toBe("milo");
    expect(poseAtlasIdForCharacter("fae")).toBe("fae");
    expect(poseAtlasIdForCharacter("rosie")).toBeNull();

    // Fae ignores Milo-only dialogue poses instead of snapping to pose_talk.
    const faeDialogueState = makeClassroomState({
      dialogue: {
        knot: "milo",
        speaker: "Fae",
        text: "Nice drawing, Milo!",
        revealed: 19,
        choices: [],
        selected: 0,
        ended: false,
      },
    });
    for (const tag of ["pose: sketch", "pose: shy_wave", "pose: hood_down", "pose: fae sketch"]) {
      expect(
        selectFaeOverworldPose({
          world,
          state: faeDialogueState,
          facing: "left",
          walkFrameCount: 6,
          walkCycleUnits: 120,
          activeRest: false,
          activePet: false,
          dialogueTags: [tag],
        }),
      ).toEqual({ animation: "idle_left", frame: 0, mirror: false });
    }
  });

  it("selects Milo overworld and cutscene sprite poses deterministically", () => {
    const idleState = makeClassroomState();
    // Resting/idle Milo without dialogue or cutscene never drifts from base idle.
    expect(
      selectNpcOverworldPose({ world, state: idleState, npcId: "milo", facing: "left" }),
    ).toBeNull();
    expect(
      selectNpcOverworldPose({ world, state: idleState, npcId: "rosie", facing: "left" }),
    ).toBeNull();

    const miloDialogue = makeClassroomState({
      dialogue: {
        knot: "milo",
        speaker: "Milo",
        text: "I sketched the trees by the pond.",
        revealed: 33,
        choices: [],
        selected: 0,
        ended: false,
      },
    });

    // All 6 Milo poses with mirror rules (directional sit/sketch/shy_wave vs symmetric)
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo", facing: "right",
        dialogueTags: ["pose: milo sit"],
      }),
    ).toEqual({ animation: "pose_sit", frame: 0, mirror: true });
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo", facing: "left",
        dialogueTags: ["pose: milo sketch"],
      }),
    ).toEqual({ animation: "pose_sketch", frame: 0, mirror: false });
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo", facing: "right",
        dialogueTags: ["pose: milo wave"],
      }),
    ).toEqual({ animation: "pose_shy_wave", frame: 0, mirror: true });
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo", facing: "right",
        dialogueTags: ["pose: milo cheer"],
      }),
    ).toEqual({ animation: "pose_cheer", frame: 0, mirror: false });
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo", facing: "right",
        dialogueTags: ["pose: milo shock"],
      }),
    ).toEqual({ animation: "pose_shock", frame: 0, mirror: false });
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo-hoodie", facing: "right",
        dialogueTags: ["pose: milo-hoodie hood-drop"],
      }),
    ).toEqual({ animation: "pose_hood_down", frame: 0, mirror: false });

    // Untargeted pose applies when Milo is the speaker; ignored when another speaker talks.
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo", facing: "right",
        dialogueTags: ["pose: sketch"],
      }),
    ).toEqual({ animation: "pose_sketch", frame: 0, mirror: true });
    expect(
      selectNpcOverworldPose({
        world, state: miloDialogue, npcId: "milo", facing: "left",
        dialogueTags: ["pose: talk"],
      }),
    ).toBeNull();
    const otherSpeaker = makeClassroomState({
      dialogue: {
        knot: "milo",
        speaker: "Fae",
        text: "Hi Milo!",
        revealed: 8,
        choices: [],
        selected: 0,
        ended: false,
      },
    });
    expect(
      selectNpcOverworldPose({
        world, state: otherSpeaker, npcId: "milo", facing: "left",
        dialogueTags: ["pose: sketch"],
      }),
    ).toBeNull();

    // Harness area always returns null.
    expect(
      selectNpcOverworldPose({
        world,
        state: { ...miloDialogue, area: "harness" },
        npcId: "milo",
        facing: "left",
        cutscenePose: "cheer",
        dialogueTags: ["pose: milo cheer"],
      }),
    ).toBeNull();

    // Cutscene sprite poses for milo & milo-hoodie; null for non-Milo or non-sprite cutscene poses.
    for (const id of ["milo", "milo-hoodie"]) {
      expect(selectCutsceneSpritePose(id, "cheer", "right")).toEqual({
        animation: "pose_cheer",
        frame: 0,
        mirror: false,
      });
      expect(selectCutsceneSpritePose(id, "hop", "left")).toEqual({
        animation: "pose_cheer",
        frame: 0,
        mirror: false,
      });
      expect(selectCutsceneSpritePose(id, "shock", "right")).toEqual({
        animation: "pose_shock",
        frame: 0,
        mirror: false,
      });
      expect(selectCutsceneSpritePose(id, "sit", "right")).toEqual({
        animation: "pose_sit",
        frame: 0,
        mirror: true,
      });
      expect(selectCutsceneSpritePose(id, "wave", "left")).toEqual({
        animation: "pose_shy_wave",
        frame: 0,
        mirror: false,
      });
      const unsupported: readonly CutscenePose[] = ["idle", "toss", "taunt"];
      for (const pose of unsupported) {
        expect(selectCutsceneSpritePose(id, pose, "left")).toBeNull();
      }
    }
    expect(selectCutsceneSpritePose("fae", "cheer", "left")).toBeNull();
    expect(selectCutsceneSpritePose("rosie", "wave", "left")).toBeNull();

    // Cutscene fallback when no dialogue pose directive matches.
    expect(
      selectNpcOverworldPose({
        world,
        state: idleState,
        npcId: "milo",
        facing: "right",
        cutscenePose: "wave",
      }),
    ).toEqual({ animation: "pose_shy_wave", frame: 0, mirror: true });
  });
});
