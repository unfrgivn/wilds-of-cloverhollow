import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluateStoryChronicle,
  STORY_SCENE_CUTSCENE_IDS,
} from "../../src/core/story-chronicle";
import {
  createInputShortcuts,
  photoKeyAction,
  type OverlayGateContext,
  type ShortcutGamepadSource,
  type ShortcutKeyEvent,
} from "../../src/shell/input-shortcuts";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function makeWorld(vars: Record<string, unknown>) {
  return {
    storyVariable: (_ink: string, name: string): unknown => vars[name],
  };
}

function makeKeyEvent(code: string): ShortcutKeyEvent {
  return {
    code,
    repeat: false,
    target: null,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
  };
}

function idleGamepad(): ShortcutGamepadSource {
  return {
    poll: () => [],
    consumeActivity: () => false,
    consumePhotoAction: () => null,
    consumeBumperStep: () => 0,
    consumeNavStep: () => null,
    consumeConfirmEdge: () => false,
    rightStickY: () => 0,
    clearTaps: () => undefined,
  };
}

function makeGateContext(photoMode: boolean): OverlayGateContext {
  return {
    state: {
      dialogue: null,
      battle: null,
      arcade: null,
      journalOpen: false,
      transition: null,
      finale: null,
      cutscene: undefined,
      area: "plaza",
    },
    titleMode: null,
    qaMenuOpen: false,
    qaConsoleOpen: false,
    qaBlocked: false,
    photoMode,
  };
}

describe("Milestone 243: Valley Chronicle & Photo Mode Rule-of-Thirds Grid", () => {
  it("evaluates empty, mid-journey, and complete Town Quests, Clues, and Story Scenes", () => {
    const empty = evaluateStoryChronicle(makeWorld({}), { ink: "", cutscenesSeen: [] });
    expect(empty.questsDone).toBe(0);
    expect(empty.questsTotal).toBe(8);
    expect(empty.cluesFound).toBe(0);
    expect(empty.cluesTotal).toBe(5);
    expect(empty.mysterySolved).toBe(false);
    expect(empty.scenesSeen).toBe(0);
    expect(empty.scenesTotal).toBe(26);
    expect(empty.quests.every((quest) => quest.status === "unstarted")).toBe(true);
    expect(empty.clues.every((clue) => !clue.found)).toBe(true);
    expect(empty.scenes.every((scene) => !scene.seen)).toBe(true);

    const mid = evaluateStoryChronicle(
      makeWorld({
        star_chart_done: true,
        kite_chain_quest: true,
        kite_tail_park: true,
        kite_tail_lane: true,
        milo_beat_school: true,
        milo_beat_plaza: true,
        milo_beat_bay: true,
        vignette_pip_seen: true,
        milo_revealed: false,
      }),
      { ink: "", cutscenesSeen: ["dawn-wakeup", "plaza-hood-sighting"] },
    );
    expect(mid.questsDone).toBe(1);
    expect(mid.cluesFound).toBe(3);
    expect(mid.mysterySolved).toBe(false);
    expect(mid.scenesSeen).toBe(6);

    const starChart = mid.quests.find((q) => q.id === "star-chart");
    expect(starChart?.status).toBe("done");
    expect(starChart?.steps.every((s) => s.done)).toBe(true);

    const kite = mid.quests.find((q) => q.id === "kite-chain");
    expect(kite?.status).toBe("active");
    expect(kite?.steps.filter((s) => s.done).map((s) => s.label)).toEqual([
      "Meadow Park",
      "Sunberry Lane",
    ]);
    expect(kite?.steps.filter((s) => !s.done).map((s) => s.label)).toEqual([
      "Willowbrook Crossing",
      "Bay Boardwalk",
    ]);

    const complete = evaluateStoryChronicle(
      makeWorld({
        star_chart_done: true,
        kite_chain_done: true,
        lullaby_done: true,
        valley_spice_done: true,
        playground_locket_returned: true,
        errand_sprout_done_once: true,
        errand_bulletin_done_once: true,
        errand_fish_done_once: true,
        milo_beat_school: true,
        milo_beat_plaza: true,
        milo_beat_bay: true,
        milo_beat_pass: true,
        milo_beat_loft: true,
        milo_revealed: true,
        vignette_flurry_seen: true,
        vignette_rowan_seen: true,
        vignette_bell_seen: true,
        vignette_coral_seen: true,
        vignette_pip_seen: true,
        vignette_mateo_seen: true,
        seal_open: true,
        h2h_fae_maddie_done: true,
        h2h_fae_sue_done: true,
        h2h_fae_jordan_done: true,
        h2h_sue_jordan_done: true,
        h2h_clubhouse_trio_done: true,
        h2h_sanctuary_encore_done: true,
        playground_swing_memory_seen: true,
        echo_sprout_song_seen: true,
        echo_park_ribbon_seen: true,
      }),
      {
        ink: "",
        cutscenesSeen: [
          "dawn-wakeup",
          "plaza-hood-sighting",
          "sue-bay-intro",
          "jordan-pass-intro",
        ],
      },
    );
    expect(complete.questsDone).toBe(8);
    expect(complete.cluesFound).toBe(5);
    expect(complete.mysterySolved).toBe(true);
    expect(complete.scenesSeen).toBe(26);

    const diskCutscenes = readdirSync("content/cutscenes")
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.replace(/\.json$/, ""))
      .sort();
    expect([...STORY_SCENE_CUTSCENE_IDS].sort()).toEqual(diskCutscenes);
    expect(complete.scenes.map((scene) => scene.id).sort()).toEqual(
      [
        ...diskCutscenes,
        "playground-swing-memory",
        "echo-sprout-song",
        "echo-park-ribbon",
      ].sort(),
    );
  });

  it("enforces strict spec §1.2 secrecy with zero /milo/i pre-reveal even at 5/5 clues", () => {
    const allCluesPreReveal = evaluateStoryChronicle(
      makeWorld({
        star_chart_done: true,
        kite_chain_done: true,
        lullaby_done: true,
        valley_spice_done: true,
        playground_locket_returned: true,
        playground_swing_memory_seen: true,
        milo_beat_school: true,
        milo_beat_plaza: true,
        milo_beat_bay: true,
        milo_beat_pass: true,
        milo_beat_loft: true,
        milo_revealed: false,
      }),
      { ink: "", cutscenesSeen: [...STORY_SCENE_CUTSCENE_IDS] },
    );
    expect(allCluesPreReveal.cluesFound).toBe(5);
    expect(allCluesPreReveal.mysterySolved).toBe(false);
    expect(JSON.stringify(allCluesPreReveal)).not.toMatch(/milo/i);

    const loft = allCluesPreReveal.clues.find((c) => c.id === "loft-sketch");
    expect(loft?.areaLabel).toBe("Neighborhood Sketch Loft");
  });

  it("maps KeyG to Photo Mode framing grid strictly while Photo Mode is active", () => {
    expect(photoKeyAction("KeyG")).toBe("grid");

    let photoMode = false;
    let toggles = 0;
    const shortcuts = createInputShortcuts({
      getContext: () => makeGateContext(photoMode),
      getBattlePeekOpen: () => false,
      setBattlePeek: () => undefined,
      setPhotoMode: (open) => { photoMode = open; },
      snapPostcard: () => undefined,
      onTogglePhotoGrid: () => { toggles += 1; },
      journal: {
        hasOpenOverlay: () => false,
        dismissOverlay: () => false,
        stepOverlay: () => false,
        stepPage: () => undefined,
        scrollActivePage: () => false,
        navigateFocus: () => false,
        activateFocused: () => false,
      },
      gamepad: idleGamepad(),
      clearKeyboardTaps: () => undefined,
      swallow: () => undefined,
      playChoiceMove: () => undefined,
      invalidate: () => undefined,
    });

    shortcuts.handleKeydown(makeKeyEvent("KeyG"));
    expect(toggles).toBe(0);

    photoMode = true;
    shortcuts.handleKeydown(makeKeyEvent("KeyG"));
    expect(toggles).toBe(1);
    shortcuts.handleKeydown(makeKeyEvent("KeyG"));
    expect(toggles).toBe(2);
  });

  it("enforces zero <text> SVG nodes, touch/reduced-motion CSS, and file line budgets", () => {
    const chronicleTs = readFileSync("src/ui/journal-chronicle.ts", "utf8");
    expect(chronicleTs).not.toMatch(/<text\b/i);

    const chronicleCss = readFileSync("src/ui/journal-chronicle.css", "utf8");
    expect(chronicleCss).toContain(':root[data-touch="on"] .journal-chronicle-btn');
    expect(chronicleCss).toContain(':root[data-touch="on"] .journal-chronicle-tab');
    expect(chronicleCss).toContain("min-height: 44px;");
    expect(chronicleCss).toContain("-webkit-touch-callout: none;");
    expect(chronicleCss).toContain(':root[data-reduced-motion="on"]');

    const gridCss = readFileSync("src/ui/photo-grid.css", "utf8");
    expect(gridCss).toContain(':root[data-photo="off"] .photo-grid-overlay');
    expect(gridCss).toContain("pointer-events: none;");

    expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
    expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
    expect(lineCount("src/ui/journal-treasures-card.ts")).toBeLessThan(270);
    expect(lineCount("src/ui/photo-grid.ts")).toBeLessThan(90);
    expect(lineCount("src/ui/photo-grid.css")).toBeLessThan(110);
    expect(lineCount("src/main.ts")).toBeLessThan(880);

    const uiFiles = readdirSync("src/ui")
      .filter((name) => name.endsWith(".ts"))
      .sort()
      .map((name) => join("src/ui", name));
    for (const file of uiFiles) {
      const lines = lineCount(file);
      expect(lines, `${file} must be < 600 lines (got ${lines})`).toBeLessThan(600);
    }
  });
});
