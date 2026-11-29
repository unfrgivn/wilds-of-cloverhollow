import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as party from "../../src/core/party";
import * as partyFacts from "../../src/core/party-facts";
import * as devConsole from "../../src/dev/console";
import * as devConsoleCommands from "../../src/dev/console-commands";
import type { JournalKeepsake } from "../../src/core/journal";
import * as journalFieldNote from "../../src/ui/journal-field-note";
import * as journalFieldNoteData from "../../src/ui/journal-field-note-data";
import { isTreasuresDismissKey } from "../../src/ui/journal-treasures-card";
import type {
  JournalFieldNoteFish,
  JournalFieldNoteSource,
  JournalFieldNoteSticker,
} from "../../src/ui/journal-field-note-data";
import { chunkGroups } from "../../vite.config";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function makeSticker(id: string, owned: boolean): JournalFieldNoteSticker {
  return {
    id,
    name: id,
    owned,
    image: null,
    fieldNote: owned
      ? {
          stickerId: id,
          name: id,
          chaosName: id,
          level: 1,
          calms: 1,
          oldFriend: false,
          lands: ["Cloverhollow Plaza"],
          feelings: [{ id: "curious", label: "Curious" }],
          favouriteTreats: ["Warm Berry"],
        }
      : null,
  };
}

function makeKeepsake(id: JournalKeepsake["id"], owned: boolean): JournalKeepsake {
  return {
    id,
    name: id,
    owned,
    source: "Cloverhollow",
    displaySpot: "Clubhouse",
    memory: "A cozy memory.",
  };
}

function makeFish(id: string, owned: boolean): JournalFieldNoteFish {
  return {
    id,
    name: id,
    image: null,
    owned,
    rare: false,
    coins: 5,
    snacks: 0,
    blurb: "A bright bay swimmer.",
  };
}

describe(
  "Milestone 384: Spotlight & Field Note Home/End + party-facts & console-commands Splits (E19CX)",
  () => {
    it("jumps cleanly to first/last owned item across stickers, keepsakes, & fish", () => {
      expect(journalFieldNote.jumpInspectedItem).toBe(journalFieldNoteData.jumpInspectedItem);

      const view: JournalFieldNoteSource = {
        stickers: [
          makeSticker("frog", true),
          makeSticker("unowned", false),
          makeSticker("raccoon", true),
          makeSticker("owl", true),
        ],
        keepsakes: [
          makeKeepsake("star-crystal", true),
          makeKeepsake("sea-compass", false),
          makeKeepsake("alpine-clover", true),
          makeKeepsake("aurora-rubbing", true),
        ],
        fish: [
          makeFish("minnow", true),
          makeFish("bubble-carp", true),
        ],
      };

      // Stickers: 3 owned -> first=frog (0), last=owl (2).
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "sticker", id: "frog" }, "last"),
      ).toEqual({ next: { kind: "sticker", id: "owl" }, index: 2, total: 3 });
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "sticker", id: "owl" }, "first"),
      ).toEqual({ next: { kind: "sticker", id: "frog" }, index: 0, total: 3 });
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "sticker", id: "raccoon" }, "first"),
      ).toEqual({ next: { kind: "sticker", id: "frog" }, index: 0, total: 3 });
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "sticker", id: "raccoon" }, "last"),
      ).toEqual({ next: { kind: "sticker", id: "owl" }, index: 2, total: 3 });

      // Already at the edge or unknown/unowned returns null.
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "sticker", id: "frog" }, "first"),
      ).toBeNull();
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "sticker", id: "owl" }, "last"),
      ).toBeNull();
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "sticker", id: "unowned" }, "last"),
      ).toBeNull();

      // Keepsakes: 3 owned -> first=star-crystal (0), last=aurora-rubbing (2).
      expect(
        journalFieldNoteData.jumpInspectedItem(
          view,
          { kind: "keepsake", id: "star-crystal" },
          "last",
        ),
      ).toEqual({ next: { kind: "keepsake", id: "aurora-rubbing" }, index: 2, total: 3 });
      expect(
        journalFieldNoteData.jumpInspectedItem(
          view,
          { kind: "keepsake", id: "aurora-rubbing" },
          "first",
        ),
      ).toEqual({ next: { kind: "keepsake", id: "star-crystal" }, index: 0, total: 3 });

      // Fish: 2 owned -> first=minnow (0), last=bubble-carp (1).
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "fish", id: "minnow" }, "last"),
      ).toEqual({ next: { kind: "fish", id: "bubble-carp" }, index: 1, total: 2 });
      expect(
        journalFieldNoteData.jumpInspectedItem(view, { kind: "fish", id: "bubble-carp" }, "first"),
      ).toEqual({ next: { kind: "fish", id: "minnow" }, index: 0, total: 2 });

      // Fewer than 2 owned items always returns null.
      const singleView: JournalFieldNoteSource = { stickers: [makeSticker("frog", true)] };
      expect(
        journalFieldNoteData.jumpInspectedItem(singleView, { kind: "sticker", id: "frog" }, "last"),
      ).toBeNull();

      // Wiring checks for unmodified Home/End in journal-hearts.ts & journal-field-note.ts.
      const heartsSrc = readFileSync("src/ui/journal-hearts.ts", "utf8");
      expect(heartsSrc).toContain('const jumpSpotlight = (edge: "first" | "last"): boolean =>');
      expect(heartsSrc).toContain('if (noMod && (key === "Home" || key === "End"))');
      expect(heartsSrc).toContain('jumpSpotlight(key === "Home" ? "first" : "last")');

      const fieldNoteSrc = readFileSync("src/ui/journal-field-note.ts", "utf8");
      expect(fieldNoteSrc).toContain("jumpInspectedItem");
      expect(fieldNoteSrc).toContain(
        'else if (!fieldBackdrop.hidden && unmod && (key === "Home" || key === "End"))',
      );
      expect(fieldNoteSrc).toContain('jumpFieldNote(key === "Home" ? "first" : "last")');

      // Ensure isTreasuresDismissKey reads prototype getters (as real KeyboardEvents expose).
      class ProtoKeyEvent {
        get key(): string { return "b"; }
        get ctrlKey(): boolean { return false; }
        get metaKey(): boolean { return false; }
        get altKey(): boolean { return false; }
      }
      expect(isTreasuresDismissKey(new ProtoKeyEvent())).toBe(true);
    });

    it("enforces === re-exports, zero cycles, core-engine routing, & <= 475-line src/core/ gate",
      () => {
        // 1. Reference-identical re-exports: party-facts.ts -> party.ts -> core/index.ts.
        expect(party.battleParty).toBe(partyFacts.battleParty);
        expect(party.partyCommand).toBe(partyFacts.partyCommand);
        expect(party.isSpeciesCalmed).toBe(partyFacts.isSpeciesCalmed);
        expect(party.BOSS_SET_PIECES).toBe(partyFacts.BOSS_SET_PIECES);
        expect(party.calmedFact).toBe(partyFacts.calmedFact);
        expect(party.bossesCalmedCount).toBe(partyFacts.bossesCalmedCount);
        expect(party.npcVisible).toBe(partyFacts.npcVisible);
        expect(party.partyLeader).toBe(partyFacts.partyLeader);

        expect(core.battleParty).toBe(partyFacts.battleParty);
        expect(core.BOSS_SET_PIECES).toBe(partyFacts.BOSS_SET_PIECES);
        expect(core.bossesCalmedCount).toBe(partyFacts.bossesCalmedCount);
        expect(core.npcVisible).toBe(partyFacts.npcVisible);
        expect(core.partyLeader).toBe(partyFacts.partyLeader);

        // 2. Reference-identical re-exports: console-commands.ts -> console.ts.
        expect(devConsole.TOOL_VARIABLES).toBe(devConsoleCommands.TOOL_VARIABLES);
        expect(devConsole.KEEPSAKE_VARIABLES).toBe(devConsoleCommands.KEEPSAKE_VARIABLES);
        expect(devConsole.toolCommand).toBe(devConsoleCommands.toolCommand);
        expect(devConsole.keepsakesCommand).toBe(devConsoleCommands.keepsakesCommand);
        expect(devConsole.gardenCommand).toBe(devConsoleCommands.gardenCommand);
        expect(devConsole.treatCommand).toBe(devConsoleCommands.treatCommand);
        expect(devConsole.fishCommand).toBe(devConsoleCommands.fishCommand);
        expect(devConsole.gemsCommand).toBe(devConsoleCommands.gemsCommand);
        expect(devConsole.saveCommand).toBe(devConsoleCommands.saveCommand);

        // 3. Zero circular imports & core-engine Vite chunk routing.
        const partyFactsSrc = readFileSync("src/core/party-facts.ts", "utf8");
        expect(partyFactsSrc).not.toMatch(/from\s+["']\.\/party["']/);
        expect(routeModule("/repo/src/core/party-facts.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/party.ts")).toBe("core-engine");

        const consoleCommandsSrc = readFileSync("src/dev/console-commands.ts", "utf8");
        expect(consoleCommandsSrc).not.toMatch(/from\s+["']\.\/console["']/);

        // 4. Strict individual file budgets.
        expect(lineCount("src/ui/journal-hearts.ts")).toBeLessThan(260);
        expect(lineCount("src/ui/journal-field-note.ts")).toBeLessThan(450);
        expect(lineCount("src/core/party.ts")).toBeLessThan(375);
        expect(lineCount("src/core/party-facts.ts")).toBeLessThan(130);
        expect(lineCount("src/dev/console.ts")).toBeLessThan(350);
        expect(lineCount("src/dev/console-commands.ts")).toBeLessThan(180);

        // 5. Permanent <= 475-line src/core/ gate (excluding types.ts).
        for (const file of listTsFiles("src/core").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }

        // 6. Existing permanent ceilings: src/ui <= 480, src/render <= 475, all <= 500.
        for (const file of listTsFiles("src/ui")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 480 lines (got ${lines})`).toBeLessThanOrEqual(480);
        }
        for (const file of listTsFiles("src/render")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 475 lines (got ${lines})`).toBeLessThanOrEqual(475);
        }
        for (const file of listTsFiles("src").filter((f) => f !== "src/core/types.ts")) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 500 lines (got ${lines})`).toBeLessThanOrEqual(500);
        }

        // 7. Zero any / non-const as casts & <= 100-col lint across all touched/new modules.
        const touched = [
          "src/ui/journal-hearts.ts",
          "src/ui/journal-field-note.ts",
          "src/ui/journal-field-note-data.ts",
          "src/core/party.ts",
          "src/core/party-facts.ts",
          "src/dev/console.ts",
          "src/dev/console-commands.ts",
        ];
        for (const file of touched) {
          const src = readFileSync(file, "utf8");
          const codeOnly = src
            .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of src.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
