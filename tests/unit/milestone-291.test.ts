import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatSkillOptionLabel, type BattleSkillItem } from "../../src/ui/battle-skills";

const baseSkill: BattleSkillItem = {
  id: "skill:sunbeam-hum",
  label: "Sunbeam Hum",
  kind: "spell",
  role: "offense",
  mpCost: 2,
  restTurns: 0,
  targetScope: "all",
  disabled: false,
  disabledReason: null,
  detail: "2 MP",
  feeling: null,
  description: "Calms the whole group with warm sunbeams.",
};

describe("Milestone 291: Battle Skills & Treat Tray WCAG/VoiceOver Parity (E19AS)", () => {
  it("formats concise natural screen-reader labels for every BattleSkillItem state", () => {
    expect(
      formatSkillOptionLabel({
        ...baseSkill,
        id: "back",
        label: "Back",
        kind: null,
        role: null,
        mpCost: 0,
        detail: "",
        description: "",
      }),
    ).toBe("Back to battle commands");

    // Enabled attack without MP cost
    expect(
      formatSkillOptionLabel({
        ...baseSkill,
        id: "skill:brush-flurry",
        label: "Brush Flurry",
        kind: "attack",
        mpCost: 0,
        detail: "Free",
        description: "Paints a bright splash across nearby critters.",
      }),
    ).toBe("Brush Flurry, Attack, Free — Paints a bright splash across nearby critters.");

    expect(
      formatSkillOptionLabel({
        ...baseSkill,
        id: "skill:brush-flurry",
        label: "Brush Flurry",
        kind: "attack",
        mpCost: 0,
        detail: "",
        description: "Paints a bright splash across nearby critters.",
      }),
    ).toBe("Brush Flurry, Attack — Paints a bright splash across nearby critters.");

    // Enabled spell with MP cost
    expect(formatSkillOptionLabel(baseSkill)).toBe(
      "Sunbeam Hum, Spell, 2 MP — Calms the whole group with warm sunbeams.",
    );

    // Feeling-matched spell
    expect(formatSkillOptionLabel({ ...baseSkill, feeling: "grumpy" })).toBe(
      "Sunbeam Hum, Spell, 2 MP — Matches feeling! Calms the whole group with warm sunbeams.",
    );

    // Disabled low-MP spell omits redundant detail already present in disabledReason
    expect(
      formatSkillOptionLabel({
        ...baseSkill,
        disabled: true,
        disabledReason: "Need 2 MP",
      }),
    ).toBe(
      "Sunbeam Hum, Spell — Unavailable: Need 2 MP. Calms the whole group with warm sunbeams.",
    );

    // Disabled cooldown skill omits redundant "Resting 2t" detail
    expect(
      formatSkillOptionLabel({
        ...baseSkill,
        id: "skill:yarn-whirl",
        label: "Yarn Whirl",
        kind: "attack",
        mpCost: 0,
        restTurns: 2,
        detail: "Resting 2t",
        disabled: true,
        disabledReason: "Resting (2t)",
        description: "Spins yarn across nearby critters.",
      }),
    ).toBe("Yarn Whirl, Attack — Unavailable: Resting (2t). Spins yarn across nearby critters.");

    // Disabled skill without explicit reason falls back cleanly and preserves cost detail
    expect(
      formatSkillOptionLabel({
        ...baseSkill,
        disabled: true,
        disabledReason: null,
      }),
    ).toBe(
      "Sunbeam Hum, Spell, 2 MP — Unavailable: Not ready. " +
        "Calms the whole group with warm sunbeams.",
    );
  });

  it("enforces Battle Skill/Treat ARIA, :focus-visible, Journal ARIA & icons.ts cleanup", () => {
    const battleSkillsSrc = readFileSync("src/ui/battle-skills.ts", "utf8");
    expect(battleSkillsSrc).toContain('title.setAttribute("aria-live", "polite")');
    expect(battleSkillsSrc).toContain('title.setAttribute("aria-atomic", "true")');
    expect(battleSkillsSrc).toContain(
      'setAttribute(entry.button, "aria-label", formatSkillOptionLabel(item))',
    );

    const battleCommandMenuSrc = readFileSync("src/ui/battle-command-menu.ts", "utf8");
    expect(battleCommandMenuSrc).toContain('trayTitle.setAttribute("aria-live", "polite")');
    expect(battleCommandMenuSrc).toContain('trayTitle.setAttribute("aria-atomic", "true")');

    const battleCss = readFileSync("src/ui/battle.css", "utf8");
    const treatFocusMatch = /\.battle-treat-item:focus-visible\s*\{([^}]*)\}/.exec(battleCss);
    expect(treatFocusMatch, "Missing .battle-treat-item:focus-visible rule").not.toBeNull();
    expect(treatFocusMatch?.[1] ?? "").toContain("outline: 3px solid #6b9e56;");
    expect(treatFocusMatch?.[1] ?? "").toContain("outline-offset: 2px;");

    const journalSkillsSrc = readFileSync("src/ui/journal-skills.ts", "utf8");
    expect(journalSkillsSrc).toContain('"role", "list"');
    expect(journalSkillsSrc).toContain('"aria-label", "Learned skills"');
    expect(journalSkillsSrc).toContain('"role", "listitem"');
    expect(journalSkillsSrc).toContain(
      "`Next ${next.kind} unlocks at Level ${next.unlockLevel}: ${next.label}`",
    );

    const iconsSrc = readFileSync("src/ui/icons.ts", "utf8");
    expect(iconsSrc).not.toContain("battleCommandIcon");
    expect(iconsSrc).not.toContain("commandIconMarkup");
    expect(iconsSrc).not.toContain("fallbackCommandMarkup");
    const iconsLineCount = iconsSrc.trimEnd().split("\n").length;
    expect(iconsLineCount, `src/ui/icons.ts must be < 320 lines (got ${iconsLineCount})`)
      .toBeLessThan(320);
  });
});
