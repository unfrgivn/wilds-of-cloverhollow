import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { MoleCalibration, MoleHole } from "../../src/core";
import { createMole } from "../../src/ui/mole";
import { mountTouchControls } from "../../src/ui/touch-controls";
import { stripComments } from "../../tools/purity";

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

function extractKeyframeBlock(css: string, name: string): string | null {
  const startRe = new RegExp(`@keyframes\\s+${name}\\s*\\{`);
  const match = startRe.exec(css);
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

type UnguardedHover = { file: string; line: number; selector: string };

function splitSelectors(selectorList: string): string[] {
  const parts: string[] = [];
  let current = "";
  let parenDepth = 0;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < selectorList.length; i += 1) {
    const ch = selectorList[i];
    if (ch === undefined) continue;
    if (quote !== null) {
      current += ch;
      if (ch === "\\" && i + 1 < selectorList.length) {
        i += 1;
        current += selectorList[i] ?? "";
      } else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; current += ch; }
    else if (ch === "(") { parenDepth += 1; current += ch; }
    else if (ch === ")") { parenDepth = Math.max(0, parenDepth - 1); current += ch; }
    else if (ch === "," && parenDepth === 0) {
      const trimmed = current.trim();
      if (trimmed.length > 0) parts.push(trimmed);
      current = "";
    } else current += ch;
  }
  const tail = current.trim();
  if (tail.length > 0) parts.push(tail);
  return parts;
}

function findUnguardedHoverSelectors(file: string, css: string): UnguardedHover[] {
  const violations: UnguardedHover[] = [];
  const blockStack: string[] = [];
  let inComment = false;
  let quote: '"' | "'" | null = null;
  let buf = "";
  let bufStartLine = 1;
  let line = 1;
  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    const next = css[i + 1];
    if (ch === undefined) continue;
    if (ch === "\n") { line += 1; if (!inComment) buf += ch; continue; }
    if (inComment) { if (ch === "*" && next === "/") { inComment = false; i += 1; } continue; }
    if (quote !== null) {
      buf += ch;
      if (ch === "\\" && next !== undefined) {
        buf += next; if (next === "\n") line += 1; i += 1;
      } else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "*") { inComment = true; i += 1; continue; }
    if (ch === '"' || ch === "'") {
      if (buf.trim().length === 0) bufStartLine = line;
      quote = ch; buf += ch; continue;
    }
    if (ch === "{") {
      const header = buf.trim();
      if (!header.startsWith("@") && header.includes(":hover")) {
        const inHoverMedia = blockStack.some(
          (entry) => entry.startsWith("@media") && entry.includes("hover: hover"),
        );
        const inReducedMedia = blockStack.some(
          (entry) => entry.startsWith("@media") && entry.includes("prefers-reduced-motion"),
        );
        for (const selector of splitSelectors(header)) {
          if (!selector.includes(":hover")) continue;
          const isReducedRoot = selector.includes('data-reduced-motion="on"');
          if (!inHoverMedia && !inReducedMedia && !isReducedRoot) {
            violations.push({ file, line: bufStartLine, selector: selector.replace(/\s+/g, " ") });
          }
        }
      }
      blockStack.push(header); buf = ""; bufStartLine = line;
    } else if (ch === "}") { blockStack.pop(); buf = ""; bufStartLine = line; }
    else if (ch === ";") { buf = ""; bufStartLine = line; }
    else { if (buf.trim().length === 0 && !/\s/.test(ch)) bufStartLine = line; buf += ch; }
  }
  return violations;
}

type FakePointerEvent = {
  pointerId: number;
  clientX: number;
  clientY: number;
  preventDefault: () => void;
};

type MiniDomNode = {
  tagName: string;
  className: string;
  type: string;
  hidden: boolean;
  textContent: string;
  innerHTML: string;
  dataset: Record<string, string>;
  attributes: Record<string, string>;
  style: {
    left: string; top: string; width: string; height: string;
    transform: string; backgroundImage: string;
    setProperty: (name: string, value: string) => void;
    removeProperty: (name: string) => void;
  };
  children: MiniDomNode[];
  listeners: Record<string, ((event: FakePointerEvent) => void)[]>;
  captureAttempts: number;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  append: (...nodes: MiniDomNode[]) => void;
  addEventListener: (type: string, fn: (event: FakePointerEvent) => void) => void;
  setPointerCapture: (pointerId: number) => void;
  getBoundingClientRect: () => { left: number; top: number; width: number; height: number };
};

function makeThrowingCaptureNode(tagName: string): MiniDomNode {
  const attributes: Record<string, string> = {};
  const children: MiniDomNode[] = [];
  const listeners: Record<string, ((event: FakePointerEvent) => void)[]> = {};
  const node: MiniDomNode = {
    tagName, className: "", type: "", hidden: false, textContent: "", innerHTML: "",
    dataset: {}, attributes, children, listeners, captureAttempts: 0,
    style: {
      left: "", top: "", width: "", height: "", transform: "", backgroundImage: "",
      setProperty: () => undefined,
      removeProperty: () => undefined,
    },
    setAttribute: (name, value) => { attributes[name] = value; },
    getAttribute: (name) => attributes[name] ?? null,
    append: (...nodes) => { children.push(...nodes); },
    addEventListener: (type, fn) => {
      const list = listeners[type] ?? [];
      list.push(fn);
      listeners[type] = list;
    },
    setPointerCapture: () => {
      node.captureAttempts += 1;
      throw new DOMException("Invalid pointerId", "NotFoundError");
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
  };
  return node;
}

function firePointer(
  node: MiniDomNode | undefined,
  type: string,
  event: Partial<FakePointerEvent> = {},
): boolean {
  if (node === undefined) throw new Error(`Missing node for ${type}`);
  let prevented = false;
  const payload: FakePointerEvent = {
    pointerId: 42, clientX: 0, clientY: 0,
    preventDefault: () => { prevented = true; },
    ...event,
  };
  for (const fn of node.listeners[type] ?? []) fn(payload);
  return prevented;
}

const ALL_31_NON_SHRINKING_ENTRANCE_KEYFRAMES: readonly (readonly [string, string])[] = [
  ["src/ui/journal-hearts.css", "hearts-album-pop"],
  ["src/ui/discovery-card.css", "discovery-card-pop"],
  ["src/ui/decor-picker.css", "decor-picker-pop"],
  ["src/ui/flute-wheel.css", "flute-wheel-in"],
  ["src/ui/journal-arcade.css", "arcade-ledger-pop"],
  ["src/ui/journal-badges.css", "pins-pop"],
  ["src/ui/journal-bestiary.css", "bestiary-pop"],
  ["src/ui/journal-cast.css", "cast-yearbook-pop"],
  ["src/ui/journal-chronicle.css", "chronicle-pop"],
  ["src/ui/journal-encore.css", "encore-case-pop"],
  ["src/ui/journal-jukebox.css", "jukebox-album-pop"],
  ["src/ui/journal-postcards.css", "postcards-album-pop"],
  ["src/ui/journal-ribbons.css", "ribbons-pop"],
  ["src/ui/journal-skill-book.css", "skill-book-pop"],
  ["src/ui/journal-weather.css", "weather-almanac-pop"],
  ["src/ui/journal-world-atlas.css", "world-atlas-pop"],
  ["src/ui/journal.css", "field-note-pop"],
  ["src/ui/maddie-hint.css", "maddie-hint-pop"],
  ["src/ui/save-bookmarks.css", "bookmarks-card-in"],
  ["src/ui/workbench.css", "workbench-pop"],
  ["src/ui/ribbon-toast.css", "ribbon-toast-in"],
  ["src/ui/ribbon-toast.css", "ribbon-toast-touch-in"],
  ["src/ui/battle-cutin-ribbon.css", "battle-cutin-in"],
  ["src/ui/battle.css", "battle-phase2-in"],
  ["src/ui/playground-plaque.css", "playground-plaque-in"],
  ["src/ui/rest-plaque.css", "rest-plaque-in"],
  ["src/ui/battle-weather-pill.css", "battle-weather-in"],
  ["src/ui/photo-stamp-preview.css", "photo-stamp-preview-in"],
  ["src/ui/arcade-trophy.css", "arcade-trophy-in"],
  ["src/ui/encore-victory.css", "encore-victory-in"],
  ["src/ui/title-continue-meta.css", "title-continue-meta-in"],
];

const TRIMMED_NINE = [
  "src/render/keepsake-textures-valley.ts",
  "src/platform/scores-town.ts",
  "src/platform/scores-frontier.ts",
  "src/core/sim.ts",
  "src/ui/journal-field-note-data.ts",
  "src/shell/journal-view-model.ts",
  "src/render/cutscene-math.ts",
  "src/main.ts",
  "src/core/boss-profiles.ts",
] as const;

describe(
  "Milestone 464: 100% Crash-Proof Multi-Touch setPointerCapture Closure, 31/31 Non-Shrinking " +
    "Entrances & 91/91 CSS A11y, & Historic 100% Global <=395-Line src/ Gate (E19ET)",
  () => {
    it(
      "guards EVERY SINGLE .setPointerCapture( call across all of src/ inside try { ... } catch",
      () => {
        const allSrc = listTsFiles("src");
        const callRe = /\.setPointerCapture(?:\?\.)?\(/g;
        const guardedRe = /try\s*\{[^}]*\.setPointerCapture(?:\?\.)?\([^)]*\)[^}]*\}\s*catch/;
        let totalCalls = 0;

        for (const file of allSrc) {
          const code = stripComments(readFileSync(file, "utf8"));
          let match = callRe.exec(code);
          while (match !== null) {
            totalCalls += 1;
            const start = Math.max(0, match.index - 80);
            const end = Math.min(code.length, match.index + 160);
            const snippet = code.slice(start, end);
            expect(
              guardedRe.test(snippet),
              `${file}@${match.index} setPointerCapture call must be wrapped in try { ... } catch`,
            ).toBe(true);
            match = callRe.exec(code);
          }
        }
        expect(totalCalls).toBeGreaterThanOrEqual(11);
      },
    );

    it(
      "keeps touch-controls arrow & trace AND mole hit actions working when capture throws",
      () => {
        const created: MiniDomNode[] = [];
        const prevDoc = globalThis.document;
        const prevWin = globalThis.window;
        const docElement = makeThrowingCaptureNode("html");
        const body = makeThrowingCaptureNode("body");
        Object.defineProperty(globalThis, "document", {
          configurable: true,
          value: {
            documentElement: docElement,
            body,
            fonts: { addEventListener: () => undefined },
            createElement: (tag: string) => {
              const node = makeThrowingCaptureNode(tag);
              created.push(node);
              return node;
            },
            createElementNS: (_ns: string, tag: string) => {
              const node = makeThrowingCaptureNode(tag);
              created.push(node);
              return node;
            },
            addEventListener: () => undefined,
          },
        });
        Object.defineProperty(globalThis, "window", {
          configurable: true,
          value: {
            location: { search: "?touch=1" },
            innerWidth: 874,
            innerHeight: 402,
            matchMedia: () => ({ matches: true }),
            addEventListener: () => undefined,
          },
        });

        try {
          // 1. touch-controls.ts: arrowGroup (reach/lean/comet) + trace pad survive NotFoundError.
          const touchInput = mountTouchControls();
          const reachUp = created.find((n) => n.className.includes("touch-reach-up"));
          const leanForward = created.find((n) => n.className.includes("touch-lean-forward"));
          const cometLeft = created.find((n) => n.className.includes("touch-comet-left"));
          const tracePad = created.find((n) => n.className === "touch-trace");

          expect(firePointer(reachUp, "pointerdown", { pointerId: 11 })).toBe(true);
          expect(reachUp?.captureAttempts).toBe(1);
          expect(touchInput.sample().move).toEqual({ x: 0, y: -1 });
          firePointer(reachUp, "pointerup", { pointerId: 11 });

          expect(firePointer(leanForward, "pointerdown", { pointerId: 12 })).toBe(true);
          expect(leanForward?.captureAttempts).toBe(1);
          expect(touchInput.sample().move).toEqual({ x: 1, y: 0 });
          firePointer(leanForward, "pointerup", { pointerId: 12 });

          // Comet Cruise quick tap registers even after immediate release.
          expect(firePointer(cometLeft, "pointerdown", { pointerId: 13 })).toBe(true);
          expect(cometLeft?.captureAttempts).toBe(1);
          firePointer(cometLeft, "pointerup", { pointerId: 13 });
          expect(touchInput.sample().move).toEqual({ x: -1, y: 0 });

          // Trace pad starts trace even when setPointerCapture throws NotFoundError.
          touchInput.setTraceElement({ x: 100, y: 100, width: 200, height: 200 });
          expect(
            firePointer(tracePad, "pointerdown", { pointerId: 14, clientX: 200, clientY: 150 }),
          ).toBe(true);
          expect(tracePad?.captureAttempts).toBe(1);
          expect(touchInput.frame().pointer).toEqual({ x: 500, y: 250 });

          // 2. mole.ts: Boop-a-Mole hole buttons invoke onHole even when capture throws.
          const moleCalls: [MoleHole, boolean][] = [];
          const calibration: MoleCalibration = {
            image: "mole.png",
            size: { w: 1000, h: 700 },
            plate: { x: 200, y: 40, w: 600, h: 60 },
            holes: {
              up: { cx: 500, cy: 220, rx: 60, ry: 24 },
              left: { cx: 300, cy: 340, rx: 60, ry: 24 },
              middle: { cx: 500, cy: 360, rx: 60, ry: 24 },
              right: { cx: 700, cy: 340, rx: 60, ry: 24 },
              down: { cx: 500, cy: 480, rx: 60, ry: 24 },
            },
          };
          const moleRoot = document.createElement("div");
          createMole(moleRoot, () => null, calibration, "mole.png", (hole, down) => {
            moleCalls.push([hole, down]);
          });
          const hitButtons = created.filter((n) => n.className === "mole-hit");
          expect(hitButtons).toHaveLength(5);
          for (const [idx, hit] of hitButtons.entries()) {
            expect(firePointer(hit, "pointerdown", { pointerId: 20 + idx })).toBe(true);
            expect(hit.captureAttempts).toBe(1);
          }
          expect(moleCalls).toEqual([
            ["up", true], ["left", true], ["middle", true], ["right", true], ["down", true],
          ]);
          firePointer(hitButtons[0], "pointerup", { pointerId: 20 });
          expect(moleCalls[moleCalls.length - 1]).toEqual(["up", false]);
        } finally {
          if (prevDoc === undefined) Reflect.deleteProperty(globalThis, "document");
          else {
            Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
          }
          if (prevWin === undefined) Reflect.deleteProperty(globalThis, "window");
          else {
            Object.defineProperty(globalThis, "window", { configurable: true, value: prevWin });
          }
        }
      },
    );

    it("certifies 31/31 non-shrinking UI entrance @keyframes and 91/91 src/ui/*.css a11y", () => {
      // 1. All 91/91 src/ui/*.css stylesheets pass hover, touch-callout, focus-visible, dual RM.
      const cssFiles = readdirSync("src/ui").filter((name) => name.endsWith(".css")).sort();
      expect(cssFiles.length).toBeGreaterThanOrEqual(91);

      const companionFocusOwners: Readonly<Record<string, { owner: string; rule: string }>> = {
        "battle-skill-polish.css": {
          owner: "battle.css",
          rule: ".battle-skill-item:focus-visible",
        },
      };
      const bareHovers: UnguardedHover[] = [];
      const missingTouchCallout: string[] = [];
      const missingFocusVisible: string[] = [];
      const missingDualReducedMotion: string[] = [];

      for (const file of cssFiles) {
        const css = readFileSync(join("src/ui", file), "utf8");
        const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
        bareHovers.push(...findUnguardedHoverSelectors(file, css));
        if (!stripped.includes("-webkit-touch-callout: none")) missingTouchCallout.push(file);

        const isInteractive = new RegExp(
          '(?:cursor:\\s*pointer|:hover\\b|:active\\b|\\bbutton\\b|\\binput\\b|' +
            '\\btextarea\\b|\\[role="button"\\]|tabindex)',
        ).test(stripped);
        if (isInteractive) {
          const companion = companionFocusOwners[file];
          if (companion !== undefined) {
            const ownerCss = readFileSync(join("src/ui", companion.owner), "utf8");
            if (!ownerCss.includes(companion.rule)) missingFocusVisible.push(file);
          } else if (!stripped.includes(":focus-visible")) {
            missingFocusVisible.push(file);
          }
        }

        if (/@keyframes\b|\banimation\s*:|\btransition\s*:/.test(stripped)) {
          const hasDual = stripped.includes("data-reduced-motion") &&
            stripped.includes("prefers-reduced-motion");
          if (!hasDual) missingDualReducedMotion.push(file);
        }
      }
      expect(bareHovers).toEqual([]);
      expect(missingTouchCallout).toEqual([]);
      expect(missingFocusVisible).toEqual([]);
      expect(missingDualReducedMotion).toEqual([]);

      // 2. All 31/31 UI entrance @keyframes contain ZERO scale() and keep translate + opacity.
      expect(ALL_31_NON_SHRINKING_ENTRANCE_KEYFRAMES.length).toBe(31);
      for (const [file, keyframe] of ALL_31_NON_SHRINKING_ENTRANCE_KEYFRAMES) {
        const css = readFileSync(file, "utf8");
        const block = extractKeyframeBlock(css, keyframe);
        expect(block, `Missing @keyframes ${keyframe} in ${file}`).not.toBeNull();
        expect(block ?? "", `${file} @keyframes ${keyframe} must not scale()`).not.toMatch(
          /\bscale\s*\(/i,
        );
        expect(block ?? "", `${file} @keyframes ${keyframe} must keep translate`).toMatch(
          /\btranslate(?:Y|X|\()\s*/i,
        );
        expect(block ?? "", `${file} @keyframes ${keyframe} must keep opacity`).toMatch(
          /\bopacity\s*:/i,
        );
      }
    });

    it(
      "enforces the historic 100% global <=395-line src/ gate & zero-any/as/100-col hygiene",
      () => {
        expect(TRIMMED_NINE.length).toBe(9);
        for (const file of TRIMMED_NINE) {
          const lines = lineCount(file);
          expect(lines, `${file} must be <= 394 lines (got ${lines})`).toBeLessThanOrEqual(394);
        }
        expect(lineCount("src/ui/touch-controls.ts")).toBeLessThanOrEqual(385);
        expect(lineCount("src/ui/mole.ts")).toBeLessThanOrEqual(285);

        const allSrcTs = listTsFiles("src");
        expect(allSrcTs.length).toBeGreaterThanOrEqual(562);
        const allNonTypes = allSrcTs.filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(561);
        expect(allNonTypes).toContain("src/main.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 395 lines (${lines})`).toBeLessThanOrEqual(395);
        }

        const touched = [...TRIMMED_NINE, "src/ui/touch-controls.ts", "src/ui/mole.ts"];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw)
            .replace(/^import\b[\s\S]*?from\s+["'][^"']+["'];?/gm, "")
            .replace(/^export\s+(?:type\s+)?\{[^}]*\}(?:\s+from\s+["'][^"']+["'])?;?/gm, "")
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
