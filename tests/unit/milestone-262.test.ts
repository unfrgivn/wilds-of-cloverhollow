import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { battleCommandPreview, type BattleCommand } from "../../src/ui/battle-overlays";
import { JOURNAL_NOTES_HORIZONTAL_SELECTOR } from "../../src/ui/journal-nav";

function makeCommand(overrides: Partial<BattleCommand>): BattleCommand {
  return {
    id: "soothe",
    label: "Soothe",
    detail: null,
    disabled: false,
    feeling: null,
    ...overrides,
  };
}

describe(
  "Milestone 262: Journal KeyB Precedence, NOTES Arrow Parity & Low-MP Preview (E19AG)",
  () => {
  it("shows clear low-MP preview copy for disabled MP-gated Recover and Synergy Combos", () => {
    expect(
      battleCommandPreview(
        makeCommand({
          id: "recover",
          label: "Recover",
          detail: "Need 2 MP",
          disabled: true,
        }),
        "Fizzy Frog",
        null,
      ),
    ).toBe("Not enough Magic (Need 2 MP) — use Breathe or a Snack!");

    expect(
      battleCommandPreview(
        makeCommand({
          id: "combo:yarn-ball-lullaby",
          label: "Yarn-Ball Lullaby",
          detail: "Need 3 MP",
          disabled: true,
          combo: true,
        }),
        "Zoomie Pup",
        "Zoomy",
      ),
    ).toBe("Not enough Magic (Need 3 MP) — use Breathe or a Snack!");

    expect(
      battleCommandPreview(
        makeCommand({
          id: "combo:cloverhollow-harmony",
          label: "Cloverhollow Harmony",
          detail: "need 4 mp",
          disabled: true,
          combo: true,
        }),
        "Spiky Owl",
        null,
        true,
      ),
    ).toBe("Not enough Magic (need 4 mp) — use Breathe or a Snack!");
  });

  it("preserves empty-snack and cooldown disabled preview copy unchanged", () => {
    expect(
      battleCommandPreview(
        makeCommand({ id: "snack", label: "Snack", detail: "×0", disabled: true }),
        "Fizzy Frog",
        null,
      ),
    ).toBe("No snacks or treats left right now.");

    expect(
      battleCommandPreview(
        makeCommand({ id: "play", label: "Play", detail: "resting", disabled: true }),
        "Fizzy Frog",
        null,
      ),
    ).toBe("Catching a breath (resting).");

    expect(
      battleCommandPreview(
        makeCommand({ id: "cast", label: "Cast", detail: "reeling in", disabled: true }),
        "Fizzy Frog",
        "Curious",
      ),
    ).toBe("Catching a breath (reeling in).");
  });

  it("runs handleOverlayKeydown before KeyB togglePins and guards modifiers", () => {
    const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
    const overlayIdx = navSrc.indexOf("if (host.handleOverlayKeydown(event)) return;");
    const keyBIdx = navSrc.indexOf('event.code === "KeyB"');
    const togglePinsIdx = navSrc.indexOf("host.togglePins?.()");
    expect(overlayIdx).toBeGreaterThan(-1);
    expect(keyBIdx).toBeGreaterThan(overlayIdx);
    expect(togglePinsIdx).toBeGreaterThan(keyBIdx);

    const keyBBlock = navSrc.slice(overlayIdx, togglePinsIdx + 80);
    expect(keyBBlock).toContain("!event.repeat");
    expect(keyBBlock).toContain("!event.ctrlKey");
    expect(keyBBlock).toContain("!event.metaKey");
    expect(keyBBlock).toContain("!event.altKey");
  });

  it("matches every NOTES control in ownsArrowHorizontal and input-shortcuts.ts", () => {
    const expectedSelectors = [
      ".journal-slot.is-inspectable",
      ".journal-camp-btn",
      ".journal-treat-pill",
      "button.journal-gems",
      "button.journal-ribbons-banner",
      "button.journal-pins-banner",
    ];
    for (const selector of expectedSelectors) {
      expect(JOURNAL_NOTES_HORIZONTAL_SELECTOR).toContain(selector);
    }

    const navSrc = readFileSync("src/ui/journal-nav.ts", "utf8");
    expect(navSrc).toContain("target.matches(JOURNAL_NOTES_HORIZONTAL_SELECTOR)");

    const shortcutsSrc = readFileSync("src/shell/input-shortcuts.ts", "utf8");
    expect(shortcutsSrc).toContain("JOURNAL_NOTES_HORIZONTAL_SELECTOR");
  });
});
