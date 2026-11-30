import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, setInkVariables } from "../../src/core";
import { evaluateKeepsakeBlessingsFromIds } from "../../src/core/blessings";
import {
  computeOverworldHealBurst,
  HEAL_BURST_TINTS,
} from "../../src/render/overworld-heal-vfx";
import {
  emitToolBurst,
  isToolBurstKind,
  TOOL_BURST_TICKS,
  TOOL_BURST_TINTS,
} from "../../src/render/overworld-tool-vfx";
import { hasNewlyFoundKeepsake } from "../../src/shell/overworld-feedback";
import { overworldCelebrationBurstForTick } from "../../src/shell/tick-effects";
import {
  BLESSING_TOAST_DURATION_MS,
  createBlessingToast,
  formatBlessingToastProgress,
  newlyAwakenedBlessings,
} from "../../src/ui/blessing-toast";
import { stripComments } from "../../tools/purity";
import { chunkGroups } from "../../vite.config";

const { world: CONTENT_WORLD, fixtures: CONTENT_FIXTURES } = loadContent();
const rawPlaza = CONTENT_FIXTURES["plaza-party"];
if (rawPlaza === undefined) throw new Error("Missing plaza-party fixture");
const PLAZA_FIXTURE = rawPlaza;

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
  const sorted = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  for (const group of sorted) {
    if (group.test.test(modulePath)) return group.name;
  }
  return null;
}

function extractKeyframeBlock(css: string, name: string): string | null {
  const match = new RegExp(`@keyframes\\s+${name}\\s*\\{`).exec(css);
  if (match === null) return null;
  let depth = 0;
  for (let i = match.index; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(match.index, i + 1);
    }
  }
  return null;
}

type MiniEvent = { stopPropagation: () => void };

type MiniNode = {
  tag: string;
  className: string;
  hidden: boolean;
  textContent: string | null;
  innerHTML: string;
  attributes: Record<string, string>;
  classes: Set<string>;
  style: {
    props: Record<string, string>;
    setProperty: (name: string, value: string) => void;
    removeProperty: (name: string) => void;
  };
  children: (MiniNode | string)[];
  listeners: Record<string, ((event: MiniEvent) => void)[]>;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  removeAttribute: (name: string) => void;
  append: (...nodes: (MiniNode | string)[]) => void;
  replaceChildren: (...nodes: (MiniNode | string)[]) => void;
  addEventListener: (event: string, fn: (e: MiniEvent) => void) => void;
  click: () => boolean;
  classList: {
    toggle: (cls: string, force?: boolean) => boolean;
    remove: (cls: string) => void;
    contains: (cls: string) => boolean;
  };
};

function makeMiniNode(tag: string): MiniNode {
  const classes = new Set<string>();
  const attributes: Record<string, string> = {};
  const props: Record<string, string> = {};
  const listeners: Record<string, ((event: MiniEvent) => void)[]> = {};
  const node: MiniNode = {
    tag,
    className: "",
    hidden: false,
    textContent: null,
    innerHTML: "",
    attributes,
    classes,
    style: {
      props,
      setProperty: (name, value) => {
        props[name] = value;
      },
      removeProperty: (name) => {
        delete props[name];
      },
    },
    children: [],
    listeners,
    setAttribute: (name, value) => {
      attributes[name] = value;
      if (name === "class") node.className = value;
    },
    getAttribute: (name) => attributes[name] ?? null,
    removeAttribute: (name) => {
      delete attributes[name];
    },
    append: (...nodes) => {
      node.children.push(...nodes);
    },
    replaceChildren: (...nodes) => {
      node.children = [...nodes];
    },
    addEventListener: (event, fn) => {
      const list = listeners[event] ?? [];
      list.push(fn);
      listeners[event] = list;
    },
    click: () => {
      let stopped = false;
      for (const fn of listeners.click ?? []) {
        fn({ stopPropagation: () => { stopped = true; } });
      }
      return stopped;
    },
    classList: {
      toggle: (cls, force) => {
        const next = force ?? !classes.has(cls);
        if (next) classes.add(cls);
        else classes.delete(cls);
        return next;
      },
      remove: (cls) => {
        classes.delete(cls);
      },
      contains: (cls) => classes.has(cls),
    },
  };
  return node;
}

describe(
  "Milestone 466: Keepsake Dream Blessing Awakened Toast & Overworld keepsake-found Burst VFX",
  () => {
    it("formats Blessing progress pills and diffs newly awakened Dream Blessings cleanly", () => {
      expect(BLESSING_TOAST_DURATION_MS).toBe(3800);
      expect(formatBlessingToastProgress({ active: 5, total: 13 })).toBe("5/13");
      expect(formatBlessingToastProgress({ active: 13, total: 13 })).toBe("★ 13/13!");
      expect(formatBlessingToastProgress({ active: 0, total: 0 })).toBe("0/0");

      const empty = evaluateKeepsakeBlessingsFromIds([]);
      const one = evaluateKeepsakeBlessingsFromIds(["star-crystal"]);
      const three = evaluateKeepsakeBlessingsFromIds([
        "star-crystal",
        "shell-shard",
        "festival-ribbon",
      ]);

      // Baseline seeding (previous === null) NEVER emits false toasts.
      expect(newlyAwakenedBlessings(null, empty)).toEqual([]);
      expect(newlyAwakenedBlessings(null, one)).toEqual([]);
      expect(newlyAwakenedBlessings(null, three)).toEqual([]);

      // Unchanged summary emits [].
      expect(newlyAwakenedBlessings(one, one)).toEqual([]);

      // Exact newly unlocked entries in canonical order.
      expect(newlyAwakenedBlessings(empty, one).map((e) => e.id)).toEqual(["star-crystal"]);
      expect(newlyAwakenedBlessings(one, three).map((e) => e.id)).toEqual([
        "shell-shard",
        "festival-ribbon",
      ]);
    });

    it("mounts createBlessingToast with ARIA 1.2, queues unlocks, and dismisses on click", () => {
      const created: MiniNode[] = [];
      const timers = new Map<number, () => void>();
      let nextTimerId = 1;
      const prevDoc = globalThis.document;
      const prevWin = globalThis.window;

      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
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
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: {
          setTimeout: (fn: () => void) => {
            const id = nextTimerId;
            nextTimerId += 1;
            timers.set(id, fn);
            return id;
          },
          clearTimeout: (id: number) => {
            timers.delete(id);
          },
        },
      });

      try {
        const root = document.createElement("div");
        const toast = createBlessingToast(root);
        const toastEl = created.find((n) => n.className.includes("blessing-toast"));
        const eyebrow = created.find((n) => n.className === "blessing-toast-eyebrow");
        const count = created.find((n) => n.className === "blessing-toast-count");
        const title = created.find((n) => n.className === "blessing-toast-title");
        const effect = created.find((n) => n.className === "blessing-toast-effect");

        expect(toastEl?.getAttribute("role")).toBe("status");
        expect(toastEl?.getAttribute("aria-live")).toBe("polite");
        expect(toastEl?.getAttribute("aria-atomic")).toBe("true");
        expect(toastEl?.hidden).toBe(true);
        expect(eyebrow?.textContent).toBe("DREAM BLESSING");
        expect(toast.visible()).toBe(false);
        expect(toast.currentId()).toBeNull();

        const summary = evaluateKeepsakeBlessingsFromIds(["star-crystal", "shell-shard"]);
        const active = summary.blessings.filter((e) => e.active);
        toast.enqueue(active, { active: 2, total: 13 });

        expect(toast.visible()).toBe(true);
        expect(toast.currentId()).toBe("star-crystal");
        expect(toastEl?.hidden).toBe(false);
        expect(toastEl?.getAttribute("data-blessing-id")).toBe("star-crystal");
        expect(count?.textContent).toBe("2/13");
        expect(count?.classList.contains("is-complete")).toBe(false);
        expect(title?.textContent).toBe("Chime Resonance");
        expect(effect?.textContent).toBe("Echo notes ring brighter");

        // Click dismisses immediately with stopPropagation and advances to Coastal Harmony.
        expect(toastEl?.click()).toBe(true);
        expect(toast.visible()).toBe(true);
        expect(toast.currentId()).toBe("shell-shard");
        expect(title?.textContent).toBe("Coastal Harmony");
        expect(effect?.textContent).toBe("+4% Great/Dodge & +4 Flute Calm");

        // Second click hides the toast cleanly.
        expect(toastEl?.click()).toBe(true);
        expect(toast.visible()).toBe(false);
        expect(toast.currentId()).toBeNull();
        expect(toastEl?.hidden).toBe(true);

        // Complete 13/13 renders golden ★ 13/13! with .is-complete.
        const first = active[0];
        if (first === undefined) throw new Error("Missing active blessing");
        toast.enqueue([first], { active: 13, total: 13 });
        expect(count?.textContent).toBe("★ 13/13!");
        expect(count?.classList.contains("is-complete")).toBe(true);
        toast.clear();
        expect(toast.visible()).toBe(false);
      } finally {
        if (prevDoc === undefined) Reflect.deleteProperty(globalThis, "document");
        else Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
        if (prevWin === undefined) Reflect.deleteProperty(globalThis, "window");
        else Object.defineProperty(globalThis, "window", { configurable: true, value: prevWin });
      }
    });

    it(
      "emits 9-sprite keepsake-found golden-lavender burst with strict Reduced Motion parity",
      () => {
      const origin = { x: 640, y: 455 };
      expect(isToolBurstKind("keepsake-found")).toBe(true);
      expect(TOOL_BURST_TINTS["keepsake-found"]).toEqual([
        0xffe478, 0xd4b6fa, 0xffa8c8, 0x9be8be, 0xfff5c4,
      ]);
      expect(HEAL_BURST_TINTS["keepsake-found"]).toEqual(TOOL_BURST_TINTS["keepsake-found"]);

      const direct: ReturnType<typeof computeOverworldHealBurst> = [];
      emitToolBurst(direct, origin, 6, "keepsake-found", false);
      const viaMain = computeOverworldHealBurst([origin], 6, "keepsake-found", false);
      expect(viaMain).toEqual(direct);
      expect(direct).toHaveLength(9);
      expect(direct.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
      expect(direct.filter((p) => p.sprite === "energyRing")).toHaveLength(2);
      expect(direct.filter((p) => p.sprite === "sparkle")).toHaveLength(5);
      expect(direct.filter((p) => p.sprite === "heart")).toHaveLength(1);
      for (const p of direct) {
        expect(TOOL_BURST_TINTS["keepsake-found"]).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
      }

      // 0 particles outside [0, 32).
      expect(computeOverworldHealBurst([origin], -1, "keepsake-found", false)).toEqual([]);
      expect(
        computeOverworldHealBurst([origin], TOOL_BURST_TICKS, "keepsake-found", false),
      ).toEqual([]);
      expect(computeOverworldHealBurst([origin], Number.NaN, "keepsake-found", false)).toEqual([]);

      // Strict Reduced Motion parity: rotation === 0 and tick-invariant positions.
      const rmEarly = computeOverworldHealBurst([origin], 2, "keepsake-found", true);
      const rmMid = computeOverworldHealBurst([origin], 12, "keepsake-found", true);
      expect(rmEarly).toHaveLength(9);
      expect(rmMid).toHaveLength(9);
      for (let i = 0; i < rmEarly.length; i += 1) {
        const a = rmEarly[i];
        const b = rmMid[i];
        expect(a?.rotation).toBe(0);
        expect(b?.rotation).toBe(0);
        expect(a?.x).toBe(b?.x);
        expect(a?.y).toBe(b?.y);
      }
    });

    it(
      "detects keepsake-found on Dream Blessing unlock AND all 3 Boss-Room Treasure Chests",
      () => {
      const base = createState(CONTENT_WORLD, PLAZA_FIXTURE);
      const clean = {
        ...base,
        area: "cavern",
        battle: null,
        puzzles: {},
        stickers: [],
        ink: setInkVariables(base.ink, {
          cavern_chime_rung: false,
          island_shells_solved: false,
          prism_tuning_fork: false,
          mill_bell_keepsake: false,
          sea_glass_pearl: false,
          gem_cavern: false,
        }),
      };

      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, clean)).toBeNull();

      // Dream Blessing ink variable flip -> keepsake-found.
      const gotCrystal = {
        ...clean,
        ink: setInkVariables(clean.ink, { cavern_chime_rung: true }),
      };
      expect(hasNewlyFoundKeepsake(CONTENT_WORLD, clean, gotCrystal)).toBe(true);
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, gotCrystal)).toBe(
        "keepsake-found",
      );
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, gotCrystal, gotCrystal)).toBeNull();

      // Boss-Room Treasure Chest variables -> keepsake-found.
      for (const chestVar of ["prism_tuning_fork", "mill_bell_keepsake", "sea_glass_pearl"]) {
        const opened = { ...clean, ink: setInkVariables(clean.ink, { [chestVar]: true }) };
        expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, opened)).toBe(
          "keepsake-found",
        );
      }

      // Priority: gem-found beats keepsake-found; keepsake-found beats puzzle-solve.
      const gemAndKeepsake = {
        ...clean,
        ink: setInkVariables(clean.ink, { gem_cavern: true, cavern_chime_rung: true }),
      };
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, gemAndKeepsake)).toBe(
        "gem-found",
      );
      const keepsakeAndPuzzle = {
        ...clean,
        puzzles: { "cavern-prism": true },
        ink: setInkVariables(clean.ink, { cavern_chime_rung: true }),
      };
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, keepsakeAndPuzzle)).toBe(
        "keepsake-found",
      );

      // Area swap suppresses burst.
      const swappedArea = { ...gotCrystal, area: "pass" };
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, swappedArea)).toBeNull();
    });

    it("enforces zero cycles, zero <text> SVGs, CSS a11y, strict TS & <=395-line src/ gate", () => {
      const toastSrc = readFileSync("src/ui/blessing-toast.ts", "utf8");
      expect(toastSrc).not.toMatch(/<text\b/i);
      expect(toastSrc).not.toMatch(/from\s+["']\.\/journal-/);
      expect(toastSrc).toContain('toast.setAttribute("role", "status")');
      expect(toastSrc).toContain('toast.setAttribute("aria-live", "polite")');
      expect(toastSrc).toContain('toast.setAttribute("aria-atomic", "true")');

      const toolSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      expect(toolSrc).not.toMatch(/\b(pixi\.js|document|window|HTMLElement)\b/);

      // Chunk routing.
      expect(routeModule("/repo/src/ui/blessing-toast.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/render/overworld-tool-vfx.ts")).toBe("render-engine");

      // CSS a11y, defensive hiding, non-shrinking keyframes & dual Reduced Motion.
      const css = readFileSync("src/ui/blessing-toast.css", "utf8");
      for (const selector of [
        ':root[data-photo="on"] .blessing-toast',
        ':root[data-travel-vignette="open"] .blessing-toast',
        ':root[data-credits="open"] .blessing-toast',
        ':root[data-defeat="open"] .blessing-toast',
        ':root[data-title="open"] .blessing-toast',
        ':root[data-journal="open"] .blessing-toast',
        ':root[data-vista="open"] .blessing-toast',
        ":root:has(.ribbon-toast:not([hidden])) .blessing-toast",
        ".blessing-toast.is-interactive:focus-visible",
        "outline: 3px solid #6b9e56;",
        "@media (hover: hover) and (pointer: fine)",
        "@media (prefers-reduced-motion: reduce)",
        ':root[data-reduced-motion="on"] .blessing-toast',
        "-webkit-touch-callout: none;",
      ]) {
        expect(css, `Missing ${selector}`).toContain(selector);
      }
      for (const kfName of ["blessing-toast-in", "blessing-toast-touch-in"]) {
        const block = extractKeyframeBlock(css, kfName);
        expect(block, `Missing @keyframes ${kfName}`).not.toBeNull();
        expect(block ?? "").not.toMatch(/\bscale\s*\(/i);
        expect(block ?? "").toMatch(/\btranslate(?:Y|\()\s*/i);
        expect(block ?? "").toMatch(/\bopacity\s*:/i);
      }

      // Line budgets.
      expect(lineCount("src/ui/blessing-toast.ts")).toBeLessThan(130);
      expect(lineCount("src/ui/blessing-toast.css")).toBeLessThan(125);
      expect(lineCount("src/shell/overworld-feedback.ts")).toBeLessThan(290);
      expect(lineCount("src/render/overworld-tool-vfx.ts")).toBeLessThan(105);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);

      const touchedTs = [
        "src/ui/blessing-toast.ts",
        "src/shell/overworld-feedback.ts",
        "src/render/overworld-tool-vfx.ts",
        "src/shell/tick-effects.ts",
      ];
      for (const file of touchedTs) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw)
          .replace(/["'`][^"'`\n]*["'`]/g, '""')
          .replace(/\b(?:import|export)\b[^;]*/g, "");
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      // Global <= 395-line src/ gate for all non-types.ts files.
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        expect(lineCount(file), `${file} exceeds 395 lines`).toBeLessThanOrEqual(395);
      }
    });
  },
);
