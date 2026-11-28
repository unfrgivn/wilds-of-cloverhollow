import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { battleView, createState, startBattle, type State } from "../../src/core";
import * as BattleCommands from "../../src/core/battle-commands";
import * as BattleViewMod from "../../src/core/battle-view";
import { buildBattleHudView } from "../../src/shell/view-models";
import { battlePeekData, formatPeekStatusNote } from "../../src/ui/battle-peek";

const content = loadContent();
const world = content.world;
const rawPlaza = content.fixtures["plaza"];
if (rawPlaza === undefined) throw new Error("Missing plaza fixture");
const plazaFixture = rawPlaza;

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe(
  "Milestone 254: Status-Aware Battle Peek, Meter/Status ARIA & battle-commands.ts Split",
  () => {
    it("formats critter statuses in formatPeekStatusNote, battlePeekData, and HUD view", () => {
      expect(formatPeekStatusNote(undefined)).toBeNull();
      expect(formatPeekStatusNote([])).toBeNull();
      expect(
        formatPeekStatusNote([
          { label: "Tangled", turns: 2, description: "Next fizz burst softer" },
        ]),
      ).toBe("Tangled (2t): Next fizz burst softer");
      expect(
        formatPeekStatusNote([
          { label: "Tangled", turns: 2, description: "Next fizz burst softer" },
          { label: "Sleepy", turns: 1, description: "Bursts deal 1 less leaf." },
        ]),
      ).toBe("Tangled (2t): Next fizz burst softer · Sleepy (1t): Bursts deal 1 less leaf.");

      const base = createState(world, plazaFixture);
      const frog = world.critters["fountain-frog"];
      if (frog === undefined) throw new Error("Missing fountain-frog");
      const cleanBattle: State = {
        ...base,
        battle: { ...startBattle(world, base, frog), phase: "command" },
      };

      const cleanPeek = battlePeekData(world, cleanBattle);
      expect(cleanPeek?.statusNote).toBeNull();

      const statusPeek = battlePeekData(world, cleanBattle, {
        critterStatuses: [
          { label: "Tangled", turns: 2, description: "Next fizz burst softer" },
        ],
      });
      expect(statusPeek?.statusNote).toBe("Tangled (2t): Next fizz burst softer");

      const mixedBattle = cleanBattle.battle;
      if (mixedBattle === null) throw new Error("Expected active battle");
      // buildBattleHudView includes critter statuses and excludes party-only statuses.
      const mixedStatusState: State = {
        ...cleanBattle,
        battle: {
          ...mixedBattle,
          statuses: { tangled: 2, sleepy: 1, bubbled: 2 },
        },
      };
      const hud = buildBattleHudView({
        world,
        state: mixedStatusState,
        battle: battleView(world, mixedStatusState),
        partyCommands: {},
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
        inputMode: "keyboard",
      });
      expect(hud.peek?.statusNote).toContain("Sleepy (1t):");
      expect(hud.peek?.statusNote).toContain("Tangled (2t):");
      expect(hud.peek?.statusNote).not.toContain("Bubbled");

      const cleanHud = buildBattleHudView({
        world,
        state: cleanBattle,
        battle: battleView(world, cleanBattle),
        partyCommands: {},
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
        inputMode: "keyboard",
      });
      expect(cleanHud.peek?.statusNote).toBeNull();
    });

    it("enforces battle meter role=\"meter\", status-pill aria-label, and peek status row", () => {
      const metersSrc = readFileSync("src/ui/battle-meters.ts", "utf8");
      expect(metersSrc).toContain('energyRow.setAttribute("role", "meter")');
      expect(metersSrc).toContain('energyRow.setAttribute("aria-valuemin", "0")');
      expect(metersSrc).toContain('setAttribute(energyRow, "aria-valuemax", String(life.max))');
      expect(metersSrc).toContain('setAttribute(energyRow, "aria-valuenow", String(life.current))');
      expect(metersSrc).toContain(
        'setAttribute(energyRow, "aria-label", `Life ${life.current} of ${life.max}${lowSuffix}`)',
      );
      expect(metersSrc).toContain(
        'setAttribute(energy, "aria-label", `Energy ${params.energy} of ${life.max}`)',
      );
      expect(metersSrc).toContain('magicRow.setAttribute("role", "meter")');
      expect(metersSrc).toContain('magicRow.setAttribute("aria-valuemin", "0")');
      expect(metersSrc).toContain('setAttribute(magicRow, "aria-valuemax", String(magic.max))');
      expect(metersSrc).toContain('setAttribute(magicRow, "aria-valuenow", String(magic.current))');
      expect(metersSrc).toContain(
        'setAttribute(magicRow, "aria-label", `Magic ${magic.current} of ${magic.max}`)',
      );

      const statusRewardSrc = readFileSync("src/ui/battle-status-reward.ts", "utf8");
      expect(statusRewardSrc).toContain('setAttribute(pill, "title", item.description)');
      expect(statusRewardSrc).toContain('setAttribute(pill, "aria-label", aria)');
      expect(statusRewardSrc).toContain('item.turns === 1 ? "turn" : "turns"');

      const foesSrc = readFileSync("src/ui/battle-foes.ts", "utf8");
      expect(foesSrc).toContain("battle-peek-row battle-peek-status");
      expect(foesSrc).toContain("battle-peek-status-text");
      expect(foesSrc).toContain("peekStatusRow.hidden = statusNote === null;");

      const battleCss = readFileSync("src/ui/battle.css", "utf8");
      expect(battleCss).toContain(".battle-peek-status[hidden],");
      expect(battleCss).toContain(".battle-peek-status-text");

      const peekSrc = readFileSync("src/ui/battle-peek.ts", "utf8");
      expect(peekSrc).not.toMatch(
        /pixi\.js|\bdocument\b|\bwindow\b|\bHTMLElement\b|["']\.\/dom["']/,
      );
    });

    it("re-exports battle-commands identically, stays pure & acyclic, obeys line budgets", () => {
      expect(BattleViewMod.totalTreatCount).toBe(BattleCommands.totalTreatCount);
      expect(BattleViewMod.addTreat).toBe(BattleCommands.addTreat);
      expect(BattleViewMod.consumeTreat).toBe(BattleCommands.consumeTreat);
      expect(BattleViewMod.purchaseTreat).toBe(BattleCommands.purchaseTreat);
      expect(BattleViewMod.recoverMessage).toBe(BattleCommands.recoverMessage);
      expect(BattleViewMod.breatheMessage).toBe(BattleCommands.breatheMessage);
      expect(BattleViewMod.restTurn).toBe(BattleCommands.restTurn);
      expect(BattleViewMod.battleMessage).toBe(BattleCommands.battleMessage);
      expect(BattleViewMod.inTalkMode).toBe(BattleCommands.inTalkMode);
      expect(BattleViewMod.talkContent).toBe(BattleCommands.talkContent);
      expect(BattleViewMod.calmLimit).toBe(BattleCommands.calmLimit);
      expect(BattleViewMod.critterSideCommand).toBe(BattleCommands.critterSideCommand);
      expect(BattleViewMod.fluteAssistKind).toBe(BattleCommands.fluteAssistKind);
      expect(BattleViewMod.fluteAssistFriends).toBe(BattleCommands.fluteAssistFriends);
      expect(BattleViewMod.fluteAssistView).toBe(BattleCommands.fluteAssistView);
      expect(BattleViewMod.lassoAssistView).toBe(BattleCommands.lassoAssistView);
      expect(BattleViewMod.treatTrayItems).toBe(BattleCommands.treatTrayItems);
      expect(BattleViewMod.battleTurnRoster).toBe(BattleCommands.battleTurnRoster);
      expect(BattleViewMod.activeBattleActor).toBe(BattleCommands.activeBattleActor);
      expect(BattleViewMod.battleCommands).toBe(BattleCommands.battleCommands);
      expect(BattleViewMod.nextCommand).toBe(BattleCommands.nextCommand);
      expect(BattleViewMod.talkLine).toBe(BattleCommands.talkLine);
      expect(BattleViewMod.taggedGrade).toBe(BattleCommands.taggedGrade);
      expect(BattleViewMod.revealCharacters).toBe(BattleCommands.revealCharacters);

      const commandsSrc = readFileSync("src/core/battle-commands.ts", "utf8");
      for (const forbidden of [
        /\bwindow\b/,
        /\bdocument\b/,
        /from\s+["']pixi\.js["']/,
        /\bsetTimeout\b/,
        /\bsetInterval\b/,
        /\bDate\b/,
        /Math\.random/,
        /from\s+["']\.\/battle-view["']/,
      ]) {
        expect(commandsSrc, `battle-commands.ts must not match ${forbidden}`)
          .not.toMatch(forbidden);
      }

      expect(lineCount("src/core/battle-view.ts")).toBeLessThan(580);
      expect(lineCount("src/core/battle-commands.ts")).toBeLessThan(430);
      expect(lineCount("src/ui/battle-overlays.ts")).toBeLessThan(600);
      expect(lineCount("src/ui/battle-foes.ts")).toBeLessThan(600);
      expect(lineCount("src/ui/battle-peek.ts")).toBeLessThan(600);
      expect(lineCount("src/ui/battle-meters.ts")).toBeLessThan(600);
    });
  },
);
