import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  evaluateStoryChronicle,
  STORY_SCENE_CUTSCENE_IDS,
} from "../../src/core/story-chronicle";
import { chronicleQuestPortraitCast } from "../../src/ui/portrait-medallion";
import { EXPRESSION_CAST_IDS } from "../../src/ui/portraits";

function makeWorld(vars: Record<string, unknown>) {
  return {
    storyVariable: (_ink: string, name: string): unknown => vars[name],
  };
}

describe("Milestone 301: Playground Valley Chronicle & Boot Loader Reduced-Motion Parity", () => {
  it("tracks Flora's Brass Seed Locket cleanly via Flora-first OR sandbox-first paths", () => {
    const fresh = evaluateStoryChronicle(makeWorld({}), { ink: "", cutscenesSeen: [] });
    expect(fresh.questsTotal).toBe(8);
    expect(fresh.questsDone).toBe(0);
    const unstarted = fresh.quests.find((q) => q.id === "brass-locket");
    expect(unstarted).toEqual({
      id: "brass-locket",
      title: "Flora's Brass Seed Locket",
      giver: "Flora",
      startArea: "Town Plaza",
      status: "unstarted",
      steps: [
        { label: "Playground Sandbox", done: false },
        { label: "Return to Flora", done: false },
      ],
      rewardNote: "12 coins & 1 warm snack",
    });

    // Path A: Talk to Flora first (playground_locket_quest = true, not yet dug up).
    const floraFirst = evaluateStoryChronicle(
      makeWorld({ playground_locket_quest: true }),
      { ink: "", cutscenesSeen: [] },
    );
    const activeViaFlora = floraFirst.quests.find((q) => q.id === "brass-locket");
    expect(activeViaFlora?.status).toBe("active");
    expect(activeViaFlora?.steps).toEqual([
      { label: "Playground Sandbox", done: false },
      { label: "Return to Flora", done: false },
    ]);

    // Path B: Dig up the locket in Playground Sandbox BEFORE talking to Flora.
    const sandboxFirst = evaluateStoryChronicle(
      makeWorld({ playground_locket_quest: false, playground_locket_found: true }),
      { ink: "", cutscenesSeen: [] },
    );
    const activeViaSandbox = sandboxFirst.quests.find((q) => q.id === "brass-locket");
    expect(activeViaSandbox?.status).toBe("active");
    expect(activeViaSandbox?.steps).toEqual([
      { label: "Playground Sandbox", done: true },
      { label: "Return to Flora", done: false },
    ]);

    // Completed: Return to Flora (playground_locket_returned = true).
    const completed = evaluateStoryChronicle(
      makeWorld({ playground_locket_returned: true }),
      { ink: "", cutscenesSeen: [] },
    );
    expect(completed.questsDone).toBe(1);
    const doneEntry = completed.quests.find((q) => q.id === "brass-locket");
    expect(doneEntry?.status).toBe("done");
    expect(doneEntry?.steps).toEqual([
      { label: "Playground Sandbox", done: true },
      { label: "Return to Flora", done: true },
    ]);

    // Flora is not in EXPRESSION_CAST_IDS, so portrait cast resolves cleanly to null.
    expect(new Set<string>(EXPRESSION_CAST_IDS).has("flora")).toBe(false);
    expect(chronicleQuestPortraitCast("brass-locket")).toBeNull();
  });

  it("tracks High on the Playground Swings with strict §1.2 Milo secrecy", () => {
    expect(STORY_SCENE_CUTSCENE_IDS).toHaveLength(23);
    expect(STORY_SCENE_CUTSCENE_IDS).not.toContain("playground-swing-memory");

    const unseen = evaluateStoryChronicle(
      makeWorld({ playground_swing_memory_seen: false, milo_revealed: false }),
      { ink: "", cutscenesSeen: [] },
    );
    expect(unseen.scenesTotal).toBe(26);
    expect(unseen.scenesSeen).toBe(0);
    const unseenSwing = unseen.scenes.find((s) => s.id === "playground-swing-memory");
    expect(unseenSwing).toEqual({
      id: "playground-swing-memory",
      title: "High on the Playground Swings",
      areaLabel: "Cloverhollow Playground",
      seen: false,
      hint: "Pump high on the Cloverhollow Playground swings to remember a warm afternoon.",
    });

    const witnessedPreReveal = evaluateStoryChronicle(
      makeWorld({ playground_swing_memory_seen: true, milo_revealed: false }),
      { ink: "", cutscenesSeen: [] },
    );
    expect(witnessedPreReveal.scenesSeen).toBe(1);
    const seenSwing = witnessedPreReveal.scenes.find((s) => s.id === "playground-swing-memory");
    expect(seenSwing?.seen).toBe(true);
    expect(seenSwing?.title).toBe("High on the Playground Swings");
    expect(JSON.stringify(witnessedPreReveal)).not.toMatch(/milo/i);
  });

  it("mirrors reduced-motion CSS and hydrates saved preference in index.html", () => {
    const html = readFileSync("index.html", "utf8");
    const gameSettingsSrc = readFileSync("src/platform/game-settings.ts", "utf8");
    const prefKeyMatch = /const preferenceKey = "([^"]+)";/.exec(gameSettingsSrc);
    expect(prefKeyMatch?.[1]).toBe("cloverhollow-settings");
    const expectedStorageKey = `CapacitorStorage.${prefKeyMatch?.[1] ?? ""}`;

    // CSS mirrors @media (prefers-reduced-motion: reduce) with :root[data-reduced-motion="on"].
    expect(html).toContain("@media (prefers-reduced-motion: reduce)");
    expect(html).toContain(':root[data-reduced-motion="on"] .boot-loader-fae');
    expect(html).toContain(':root[data-reduced-motion="on"] .boot-loader-shadow,');
    expect(html).toContain(':root[data-reduced-motion="on"] .boot-loader-dot');

    // Pre-boot inline script runs before #boot-loader and reads the exact real settings key.
    const scriptIdx = html.indexOf("<script>");
    const loaderIdx = html.indexOf('id="boot-loader"');
    expect(scriptIdx).toBeGreaterThan(-1);
    expect(loaderIdx).toBeGreaterThan(scriptIdx);

    const scriptMatch = /<script>([\s\S]*?)<\/script>/.exec(html);
    const scriptBody = scriptMatch?.[1] ?? "";
    expect(scriptBody).toContain(`localStorage.getItem("${expectedStorageKey}")`);
    expect(scriptBody).toContain("reducedMotion === true");
    expect(scriptBody).toContain('document.documentElement.dataset.reducedMotion = "on"');
    expect(scriptBody).toContain("try {");
    expect(scriptBody).toContain("catch");
  });
});
