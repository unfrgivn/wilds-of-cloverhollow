import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as core from "../../src/core";
import * as battle from "../../src/core/battle";
import * as battlePhaseStep from "../../src/core/battle-phase-step";
import { getCozyWeatherMode, setCozyWeatherMode } from "../../src/platform/weather-prefs";
import * as atmospherePalettes from "../../src/render/atmosphere-palettes";
import * as atmosphereShared from "../../src/render/atmosphere-shared";
import { createPhotoTouchBar } from "../../src/ui/postcard";
import { stripComments } from "../../tools/purity";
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

type MiniNode = {
  tagName: string;
  className: string;
  type: string;
  title: string;
  hidden: boolean;
  textContent: string;
  dataset: Record<string, string>;
  attributes: Record<string, string>;
  children: MiniNode[];
  classes: Set<string>;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  append: (...nodes: MiniNode[]) => void;
  addEventListener: (_type: string, _listener: () => void) => void;
  classList: { toggle: (name: string, force?: boolean) => boolean };
};

function makeMiniNode(tagName: string): MiniNode {
  const attributes: Record<string, string> = {};
  const classes = new Set<string>();
  const children: MiniNode[] = [];
  const node: MiniNode = {
    tagName,
    className: "",
    type: "",
    title: "",
    hidden: false,
    textContent: "",
    dataset: {},
    attributes,
    children,
    classes,
    setAttribute: (name, value) => {
      attributes[name] = value;
    },
    getAttribute: (name) => attributes[name] ?? null,
    append: (...nodes) => {
      children.push(...nodes);
    },
    addEventListener: () => undefined,
    classList: {
      toggle: (name, force) => {
        const next = force ?? !classes.has(name);
        if (next) classes.add(name);
        else classes.delete(name);
        return next;
      },
    },
  };
  return node;
}

describe(
  "Milestone 460: Photo Touch Bar 3-of-3 Live VoiceOver Weather Sync + Pure Zero-Cycle " +
    "battle-phase-step.ts & atmosphere-palettes.ts Headroom Splits (E19ER)",
  () => {
    it(
      "syncs .photo-touch-weather data-weather & VoiceOver aria-label on mount and across live " +
        "setCozyWeatherMode updates",
      () => {
        const created: MiniNode[] = [];
        const prevDoc = globalThis.document;
        const prevWeather = getCozyWeatherMode();
        const docElement = makeMiniNode("html");
        Object.defineProperty(globalThis, "document", {
          configurable: true,
          value: {
            documentElement: docElement,
            createElement: (tag: string) => {
              const node = makeMiniNode(tag);
              created.push(node);
              return node;
            },
            createElementNS: (_ns: string, tag: string) => {
              const node = makeMiniNode(tag);
              created.push(node);
              return node;
            },
          },
        });
        try {
          setCozyWeatherMode("clear");
          const root = document.createElement("div");
          createPhotoTouchBar(root, {
            onSnap: () => undefined,
            onClose: () => undefined,
          });

          const frameBtn = created.find((n) => n.className.includes("photo-touch-frame"));
          const stampBtn = created.find((n) => n.className.includes("photo-touch-stamp"));
          const weatherBtn = created.find((n) => n.className.includes("photo-touch-weather"));
          expect(frameBtn).toBeDefined();
          expect(stampBtn).toBeDefined();
          expect(weatherBtn).toBeDefined();

          // All 3 of 3 creative dials expose live active-selection VoiceOver labels on mount.
          expect(frameBtn?.getAttribute("aria-label")).toMatch(
            /^Postcard frame: .+ — tap to switch$/,
          );
          expect(stampBtn?.getAttribute("aria-label")).toMatch(
            /^Postcard stamp: .+ — tap to switch$/,
          );
          expect(weatherBtn?.dataset.weather).toBe("clear");
          expect(weatherBtn?.getAttribute("aria-label")).toBe(
            "Cozy weather: Clear Skies — tap to switch",
          );

          // Live updates across sunshower, breeze-petals (Blossom Breeze), and auto.
          setCozyWeatherMode("sunshower");
          expect(weatherBtn?.dataset.weather).toBe("sunshower");
          expect(weatherBtn?.getAttribute("aria-label")).toBe(
            "Cozy weather: Rainbow Sunshower — tap to switch",
          );

          setCozyWeatherMode("breeze-petals");
          expect(weatherBtn?.dataset.weather).toBe("breeze-petals");
          expect(weatherBtn?.getAttribute("aria-label")).toBe(
            "Cozy weather: Blossom Breeze — tap to switch",
          );

          setCozyWeatherMode("auto");
          expect(weatherBtn?.dataset.weather).toBe("auto");
          expect(weatherBtn?.getAttribute("aria-label")).toBe(
            "Cozy weather: Auto Cycle — tap to switch",
          );

          setCozyWeatherMode("clear");
          expect(weatherBtn?.dataset.weather).toBe("clear");
          expect(weatherBtn?.getAttribute("aria-label")).toBe(
            "Cozy weather: Clear Skies — tap to switch",
          );
        } finally {
          setCozyWeatherMode(prevWeather);
          if (prevDoc === undefined) {
            Reflect.deleteProperty(globalThis, "document");
          } else {
            Object.defineProperty(globalThis, "document", {
              configurable: true,
              value: prevDoc,
            });
          }
        }
      },
    );

    it(
      "preserves === re-exports, zero cycles, purity, chunk routing, & strict line/hygiene budgets",
      () => {
        // 1. Pure zero-cycle battle-phase-step.ts -> battle.ts & core/index.ts.
        expect(battle.ADVANCE_PHASES).toBe(battlePhaseStep.ADVANCE_PHASES);
        expect(battle.stepAdvancePhase).toBe(battlePhaseStep.stepAdvancePhase);
        expect(battle.stepCheckPhase).toBe(battlePhaseStep.stepCheckPhase);
        expect(core.ADVANCE_PHASES).toBe(battlePhaseStep.ADVANCE_PHASES);
        expect(core.stepAdvancePhase).toBe(battlePhaseStep.stepAdvancePhase);
        expect(core.stepCheckPhase).toBe(battlePhaseStep.stepCheckPhase);

        const battlePhaseSrc = readFileSync("src/core/battle-phase-step.ts", "utf8");
        expect(battlePhaseSrc).not.toMatch(/from\s+["']\.\/battle["']/);
        expect(battlePhaseSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(routeModule("/repo/src/core/battle.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/battle-phase-step.ts")).toBe("core-engine");

        // 2. Pixi-free zero-cycle atmosphere-palettes.ts -> atmosphere-shared.ts.
        for (const [key, value] of Object.entries(atmospherePalettes)) {
          expect(
            Reflect.get(atmosphereShared, key),
            `atmosphere-shared.ts must re-export ${key} reference-identically`,
          ).toBe(value);
        }
        expect(Object.keys(atmospherePalettes).length).toBeGreaterThanOrEqual(30);

        const palettesSrc = readFileSync("src/render/atmosphere-palettes.ts", "utf8");
        expect(palettesSrc).not.toMatch(/from\s+["']\.\/atmosphere-shared["']/);
        expect(palettesSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(palettesSrc).not.toMatch(/\b(?:document|window|HTMLElement|SVGElement)\b/);
        expect(routeModule("/repo/src/render/atmosphere-shared.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/atmosphere-palettes.ts")).toBe("render-engine");

        // 3. Strict individual file budgets.
        expect(lineCount("src/core/battle.ts")).toBeLessThan(280);
        expect(lineCount("src/core/battle-phase-step.ts")).toBeLessThan(190);
        expect(lineCount("src/render/atmosphere-shared.ts")).toBeLessThan(270);
        expect(lineCount("src/render/atmosphere-palettes.ts")).toBeLessThan(170);
        expect(lineCount("src/ui/postcard.ts")).toBeLessThanOrEqual(395);

        // 4. Global <= 400-line src/ architecture gate across ALL non-types.ts modules.
        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 400 lines (${lines})`).toBeLessThanOrEqual(400);
        }

        // 5. Zero any / non-const as casts & <= 100-col lint on every touched/new module.
        const touched = [
          "src/ui/postcard.ts",
          "src/core/battle.ts",
          "src/core/battle-phase-step.ts",
          "src/render/atmosphere-shared.ts",
          "src/render/atmosphere-palettes.ts",
        ];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw)
            .replace(/^import\b[\s\S]*?from\s+["'][^"']+["'];?/gm, "")
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
          expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
            /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
          );
          for (const [idx, line] of raw.split("\n").entries()) {
            expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
          }
        }
      },
    );
  },
);
