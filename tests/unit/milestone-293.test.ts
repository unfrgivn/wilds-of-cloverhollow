import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, levelUpLine } from "../../src/core";
import * as BattleViewModel from "../../src/shell/battle-view-model";
import * as ViewModels from "../../src/shell/view-models";
import type { AtlasImage } from "../../src/ui/atlas";
import { speakerAccent, type PortraitExpression } from "../../src/ui/portraits";

const content = loadContent();
const world = content.world;
const newGameFixture = content.fixtures["new-game"];
if (newGameFixture === undefined) throw new Error("Missing new-game fixture");

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 293: Joyful Level-Up Portraits, Clean Narrator VoiceOver & Split (E19AT)",
  () => {
  it("resolves party members from formatted levelUpLine notices including learned skills", () => {
    const faeBase = levelUpLine("Fae", 1, 2, { power: 2, magic: 0, life: 0, guard: 0 });
    const faeSkill = levelUpLine(
      "Fae", 2, 3, { power: 2, magic: 0, life: 0, guard: 0 }, false, ["Lullaby Glow"],
    );
    const maddieLine = levelUpLine(
      "Maddie", 3, 4, { power: 2, magic: 1, life: 0, guard: 0 }, true, ["Double Pounce"],
    );
    const sueLine = levelUpLine(
      "Sue", 1, 2, { power: 1, magic: 1, life: 0, guard: 0 }, true, ["Bubble Dome"],
    );
    const jordanLine = levelUpLine(
      "Jordan", 1, 2, { power: 2, magic: 0, life: 0, guard: 0 }, true, ["Acorn Lob"],
    );

    expect(BattleViewModel.levelUpNoticeMember(faeBase)).toBe("Fae");
    expect(BattleViewModel.levelUpNoticeMember(faeSkill, world.party)).toBe("Fae");
    expect(BattleViewModel.levelUpNoticeMember(maddieLine)).toBe("Maddie");
    expect(BattleViewModel.levelUpNoticeMember(maddieLine, world.party)).toBe("Maddie");
    expect(BattleViewModel.levelUpNoticeMember(sueLine)).toBe("Sue");
    expect(BattleViewModel.levelUpNoticeMember(sueLine, world.party)).toBe("Sue");
    expect(BattleViewModel.levelUpNoticeMember(jordanLine)).toBe("Jordan");
    expect(BattleViewModel.levelUpNoticeMember(jordanLine, world.party)).toBe("Jordan");

    const pupLine = levelUpLine("Pond Pup", 1, 2, { power: 1, magic: 0, life: 0, guard: 0 }, true);
    expect(BattleViewModel.levelUpNoticeMember(pupLine, world.party)).toBe("Pond Pup");

    // Non-level-up lines never match a party member.
    expect(BattleViewModel.levelUpNoticeMember("")).toBeNull();
    expect(BattleViewModel.levelUpNoticeMember("Fae found a shiny coin!")).toBeNull();
    expect(BattleViewModel.levelUpNoticeMember("What should Fae do?")).toBeNull();
    expect(BattleViewModel.levelUpNoticeMember("Reached level 2!")).toBeNull();
    expect(BattleViewModel.levelUpNoticeMember("Fountain Frog reached level 2!")).toBeNull();
  });

  it("attaches happy portrait & accent on level-up notices while keeping narration pure", () => {
    const baseState = createState(world, newGameFixture);
    const fakeBust = (name: string): AtlasImage => ({
      src: `assets/portraits/portraits.webp#${name}`,
      frame: { x: 12, y: 8, w: 176, h: 176 },
      atlas: { w: 1000, h: 2000 },
    });

    const cases: readonly [string, string][] = [
      [
        "Fae",
        levelUpLine("Fae", 2, 3, { power: 2, magic: 0, life: 0, guard: 0 }, false, [
          "Lullaby Glow",
        ]),
      ],
      [
        "Maddie",
        levelUpLine("Maddie", 3, 4, { power: 2, magic: 0, life: 0, guard: 0 }, true, [
          "Double Pounce",
        ]),
      ],
      ["Sue", levelUpLine("Sue", 1, 2, { power: 1, magic: 1, life: 0, guard: 0 }, true)],
      ["Jordan", levelUpLine("Jordan", 1, 2, { power: 2, magic: 0, life: 0, guard: 0 }, true)],
    ];

    for (const [member, notice] of cases) {
      const seenCalls: { speaker: string | null; expression?: PortraitExpression }[] = [];
      const expectedPortrait = fakeBust(member.toLowerCase());
      const view = BattleViewModel.buildDialogueView({
        world,
        state: baseState,
        battle: null,
        arcadeState: null,
        levelUpNotice: notice,
        speakerPortrait: (speaker, expression) => {
          seenCalls.push({ speaker, expression });
          return speaker === member ? expectedPortrait : null;
        },
      });
      expect(seenCalls).toEqual([{ speaker: member, expression: "happy" }]);
      expect(view).toEqual({
        speaker: null,
        text: notice,
        revealed: notice.length,
        choices: [],
        selected: -1,
        canAdvance: true,
        portrait: expectedPortrait,
        accent: speakerAccent(member),
        expression: "happy",
      });
    }

    // Regular speakerless narration remains portrait-free.
    const narrationView = BattleViewModel.buildDialogueView({
      world,
      state: {
        ...baseState,
        dialogue: {
          knot: "sign",
          speaker: null,
          text: "A sunny plaza fountain sparkles nearby.",
          revealed: 39,
          choices: [],
          selected: 0,
          ended: false,
        },
      },
      battle: null,
      arcadeState: null,
      levelUpNotice: null,
      speakerPortrait: (speaker) => (speaker === null ? null : fakeBust(speaker)),
    });
    expect(narrationView?.speaker).toBeNull();
    expect(narrationView?.portrait).toBeNull();
  });

  it("enforces clean VoiceOver narrator announcements and speakerless portrait rendering", () => {
    const stickerSrc = readFileSync("src/ui/sticker.ts", "utf8");
    expect(stickerSrc).toContain("const showPortrait = portraitImage !== null;");
    expect(stickerSrc).not.toContain("portraitImage !== null && view.speaker !== null");
    expect(stickerSrc).toContain(
      "view.speaker === null ? cachedParsed.plain : `${view.speaker}: ${cachedParsed.plain}`",
    );
    expect(stickerSrc).not.toContain('`${view.speaker ?? ""}: ${cachedParsed.plain}`');
  });

  it("re-exports battle-view-model identically with zero cycle and enforces line budgets", () => {
    expect(ViewModels.buildDialogueView).toBe(BattleViewModel.buildDialogueView);
    expect(ViewModels.buildBattleHudView).toBe(BattleViewModel.buildBattleHudView);
    expect(ViewModels.levelUpNoticeMember).toBe(BattleViewModel.levelUpNoticeMember);
    expect(ViewModels.resolveDialogueSpeakerSide).toBe(BattleViewModel.resolveDialogueSpeakerSide);
    expect(ViewModels.extractInkCurrentTags).toBe(BattleViewModel.extractInkCurrentTags);
    expect(ViewModels.extractInkExpression).toBe(BattleViewModel.extractInkExpression);

    const battleVmSrc = readFileSync("src/shell/battle-view-model.ts", "utf8");
    expect(battleVmSrc).not.toMatch(/from\s+["']pixi\.js["']/);
    expect(battleVmSrc).not.toMatch(/from\s+["']\.\/view-models["']/);

    const viewModelsLines = lineCount("src/shell/view-models.ts");
    const battleVmLines = lineCount("src/shell/battle-view-model.ts");
    expect(viewModelsLines, `view-models.ts must be < 360 lines (got ${viewModelsLines})`)
      .toBeLessThan(360);
    expect(battleVmLines, `battle-view-model.ts must be < 270 lines (got ${battleVmLines})`)
      .toBeLessThan(270);
  });
});
