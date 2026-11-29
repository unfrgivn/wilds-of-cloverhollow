import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shouldAdvanceDialogueClick } from "../../src/ui/sticker";

function lineCount(path: string): number {
  return readFileSync(path, "utf8").trimEnd().split("\n").length;
}

describe("Direct-touch mobile/iOS battle controls polish", () => {
  it("evaluates shouldAdvanceDialogueClick across revealing, advanceable, and choice states",
    () => {
    expect(
      shouldAdvanceDialogueClick({
        visible: false,
        text: "Hello",
        revealed: 0,
        choices: [],
        canAdvance: true,
      }),
    ).toBe(false);

    // Still revealing -> tap advances to full reveal even if canAdvance is false.
    expect(
      shouldAdvanceDialogueClick({
        visible: true,
        text: "What should Fae do?",
        revealed: 5,
        choices: [],
        canAdvance: false,
      }),
    ).toBe(true);

    // Fully revealed in command phase (canAdvance: false) -> backdrop stays hidden.
    expect(
      shouldAdvanceDialogueClick({
        visible: true,
        text: "What should Fae do?",
        revealed: 19,
        choices: [],
        canAdvance: false,
      }),
    ).toBe(false);

    // Fully revealed intro/result/run line (canAdvance: true, no choices) -> advanceable.
    expect(
      shouldAdvanceDialogueClick({
        visible: true,
        text: "A fizzy frog hops out!",
        revealed: 22,
        choices: [],
        canAdvance: true,
      }),
    ).toBe(true);

    // Fully revealed Talk question with choices -> choices handle selection, not backdrop.
    expect(
      shouldAdvanceDialogueClick({
        visible: true,
        text: "Why are you fizzing?",
        revealed: 20,
        choices: [{ text: "Offer a breath" }, { text: "Listen closely" }],
        canAdvance: true,
      }),
    ).toBe(false);
  });

  it("removes green pre-selection on touch while keeping match/combo/disabled & press styles",
    () => {
    const battleCss = readFileSync("src/ui/battle.css", "utf8");
    const stickerCss = readFileSync("src/ui/sticker.css", "utf8");

    expect(battleCss).toContain(':root[data-touch="on"] .battle-command[aria-selected="true"]');
    expect(battleCss).toContain(
      ':root[data-touch="on"] .battle-command[aria-selected="true"]::before',
    );
    expect(battleCss).toContain(
      ':root[data-touch="on"] .battle-command.is-match[aria-selected="true"]',
    );
    expect(battleCss).toContain(
      ':root[data-touch="on"] .battle-command.is-combo[aria-selected="true"]',
    );
    expect(battleCss).toContain(
      ':root[data-touch="on"] .battle-command:active:not(:disabled):not([aria-disabled="true"])',
    );
    expect(battleCss).toContain(':root[data-touch="on"] .battle-treat-item[aria-selected="true"]');
    expect(battleCss).toContain(
      ':root[data-touch="on"] .battle-treat-item.is-back[aria-selected="true"]',
    );
    expect(battleCss).toContain(':root[data-touch="on"] .battle-treat-item:active');

    expect(stickerCss).toContain(
      ':root[data-touch="on"][data-battle="open"] .sticker-choice[aria-selected="true"]',
    );
    expect(stickerCss).toContain(
      ':root[data-touch="on"][data-battle="open"] .sticker-choice:active',
    );
    expect(stickerCss).toContain(
      ':root[data-touch="on"][data-battle="open"][data-battle-commands="open"] .sticker-subtitle',
    );
  });

  it(
    "wires .dialogue-advance-tap backdrop, touch .sticker-prompt, and .touch-stick-surface",
    () => {
    const stickerTs = readFileSync("src/ui/sticker.ts", "utf8");
    const stickerCss = readFileSync("src/ui/sticker.css", "utf8");
    const battleCss = readFileSync("src/ui/battle.css", "utf8");
    const touchTs = readFileSync("src/ui/touch-controls.ts", "utf8");
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");

    expect(stickerTs).toContain('advanceTap.className = "dialogue-advance-tap"');
    expect(stickerTs).not.toContain("battle-advance-tap");
    expect(stickerTs).toContain('advanceTap.setAttribute("aria-label", "Continue")');
    expect(stickerTs).toContain("advanceTap.hidden = true");
    expect(stickerTs).toContain("advanceTap.hidden = !canClickAdvance");

    const tapRule = stickerCss.match(/\.dialogue-advance-tap\s*\{[^}]*\}/)?.[0] ?? "";
    expect(tapRule).toContain("position: fixed;");
    expect(tapRule).toContain("inset: 0;");
    expect(tapRule).toContain("z-index: 8;");
    expect(tapRule).toContain("touch-action: manipulation;");
    expect(stickerCss).not.toContain("battle-advance-tap");
    expect(stickerCss).not.toContain(':root:not([data-battle="open"]) .dialogue-advance-tap');
    expect(stickerCss).not.toContain(':root[data-cutscene="open"] .dialogue-advance-tap');
    for (const flag of [
      'data-journal="open"',
      'data-defeat="open"',
      'data-qa-console="open"',
      'data-title="open"',
      'data-credits="open"',
      'data-shrine="open"',
      'data-decor="open"',
      'data-workbench="open"',
      'data-flute-wheel="open"',
      'data-photo="on"',
    ]) {
      expect(stickerCss).toContain(`:root[${flag}] .dialogue-advance-tap`);
    }

    const promptRule = stickerCss.match(/^\.sticker-prompt\s*\{[^}]*\}/m)?.[0] ?? "";
    expect(promptRule).toContain("pointer-events: auto;");
    expect(promptRule).toContain("touch-action: manipulation;");
    expect(promptRule).toContain("-webkit-tap-highlight-color: transparent;");
    expect(stickerCss).not.toMatch(/:root\[data-touch="on"\] \.sticker-prompt\s*\{/);

    const surfaceAppendIdx = touchTs.indexOf("root.append(surface)");
    const stickAppendIdx = touchTs.indexOf("root.append(stick)");
    expect(surfaceAppendIdx).toBeGreaterThan(-1);
    expect(stickAppendIdx).toBeGreaterThan(surfaceAppendIdx);
    expect(touchTs).toContain('surface.className = "touch-stick-surface"');
    expect(touchTs).toContain("surface.setPointerCapture(event.pointerId)");
    expect(touchTs).toContain("const origin: Point = { x: event.clientX, y: event.clientY }");

    const surfaceRule = touchCss.match(/\.touch-stick-surface\s*\{[^}]*\}/)?.[0] ?? "";
    expect(surfaceRule).toContain("position: fixed;");
    expect(surfaceRule).toContain("inset: 0;");
    expect(surfaceRule).toContain("pointer-events: auto;");
    expect(surfaceRule).toContain("touch-action: none;");
    for (const flag of [
      'data-dialogue="open"',
      'data-battle="open"',
      'data-cutscene="open"',
      'data-playground="open"',
      'data-flute-wheel="open"',
      'data-arcade="open"',
      'data-arcade-game="comet"',
      'data-journal="open"',
      'data-title="open"',
      'data-defeat="open"',
      'data-shrine="open"',
      'data-decor="open"',
      'data-workbench="open"',
      'data-qa-console="open"',
      'data-credits="open"',
      'data-photo="on"',
      'data-vista="open"',
      'data-discovery="open"',
    ]) {
      expect(touchCss).toContain(`:root[${flag}] .touch-stick-surface`);
    }

    const dialogueRule = stickerCss.match(/\.sticker-dialogue\s*\{[^}]*\}/)?.[0] ?? "";
    expect(dialogueRule).toContain("touch-action: manipulation;");

    for (const pattern of [
      /\.battle-command\s*\{[^}]*\}/,
      /\.battle-reward\s*\{[^}]*\}/,
      /\.battle-foe-plate\s*\{[^}]*\}/,
      /\.battle-together-btn,\s*\.battle-flute-btn,\s*\.battle-lasso-btn\s*\{[^}]*\}/,
      /\.battle-calm\.is-peekable\s*\{[^}]*\}/,
      /\.battle-peek-step\s*\{[^}]*\}/,
      /\.battle-peek-close\s*\{[^}]*\}/,
    ]) {
      const rule = battleCss.match(pattern)?.[0] ?? "";
      expect(rule, `missing touch-action: manipulation for ${pattern}`).toContain(
        "touch-action: manipulation;",
      );
    }
  });

  it("syncs data-battle-commands, widens dialogue, drops touch menus, and hides .touch-menu",
    () => {
    const bindingsTs = readFileSync("src/shell/shell-bindings.ts", "utf8");
    const mainTs = readFileSync("src/main.ts", "utf8");
    const galleryTs = readFileSync("src/dev/ui-gallery.ts", "utf8");
    const touchCss = readFileSync("src/ui/touch-controls.css", "utf8");
    const stickerCss = readFileSync("src/ui/sticker.css", "utf8");
    const battleCss = readFileSync("src/ui/battle.css", "utf8");

    expect(bindingsTs).toContain('"battleCommands"');
    expect(mainTs).toContain('syncOpenFlag("battleCommands", commandMenuView.visible)');
    expect(galleryTs).toContain('document.documentElement.dataset.battleCommands = "open"');
    expect(lineCount("src/main.ts")).toBeLessThan(880);

    expect(touchCss).toMatch(
      /:root\[data-touch="on"\]\[data-battle="open"\]\s*\{\s*--touch-reserve-right:\s*0px;\s*\}/,
    );
    const battleHide = touchCss.match(/:root\[data-battle="open"\][^{]*\{[^}]*\}/)?.[0] ?? "";
    expect(battleHide).toContain(".touch-stick");
    expect(battleHide).toContain(".touch-buttons");
    expect(battleHide).toContain(".touch-menu");
    expect(battleHide).toContain("display: none;");
    expect(stickerCss).toContain(
      ':root[data-battle="open"][data-battle-commands="open"] .sticker-dialogue',
    );
    expect(stickerCss).not.toMatch(/:root\[data-battle="open"\]\s+\.sticker-dialogue/);

    // Touch bottom-right anchoring comes after dual-combo rule so it wins on 5-button turns too.
    const comboRuleIdx = battleCss.indexOf(".battle-commands:has(.battle-command.is-combo)");
    const touchBottomIdx = battleCss.indexOf(
      ':root[data-touch="on"] .battle-commands,\n:root[data-touch="on"] .battle-treat-tray',
    );
    expect(comboRuleIdx).toBeGreaterThan(-1);
    expect(touchBottomIdx).toBeGreaterThan(comboRuleIdx);
    expect(battleCss).not.toContain(':root:not([data-touch="on"]) .battle-treat-tray');
    expect(battleCss).not.toContain(':root:not([data-touch="on"]) .battle-treat-list');
  });
});
