import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as npcConditions from "../../src/core/npc-conditions";
import * as npcEvents from "../../src/core/npc-events";
import * as npcParty from "../../src/core/npc-party";
import * as playground from "../../src/core/playground";
import * as playgroundPoses from "../../src/core/playground-poses";
import * as qa from "../../src/dev/qa";
import * as qaConsoleUi from "../../src/dev/qa-console-ui";
import {
  battlePartyHealthAlert,
  type BattleHealthState,
} from "../../src/ui/battle-meters";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listAllTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listAllTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

describe(
  "Milestone 330: Battle Party VoiceOver Live Alerts & Global <=600-Line src/core/ Gate",
  () => {
    it("projects trouble, resting, and revival transitions via battlePartyHealthAlert", () => {
      // Initial battle open (empty previous state) stays silent even if members start hurt/resting.
      expect(
        battlePartyHealthAlert(new Map(), [
          { id: "fae", name: "Fae", healthState: "ok" },
          { id: "maddie", name: "Maddie", healthState: "danger" },
          { id: "sue", name: "Sue", healthState: "resting" },
        ]),
      ).toBeNull();

      // Transition into danger announces low health.
      const healthy = new Map<string, BattleHealthState>([
        ["fae", "ok"],
        ["maddie", "ok"],
      ]);
      expect(
        battlePartyHealthAlert(healthy, [
          { id: "fae", name: "Fae", healthState: "ok" },
          { id: "maddie", name: "Maddie", healthState: "danger" },
        ]),
      ).toBe("Maddie is low on health!");

      // Caution -> danger also announces low health.
      const caution = new Map<string, BattleHealthState>([["maddie", "caution"]]);
      expect(
        battlePartyHealthAlert(caution, [{ id: "maddie", name: "Maddie", healthState: "danger" }]),
      ).toBe("Maddie is low on health!");

      // Danger -> resting announces resting.
      const danger = new Map<string, BattleHealthState>([["maddie", "danger"]]);
      expect(
        battlePartyHealthAlert(danger, [{ id: "maddie", name: "Maddie", healthState: "resting" }]),
      ).toBe("Maddie is resting!");

      // Resting -> caution (revived) announces back up, and does NOT double-announce low health.
      const resting = new Map<string, BattleHealthState>([["maddie", "resting"]]);
      expect(
        battlePartyHealthAlert(resting, [
          { id: "maddie", name: "Maddie", healthState: "caution" },
        ]),
      ).toBe("Maddie is back up!");
      expect(
        battlePartyHealthAlert(resting, [
          { id: "maddie", name: "Maddie", healthState: "danger" },
        ]),
      ).toBe("Maddie is back up!");

      // Unchanged or non-alert transitions return null.
      expect(
        battlePartyHealthAlert(danger, [{ id: "maddie", name: "Maddie", healthState: "danger" }]),
      ).toBeNull();
      expect(
        battlePartyHealthAlert(resting, [
          { id: "maddie", name: "Maddie", healthState: "resting" },
        ]),
      ).toBeNull();
      expect(
        battlePartyHealthAlert(danger, [{ id: "maddie", name: "Maddie", healthState: "ok" }]),
      ).toBeNull();

      // Multiple simultaneous transitions join cleanly into one polite atomic utterance.
      const multi = new Map<string, BattleHealthState>([
        ["fae", "ok"],
        ["maddie", "danger"],
      ]);
      expect(
        battlePartyHealthAlert(multi, [
          { id: "fae", name: "Fae", healthState: "danger" },
          { id: "maddie", name: "Maddie", healthState: "resting" },
        ]),
      ).toBe("Fae is low on health! Maddie is resting!");

      // Verify polite atomic status region markup and visually hidden offscreen styling.
      const metersSrc = readFileSync("src/ui/battle-meters.ts", "utf8");
      expect(metersSrc).toContain('element("span", "battle-party-alert-live", portraits)');
      expect(metersSrc).toContain('setAttribute(alertLive, "role", "status");');
      expect(metersSrc).toContain('setAttribute(alertLive, "aria-live", "polite");');
      expect(metersSrc).toContain('setAttribute(alertLive, "aria-atomic", "true");');

      const hudCss = readFileSync("src/ui/battle-party-hud.css", "utf8");
      expect(hudCss).toContain(".battle-party-alert-live");
      expect(hudCss).toContain("clip-path: inset(50%);");
    });

    it("preserves zero-cycle === re-exports for playground-poses, npc-party, & qa-console-ui",
      () => {
        const posesSrc = readFileSync("src/core/playground-poses.ts", "utf8");
        expect(posesSrc).not.toMatch(/from\s+["']\.\/playground["']/);

        const condSrc = readFileSync("src/core/npc-conditions.ts", "utf8");
        expect(condSrc).not.toMatch(/from\s+["']\.\/npc-(?:events|party)["']/);

        const partySrc = readFileSync("src/core/npc-party.ts", "utf8");
        expect(partySrc).not.toMatch(/from\s+["']\.\/npc-events["']/);

        const qaUiSrc = readFileSync("src/dev/qa-console-ui.ts", "utf8");
        expect(qaUiSrc).not.toMatch(/from\s+["']\.\/qa["']/);

        expect(playground.smoothWave).toBe(playgroundPoses.smoothWave);
        expect(playground.swingSeatPose).toBe(playgroundPoses.swingSeatPose);
        expect(playground.swingCheerSlots).toBe(playgroundPoses.swingCheerSlots);
        expect(playground.slideRiderPose).toBe(playgroundPoses.slideRiderPose);
        expect(playground.pickSeesawPartner).toBe(playgroundPoses.pickSeesawPartner);
        expect(playground.seesawPose).toBe(playgroundPoses.seesawPose);
        expect(playground.sandboxTreasureRoll).toBe(playgroundPoses.sandboxTreasureRoll);
        expect(playground.binocularsVistaCamera).toBe(playgroundPoses.binocularsVistaCamera);
        expect(core.swingSeatPose).toBe(playgroundPoses.swingSeatPose);
        expect(core.seesawPose).toBe(playgroundPoses.seesawPose);
        expect(core.binocularsVistaCamera).toBe(playgroundPoses.binocularsVistaCamera);

        expect(npcEvents.makePartyBubble).toBe(npcParty.makePartyBubble);
        expect(npcEvents.evaluatePartyBanter).toBe(npcParty.evaluatePartyBanter);
        expect(npcEvents.evaluatePartyLife).toBe(npcParty.evaluatePartyLife);
        expect(npcEvents.dist).toBe(npcConditions.dist);
        expect(npcEvents.envelopeAlpha).toBe(npcConditions.envelopeAlpha);
        expect(npcEvents.matchesConditionAt).toBe(npcConditions.matchesConditionAt);
        expect(npcEvents.reactionRippleTicks).toBe(npcConditions.reactionRippleTicks);

        expect(qa.QA_SETTING_TOGGLES).toBe(qaConsoleUi.QA_SETTING_TOGGLES);
        expect(qa.qaSettingPressed).toBe(qaConsoleUi.qaSettingPressed);
        expect(qa.buildSavesTab).toBe(qaConsoleUi.buildSavesTab);
        expect(qa.buildSettingsTab).toBe(qaConsoleUi.buildSettingsTab);
      },
    );

    it("enforces global <= 600-line src/core/ & non-main.ts src/ architecture gate", () => {
      expect(lineCount("src/ui/battle-meters.ts")).toBeLessThan(555);
      expect(lineCount("src/core/playground.ts")).toBeLessThan(460);
      expect(lineCount("src/core/playground-poses.ts")).toBeLessThan(220);
      expect(lineCount("src/core/npc-events.ts")).toBeLessThan(450);
      expect(lineCount("src/core/npc-party.ts")).toBeLessThan(210);
      expect(lineCount("src/dev/qa.ts")).toBeLessThan(480);
      expect(lineCount("src/dev/qa-console-ui.ts")).toBeLessThan(220);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(700);

      const allSrcTs = listAllTsFiles("src");
      expect(allSrcTs.length).toBeGreaterThan(150);

      for (const file of allSrcTs) {
        if (file === "src/core/types.ts" || file === "src/main.ts") continue;
        const lines = lineCount(file);
        expect(
          lines,
          `${file} must stay <= 600 lines (got ${lines})`,
        ).toBeLessThanOrEqual(600);
      }
    });
  },
);
