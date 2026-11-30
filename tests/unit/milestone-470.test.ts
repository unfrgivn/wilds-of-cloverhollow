import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, setInkVariables } from "../../src/core";
import { startCutscene } from "../../src/core/cutscene";
import {
  HEART_TO_HEARTS,
  heartToHeartSummary,
  type HeartToHeartId,
} from "../../src/core/heart-to-hearts";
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
import {
  createRibbonCelebrationSync,
  hasNewlySharedHeart,
} from "../../src/shell/overworld-feedback";
import { overworldCelebrationBurstForTick } from "../../src/shell/tick-effects";
import {
  createHeartToast,
  formatHeartToastProgress,
  HEART_TOAST_DURATION_MS,
  heartToastCastIds,
  newlyCompletedHearts,
} from "../../src/ui/heart-toast";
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

function collectNodes(root: MiniNode): MiniNode[] {
  const out: MiniNode[] = [root];
  for (const child of root.children) {
    if (typeof child !== "string") out.push(...collectNodes(child));
  }
  return out;
}

function withMiniDom(fn: (created: MiniNode[]) => void): void {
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
      setTimeout: (cb: () => void) => {
        const id = nextTimerId;
        nextTimerId += 1;
        timers.set(id, cb);
        return id;
      },
      clearTimeout: (id: number) => {
        timers.delete(id);
      },
    },
  });

  try {
    fn(created);
  } finally {
    if (prevDoc === undefined) Reflect.deleteProperty(globalThis, "document");
    else Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
    if (prevWin === undefined) Reflect.deleteProperty(globalThis, "window");
    else Object.defineProperty(globalThis, "window", { configurable: true, value: prevWin });
  }
}

describe(
  "Milestone 468: Heart-to-Heart Shared Toast & Overworld heart-shared Burst VFX",
  () => {
    it(
      "maps all 6 Heart-to-Heart casts with §1.2 Milo secrecy, formats tally & diffs safely",
      () => {
      expect(HEART_TOAST_DURATION_MS).toBe(3800);
      expect(formatHeartToastProgress({ completed: 1, total: 6 })).toBe("1/6");
      expect(formatHeartToastProgress({ completed: 6, total: 6 })).toBe("★ 6/6!");
      expect(formatHeartToastProgress({ completed: 0, total: 0 })).toBe("0/0");

      const expectedCasts: Readonly<Record<HeartToHeartId, readonly string[]>> = {
        "fae-maddie": ["fae", "maddie"],
        "fae-sue": ["fae", "sue"],
        "fae-jordan": ["fae", "jordan"],
        "sue-jordan": ["fae", "sue", "jordan", "maddie"],
        "clubhouse-trio": ["fae", "sue", "jordan", "maddie"],
        // Strict spec §1.2 secrecy: sanctuary-encore NEVER leaks "milo"!
        "sanctuary-encore": ["fae", "maddie", "sue", "jordan"],
      };
      for (const spec of HEART_TO_HEARTS) {
        const cast = heartToastCastIds(spec.id);
        expect(cast).toEqual(expectedCasts[spec.id]);
        expect(cast).not.toContain("milo");
      }

      const base = createState(CONTENT_WORLD, PLAZA_FIXTURE);
      const none = heartToHeartSummary(CONTENT_WORLD, {
        ...base,
        ink: setInkVariables(base.ink, {
          h2h_fae_maddie_done: false,
          h2h_fae_sue_done: false,
          h2h_sanctuary_encore_done: false,
        }),
      });
      const one = heartToHeartSummary(CONTENT_WORLD, {
        ...base,
        ink: setInkVariables(base.ink, {
          h2h_fae_maddie_done: true,
          h2h_fae_sue_done: false,
          h2h_sanctuary_encore_done: false,
        }),
      });
      const three = heartToHeartSummary(CONTENT_WORLD, {
        ...base,
        ink: setInkVariables(base.ink, {
          h2h_fae_maddie_done: true,
          h2h_fae_sue_done: true,
          h2h_sanctuary_encore_done: true,
        }),
      });

      // Null baseline NEVER fires false toasts on load or QA warp.
      expect(newlyCompletedHearts(null, none)).toEqual([]);
      expect(newlyCompletedHearts(null, one)).toEqual([]);
      expect(newlyCompletedHearts(null, three)).toEqual([]);

      // Unchanged summary emits [].
      expect(newlyCompletedHearts(one, one)).toEqual([]);

      // Exact newly completed entries in canonical order.
      expect(newlyCompletedHearts(none, one).map((e) => e.id)).toEqual(["fae-maddie"]);
      expect(newlyCompletedHearts(one, three).map((e) => e.id)).toEqual([
        "fae-sue",
        "sanctuary-encore",
      ]);
    });

    it("mounts createHeartToast with ARIA 1.2, smiling medallions, queue & click dismiss", () => {
      withMiniDom((created) => {
        const root = document.createElement("div");
        const toast = createHeartToast(root);
        const toastEl = created.find((n) => n.className.includes("heart-toast"));
        const emblem = created.find((n) => n.className === "heart-toast-emblem");
        const eyebrow = created.find((n) => n.className === "heart-toast-eyebrow");
        const count = created.find((n) => n.className === "heart-toast-count");
        const title = created.find((n) => n.className === "heart-toast-title");
        const pin = created.find((n) => n.className === "heart-toast-pin");

        expect(toastEl?.getAttribute("role")).toBe("status");
        expect(toastEl?.getAttribute("aria-live")).toBe("polite");
        expect(toastEl?.getAttribute("aria-atomic")).toBe("true");
        expect(toastEl?.hidden).toBe(true);
        expect(eyebrow?.textContent).toBe("♥ HEART-TO-HEART");
        expect(toast.visible()).toBe(false);
        expect(toast.currentId()).toBeNull();

        const base = createState(CONTENT_WORLD, PLAZA_FIXTURE);
        const summary = heartToHeartSummary(CONTENT_WORLD, {
          ...base,
          ink: setInkVariables(base.ink, {
            h2h_fae_maddie_done: true,
            h2h_sanctuary_encore_done: true,
          }),
        });
        const entries = summary.entries.filter((e) => e.completed);
        toast.enqueue(entries, { completed: 2, total: 6 }, false);

        expect(toast.visible()).toBe(true);
        expect(toast.currentId()).toBe("fae-maddie");
        expect(toastEl?.hidden).toBe(false);
        expect(toastEl?.getAttribute("data-heart-id")).toBe("fae-maddie");
        expect(count?.textContent).toBe("2/6");
        expect(count?.classList.contains("is-complete")).toBe(false);
        expect(title?.textContent).toBe("The Journal Under the Pillow");
        expect(pin?.textContent).toBe("Pawprint Co-Captain Pin");

        const firstMedallions = emblem !== undefined
          ? collectNodes(emblem).filter((n) => n.className.includes("portrait-medallion") &&
              !n.className.includes("portrait-medallion-stack"))
          : [];
        expect(firstMedallions.map((m) => m.getAttribute("data-cast"))).toEqual(["fae", "maddie"]);
        expect(firstMedallions.every((m) => m.getAttribute("data-expression") === "happy")).toBe(
          true,
        );

        // Instant click-to-dismiss advances cleanly to sanctuary-encore (zero milo medallion!).
        expect(toastEl?.click()).toBe(true);
        expect(toast.visible()).toBe(true);
        expect(toast.currentId()).toBe("sanctuary-encore");
        expect(title?.textContent).toBe("Wildest Moments of the Dream");
        expect(pin?.textContent).toBe("Sunlit Clover Encore Pin");
        const encoreMedallions = emblem !== undefined
          ? collectNodes(emblem).filter((n) => n.className.includes("portrait-medallion") &&
              !n.className.includes("portrait-medallion-stack"))
          : [];
        expect(encoreMedallions.map((m) => m.getAttribute("data-cast"))).toEqual([
          "fae", "maddie", "sue", "jordan",
        ]);
        expect(encoreMedallions.map((m) => m.getAttribute("data-cast"))).not.toContain("milo");

        // Second click hides the toast cleanly.
        expect(toastEl?.click()).toBe(true);
        expect(toast.visible()).toBe(false);
        expect(toast.currentId()).toBeNull();
        expect(toastEl?.hidden).toBe(true);

        // Complete 6/6 renders golden ★ 6/6! with .is-complete.
        const first = entries[0];
        if (first === undefined) throw new Error("Missing completed Heart-to-Heart");
        toast.enqueue([first], { completed: 6, total: 6 }, true);
        expect(count?.textContent).toBe("★ 6/6!");
        expect(count?.classList.contains("is-complete")).toBe(true);
        toast.clear();
        expect(toast.visible()).toBe(false);
      });
    });

    it("defers Heart-to-Heart toast cleanly during active cutscenes until cutscene closes", () => {
      withMiniDom((created) => {
        const root = document.createElement("div");
        let chimes = 0;
        const sync = createRibbonCelebrationSync(CONTENT_WORLD, root, () => { chimes += 1; });
        const heartEl = created.find((n) => n.className.includes("heart-toast"));

        const base = createState(CONTENT_WORLD, PLAZA_FIXTURE);
        const start = {
          ...base,
          tick: 10,
          ink: setInkVariables(base.ink, { h2h_fae_maddie_done: false }),
        };
        // Baseline seed: no toast, no chime.
        sync.observe(start, 9, {}, true);
        expect(heartEl?.hidden).toBe(true);
        expect(chimes).toBe(0);

        // Completion during active cutscene defers toast until cutscene closes.
        const startedCutscene = startCutscene(CONTENT_WORLD, start, "hth-maddie");
        const midCutscene = {
          ...startedCutscene,
          tick: 11,
          ink: setInkVariables(start.ink, { h2h_fae_maddie_done: true }),
        };
        sync.observe(midCutscene, 10, {}, true);
        expect(heartEl?.hidden).toBe(true);

        // Cutscene ends -> toast pops immediately!
        const afterCutscene = { ...midCutscene, tick: 12, cutscene: undefined };
        sync.observe(afterCutscene, 11, {}, true);
        expect(heartEl?.hidden).toBe(false);
        expect(heartEl?.getAttribute("data-heart-id")).toBe("fae-maddie");
        expect(chimes).toBe(1);

        sync.reset();
        expect(heartEl?.hidden).toBe(true);
      });
    });

    it(
      "emits 9-sprite heart-shared campfire rose-gold burst with strict Reduced Motion parity",
      () => {
        const origin = { x: 620, y: 620 };
        expect(isToolBurstKind("heart-shared")).toBe(true);
        expect(TOOL_BURST_TINTS["heart-shared"]).toEqual([
          0xff9ec4, 0xffd084, 0xffb8cf, 0xffe97a, 0xffd8e8,
        ]);
        expect(HEAL_BURST_TINTS["heart-shared"]).toEqual(TOOL_BURST_TINTS["heart-shared"]);

        const direct: ReturnType<typeof computeOverworldHealBurst> = [];
        emitToolBurst(direct, origin, 6, "heart-shared", false);
        const viaMain = computeOverworldHealBurst([origin], 6, "heart-shared", false);
        expect(viaMain).toEqual(direct);
        expect(direct).toHaveLength(9);
        expect(direct.filter((p) => p.sprite === "softGlow")).toHaveLength(1);
        expect(direct.filter((p) => p.sprite === "energyRing")).toHaveLength(1);
        expect(direct.filter((p) => p.sprite === "heart")).toHaveLength(4);
        expect(direct.filter((p) => p.sprite === "sparkle")).toHaveLength(3);
        for (const p of direct) {
          expect(TOOL_BURST_TINTS["heart-shared"]).toContain(p.tint);
          expect(p.alpha).toBeGreaterThan(0);
        }

        // 0 particles outside [0, 32).
        expect(computeOverworldHealBurst([origin], -1, "heart-shared", false)).toEqual([]);
        expect(
          computeOverworldHealBurst([origin], TOOL_BURST_TICKS, "heart-shared", false),
        ).toEqual([]);
        expect(computeOverworldHealBurst([origin], Number.NaN, "heart-shared", false)).toEqual([]);

        // Strict Reduced Motion parity: rotation === 0 and tick-invariant coordinates.
        const rmEarly = computeOverworldHealBurst([origin], 2, "heart-shared", true);
        const rmMid = computeOverworldHealBurst([origin], 12, "heart-shared", true);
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
      },
    );

    it(
      "detects heart-shared on all 6 Heart-to-Heart completions & preserves burst priority",
      () => {
      const base = createState(CONTENT_WORLD, PLAZA_FIXTURE);
      const resetFlags: Record<string, boolean> = {
        cavern_chime_rung: false,
        gem_cavern: false,
      };
      for (const spec of HEART_TO_HEARTS) resetFlags[spec.doneVariable] = false;
      const clean = {
        ...base,
        area: "park",
        battle: null,
        puzzles: {},
        stickers: [],
        ink: setInkVariables(base.ink, resetFlags),
      };

      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, clean)).toBeNull();
      expect(hasNewlySharedHeart(CONTENT_WORLD, clean, clean)).toBe(false);

      for (const spec of HEART_TO_HEARTS) {
        const done = {
          ...clean,
          ink: setInkVariables(clean.ink, { [spec.doneVariable]: true }),
        };
        expect(hasNewlySharedHeart(CONTENT_WORLD, clean, done)).toBe(true);
        expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, done)).toBe("heart-shared");
        expect(overworldCelebrationBurstForTick(CONTENT_WORLD, done, done)).toBeNull();
      }

      // Priority: keepsake-found beats heart-shared; heart-shared beats puzzle-solve.
      const keepsakeAndHeart = {
        ...clean,
        ink: setInkVariables(clean.ink, {
          cavern_chime_rung: true,
          h2h_fae_maddie_done: true,
        }),
      };
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, keepsakeAndHeart)).toBe(
        "keepsake-found",
      );

      const heartAndPuzzle = {
        ...clean,
        puzzles: { "cavern-prism": true },
        ink: setInkVariables(clean.ink, { h2h_fae_maddie_done: true }),
      };
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, heartAndPuzzle)).toBe(
        "heart-shared",
      );

      // Area swap suppresses burst.
      const swapped = {
        ...clean,
        area: "bedroom",
        ink: setInkVariables(clean.ink, { h2h_fae_maddie_done: true }),
      };
      expect(overworldCelebrationBurstForTick(CONTENT_WORLD, clean, swapped)).toBeNull();
    });

    it("enforces zero cycles, zero <text> SVGs, CSS a11y, strict TS & <=395-line src/ gate", () => {
      const toastSrc = readFileSync("src/ui/heart-toast.ts", "utf8");
      expect(toastSrc).not.toMatch(/<text\b/i);
      expect(toastSrc).not.toMatch(/from\s+["']\.\/journal-/);
      expect(toastSrc).toContain('toast.setAttribute("role", "status")');
      expect(toastSrc).toContain('toast.setAttribute("aria-live", "polite")');
      expect(toastSrc).toContain('toast.setAttribute("aria-atomic", "true")');

      const toolSrc = readFileSync("src/render/overworld-tool-vfx.ts", "utf8");
      expect(toolSrc).not.toMatch(/\b(pixi\.js|document|window|HTMLElement)\b/);

      // Chunk routing.
      expect(routeModule("/repo/src/ui/heart-toast.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/render/overworld-tool-vfx.ts")).toBe("render-engine");

      // CSS a11y, defensive hiding, stacking, non-shrinking keyframes & dual Reduced Motion.
      const css = readFileSync("src/ui/heart-toast.css", "utf8");
      for (const selector of [
        ':root[data-photo="on"] .heart-toast',
        ':root[data-travel-vignette="open"] .heart-toast',
        ':root[data-credits="open"] .heart-toast',
        ':root[data-defeat="open"] .heart-toast',
        ':root[data-title="open"] .heart-toast',
        ':root[data-journal="open"] .heart-toast',
        ':root[data-vista="open"] .heart-toast',
        ':root[data-discovery="open"] .heart-toast',
        ":root:has(.ribbon-toast:not([hidden])) .heart-toast",
        ":root:has(.blessing-toast:not([hidden])) .heart-toast",
        ".heart-toast.is-interactive:focus-visible",
        "outline: 3px solid #6b9e56;",
        "@media (hover: hover) and (pointer: fine)",
        "@media (prefers-reduced-motion: reduce)",
        ':root[data-reduced-motion="on"] .heart-toast',
        "-webkit-touch-callout: none;",
      ]) {
        expect(css, `Missing ${selector}`).toContain(selector);
      }
      for (const kfName of ["heart-toast-in", "heart-toast-touch-in"]) {
        const block = extractKeyframeBlock(css, kfName);
        expect(block, `Missing @keyframes ${kfName}`).not.toBeNull();
        expect(block ?? "").not.toMatch(/\bscale\s*\(/i);
        expect(block ?? "").toMatch(/\btranslate(?:Y|\()\s*/i);
        expect(block ?? "").toMatch(/\bopacity\s*:/i);
      }

      // Line budgets.
      expect(lineCount("src/ui/heart-toast.ts")).toBeLessThan(135);
      expect(lineCount("src/ui/heart-toast.css")).toBeLessThan(125);
      expect(lineCount("src/shell/overworld-feedback.ts")).toBeLessThan(290);
      expect(lineCount("src/render/overworld-tool-vfx.ts")).toBeLessThan(105);
      expect(lineCount("src/shell/tick-effects.ts")).toBeLessThan(210);
      expect(lineCount("src/render/overworld-heal-vfx.ts")).toBeLessThan(265);

      const touchedTs = [
        "src/ui/heart-toast.ts",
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
