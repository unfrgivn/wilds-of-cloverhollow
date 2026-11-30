import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateKeepsakeBlessingsFromIds } from "../../src/core/blessings";
import type { MeritRibbonEntry } from "../../src/core/ribbons";
import { createBlessingToast } from "../../src/ui/blessing-toast";
import { createRibbonToast } from "../../src/ui/ribbon-toast";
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

type KeyMods = { repeat?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean };

type MiniKeyEvent = {
  key: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
};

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
  listeners: Record<string, ((event: MiniKeyEvent) => void)[]>;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  removeAttribute: (name: string) => void;
  append: (...nodes: (MiniNode | string)[]) => void;
  replaceChildren: (...nodes: (MiniNode | string)[]) => void;
  addEventListener: (event: string, fn: (e: MiniKeyEvent) => void) => void;
  fireKey: (key: string, mods?: KeyMods) => { prevented: boolean; stopped: boolean };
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
  const listeners: Record<string, ((event: MiniKeyEvent) => void)[]> = {};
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
      setProperty: (name, value) => { props[name] = value; },
      removeProperty: (name) => { delete props[name]; },
    },
    children: [],
    listeners,
    setAttribute: (name, value) => {
      attributes[name] = value;
      if (name === "class") node.className = value;
    },
    getAttribute: (name) => attributes[name] ?? null,
    removeAttribute: (name) => { delete attributes[name]; },
    append: (...nodes) => { node.children.push(...nodes); },
    replaceChildren: (...nodes) => { node.children = [...nodes]; },
    addEventListener: (event, fn) => {
      const list = listeners[event] ?? [];
      list.push(fn);
      listeners[event] = list;
    },
    fireKey: (key, mods = {}) => {
      let prevented = false;
      let stopped = false;
      const payload: MiniKeyEvent = {
        key,
        repeat: mods.repeat ?? false,
        ctrlKey: mods.ctrlKey ?? false,
        metaKey: mods.metaKey ?? false,
        altKey: mods.altKey ?? false,
        preventDefault: () => { prevented = true; },
        stopPropagation: () => { stopped = true; },
      };
      for (const fn of listeners.keydown ?? []) fn(payload);
      return { prevented, stopped };
    },
    classList: {
      toggle: (cls, force) => {
        const next = force ?? !classes.has(cls);
        if (next) classes.add(cls);
        else classes.delete(cls);
        return next;
      },
      remove: (cls) => { classes.delete(cls); },
      contains: (cls) => classes.has(cls),
    },
  };
  return node;
}

const ALL_34_NON_SHRINKING_ENTRANCE_KEYFRAMES: readonly (readonly [string, string])[] = [
  ["src/ui/blessing-toast.css", "blessing-toast-in"],
  ["src/ui/blessing-toast.css", "blessing-toast-touch-in"],
  ["src/ui/journal-blessings.css", "blessing-inspector-in"],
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

const TRIMMED_NINETEEN = [
  "src/platform/scores-wave3.ts",
  "src/ui/map-fullscreen.ts",
  "src/platform/scores-village.ts",
  "src/platform/scores-expansion.ts",
  "src/platform/music.ts",
  "src/core/battle-items.ts",
  "src/ui/journal.ts",
  "src/shell/journal-view-model.ts",
  "src/render/keepsake-textures-valley.ts",
  "src/render/cutscene-math.ts",
  "src/platform/scores-town.ts",
  "src/platform/scores-interiors.ts",
  "src/dev/hook.ts",
  "src/core/blessings.ts",
  "src/core/battle-formations-data.ts",
  "src/platform/scores-frontier.ts",
  "src/main.ts",
  "src/core/boss-profiles.ts",
  "src/render/camera-directives.ts",
] as const;

const SAMPLE_RIBBONS: readonly MeritRibbonEntry[] = [
  {
    id: "first-friend",
    title: "First Friend",
    category: "explore",
    color: "#6b9e56",
    description: "Calmed your first wild critter.",
    progressText: "★ Earned",
    earned: true,
  },
  {
    id: "arcade-champion",
    title: "Arcade Champion",
    category: "arcade",
    color: "#5b9ad4",
    description: "Cleared valley arcade games.",
    progressText: "★ Earned",
    earned: true,
  },
  {
    id: "valley-legend",
    title: "Valley Legend",
    category: "mastery",
    color: "#eab949",
    description: "Mastered Cloverhollow.",
    progressText: "★ Earned",
    earned: true,
  },
];

describe(
  "Milestone 469: WCAG 2.1.1 Celebration Toast Keyboard Parity, 34/34 Entrances & " +
    "92/92 CSS A11y, & Historic 100% Global <=390-Line src/ Gate (Track E19EW)",
  () => {
    it(
      "enforces tabindex=0 & OS-modifier/repeat-safe Enter/Space/Escape dismiss on both toasts",
      () => {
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
            clearTimeout: (id: number) => { timers.delete(id); },
          },
        });

        try {
          const root = document.createElement("div");
          const blessingToast = createBlessingToast(root);
          const ribbonToast = createRibbonToast(root);

          const blessingEl = created.find((n) => n.className.includes("blessing-toast"));
          const ribbonEl = created.find((n) => n.className.includes("ribbon-toast"));
          expect(blessingEl).toBeDefined();
          expect(ribbonEl).toBeDefined();

          // 1. Both interactive celebration toasts expose tabindex="0" + ARIA 1.2 status attrs.
          for (const el of [blessingEl, ribbonEl]) {
            expect(el?.getAttribute("tabindex")).toBe("0");
            expect(el?.getAttribute("role")).toBe("status");
            expect(el?.getAttribute("aria-live")).toBe("polite");
            expect(el?.getAttribute("aria-atomic")).toBe("true");
            expect(el?.hidden).toBe(true);
            // Hidden toasts ignore key presses completely.
            expect(el?.fireKey("Enter")).toEqual({ prevented: false, stopped: false });
          }

          // 2. Blessing Toast: enqueue 3 blessings, verify blocked chords/repeats & fresh dismiss.
          const activeBlessings = evaluateKeepsakeBlessingsFromIds([
            "star-crystal", "shell-shard", "festival-ribbon",
          ]).blessings.filter((entry) => entry.active);
          expect(activeBlessings).toHaveLength(3);
          blessingToast.enqueue(activeBlessings, { active: 3, total: 13 });
          expect(blessingToast.currentId()).toBe("star-crystal");

          const blockedCases: [string, KeyMods][] = [
            ["Enter", { metaKey: true }],
            [" ", { ctrlKey: true }],
            ["Escape", { altKey: true }],
            ["Enter", { repeat: true }],
            [" ", { repeat: true }],
            ["Escape", { repeat: true }],
            ["ArrowRight", {}],
          ];
          for (const [key, mods] of blockedCases) {
            expect(blessingEl?.fireKey(key, mods), `blessing ${key}`).toEqual({
              prevented: false,
              stopped: false,
            });
          }
          expect(blessingToast.currentId()).toBe("star-crystal");

          // Fresh Enter -> advances to 2nd blessing; Space -> 3rd; Escape -> hides cleanly.
          expect(blessingEl?.fireKey("Enter")).toEqual({ prevented: true, stopped: true });
          expect(blessingToast.currentId()).toBe("shell-shard");
          expect(blessingEl?.fireKey(" ")).toEqual({ prevented: true, stopped: true });
          expect(blessingToast.currentId()).toBe("festival-ribbon");
          expect(blessingEl?.fireKey("Escape")).toEqual({ prevented: true, stopped: true });
          expect(blessingToast.visible()).toBe(false);
          expect(blessingToast.currentId()).toBeNull();

          // 3. Ribbon Toast: enqueue 3 ribbons, verify blocked chords/repeats & fresh dismiss.
          ribbonToast.enqueue(SAMPLE_RIBBONS, { earned: 3, total: 20 });
          expect(ribbonToast.currentId()).toBe("first-friend");

          for (const [key, mods] of blockedCases) {
            expect(ribbonEl?.fireKey(key, mods), `ribbon ${key}`).toEqual({
              prevented: false,
              stopped: false,
            });
          }
          expect(ribbonToast.currentId()).toBe("first-friend");

          expect(ribbonEl?.fireKey("Enter")).toEqual({ prevented: true, stopped: true });
          expect(ribbonToast.currentId()).toBe("arcade-champion");
          expect(ribbonEl?.fireKey(" ")).toEqual({ prevented: true, stopped: true });
          expect(ribbonToast.currentId()).toBe("valley-legend");
          expect(ribbonEl?.fireKey("Escape")).toEqual({ prevented: true, stopped: true });
          expect(ribbonToast.visible()).toBe(false);
          expect(ribbonToast.currentId()).toBeNull();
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

    it("certifies 34/34 non-shrinking UI entrance @keyframes and 92/92 src/ui/*.css a11y", () => {
      const cssFiles = readdirSync("src/ui").filter((name) => name.endsWith(".css")).sort();
      expect(cssFiles.length).toBeGreaterThanOrEqual(92);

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

      expect(ALL_34_NON_SHRINKING_ENTRANCE_KEYFRAMES.length).toBe(34);
      for (const [file, keyframe] of ALL_34_NON_SHRINKING_ENTRANCE_KEYFRAMES) {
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
      "enforces the historic 100% global <=390-line src/ gate & zero-any/as/100-col hygiene",
      () => {
        expect(lineCount("src/ui/blessing-toast.ts")).toBeLessThan(130);
        expect(lineCount("src/ui/ribbon-toast.ts")).toBeLessThan(115);

        expect(TRIMMED_NINETEEN.length).toBe(19);
        for (const file of TRIMMED_NINETEEN) {
          const lines = lineCount(file);
          expect(
            lines,
            `${file} must be <= 388 lines (got ${lines})`,
          ).toBeLessThanOrEqual(388);
        }

        const allSrcTs = listTsFiles("src");
        expect(allSrcTs.length).toBeGreaterThanOrEqual(568);
        const allNonTypes = allSrcTs.filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(567);
        expect(allNonTypes).toContain("src/main.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 390 lines (${lines})`).toBeLessThanOrEqual(390);
        }

        const touched = [
          ...TRIMMED_NINETEEN,
          "src/ui/blessing-toast.ts",
          "src/ui/ribbon-toast.ts",
        ];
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
