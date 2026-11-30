import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  renderBootError,
  type BootErrorElement,
  type BootErrorRoot,
} from "../../src/shell/lifecycle";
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

type StubNode = BootErrorElement & {
  tag: string;
  attributes: Record<string, string>;
  children: BootErrorElement[];
};

function makeStubNode(tag: string): StubNode {
  const node: StubNode = {
    tag,
    id: "",
    className: "",
    textContent: null,
    style: { cssText: "" },
    attributes: {},
    children: [],
    setAttribute(name, value) { node.attributes[name] = value; },
    addEventListener() { return undefined; },
    append(...nodes) { node.children.push(...nodes); },
  };
  return node;
}

const ALL_28_NON_SHRINKING_ENTRANCE_KEYFRAMES: readonly (readonly [string, string])[] = [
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
];

const TRIMMED_NINETEEN = [
  "src/platform/scores-town.ts",
  "src/platform/scores-interiors.ts",
  "src/ui/journal.ts",
  "src/platform/music.ts",
  "src/ui/map-fullscreen.ts",
  "src/ui/battle-foes.ts",
  "src/render/view.ts",
  "src/platform/scores-frontier.ts",
  "src/platform/audio.ts",
  "src/core/battle-items.ts",
  "src/platform/scores-village.ts",
  "src/platform/scores-sanctuary.ts",
  "src/platform/scores-expansion.ts",
  "src/main.ts",
  "src/render/ground-reactivity-math.ts",
  "src/render/battle-stage-render.ts",
  "src/platform/scores-wave3.ts",
  "src/platform/scores-rooms.ts",
  "src/core/blessings.ts",
] as const;

describe(
  "Milestone 457: Boot Recovery HIG >=44px & ARIA 1.2 alertdialog, 28/28 Non-Shrinking " +
    "Entrances, 100% Explicit type='button' & Historic 100% Global <=400-Line src/ Gate (E19EP)",
  () => {
    it("mounts boot recovery overlay with W3C ARIA 1.2 alertdialog & >=44px reload button", () => {
      const created: StubNode[] = [];
      let mounted: BootErrorElement[] = [];
      const root: BootErrorRoot = {
        ownerDocument: {
          getElementById: () => null,
          createElement: (tag: string) => {
            const node = makeStubNode(tag);
            created.push(node);
            return node;
          },
        },
        replaceChildren: (...nodes) => { mounted = [...nodes]; },
      };

      renderBootError(root, new Error("Shader compile failed"));
      expect(mounted).toHaveLength(1);

      const wrap = created.find((n) => n.className === "boot-error-wrap");
      const card = created.find((n) => n.className === "boot-error-card");
      const heading = created.find((n) => n.tag === "h1");
      const reloadBtn = created.find((n) => n.className === "boot-error-reload");

      expect(wrap?.attributes.role).toBe("alert");
      expect(card?.attributes.role).toBe("alertdialog");
      expect(card?.attributes["aria-modal"]).toBe("true");
      expect(card?.attributes["aria-labelledby"]).toBe("boot-error-heading");
      expect(heading?.id).toBe("boot-error-heading");
      expect(heading?.attributes.id).toBe("boot-error-heading");
      expect(reloadBtn?.type).toBe("button");
      expect(reloadBtn?.attributes.type).toBe("button");
      expect(reloadBtn?.style.cssText).toContain("min-height:44px;min-width:44px");

      const lifecycleSrc = readFileSync("src/shell/lifecycle.ts", "utf8");
      expect(lifecycleSrc).toContain('card.setAttribute("role", "alertdialog");');
      expect(lifecycleSrc).toContain('card.setAttribute("aria-modal", "true");');
      expect(lifecycleSrc).toContain('card.setAttribute("aria-labelledby", "boot-error-heading");');
      expect(lifecycleSrc).toContain('button.type = "button";');
      expect(lifecycleSrc).toContain('"min-height:44px;min-width:44px"');
    });

    it(
      "enforces 100% explicit type='button' / 'submit' across every button created in src/",
      () => {
        const allSrc = listTsFiles("src");
        const createBtnPattern = /(?:element|createElement)\("button"/g;
        const explicitTypePattern = new RegExp(
          '\\.type\\s*=\\s*"(?:button|submit)"|' +
            'setAttribute\\([^)]*"type",\\s*"(?:button|submit)"\\)|' +
            '\\{\\s*type:\\s*"(?:button|submit)"\\s*\\}',
        );
        let totalButtons = 0;

        for (const file of allSrc) {
          const src = readFileSync(file, "utf8");
          let match = createBtnPattern.exec(src);
          while (match !== null) {
            totalButtons += 1;
            const windowSlice = src.slice(match.index, match.index + 320);
            expect(
              explicitTypePattern.test(windowSlice),
              `${file}@${match.index} button must explicitly set type="button" or "submit"`,
            ).toBe(true);
            match = createBtnPattern.exec(src);
          }
        }
        expect(totalButtons).toBeGreaterThanOrEqual(96);
      },
    );

    it("certifies 28/28 non-shrinking UI entrance @keyframes and 88/88 src/ui/*.css a11y", () => {
      // 1. All 88/88 src/ui/*.css stylesheets pass hover, touch-callout, focus-visible, dual RM.
      const cssFiles = readdirSync("src/ui").filter((name) => name.endsWith(".css")).sort();
      expect(cssFiles.length).toBeGreaterThanOrEqual(88);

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

      // 2. All 28/28 UI entrance @keyframes contain ZERO scale() and keep translate + opacity.
      expect(ALL_28_NON_SHRINKING_ENTRANCE_KEYFRAMES.length).toBe(28);
      for (const [file, keyframe] of ALL_28_NON_SHRINKING_ENTRANCE_KEYFRAMES) {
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
      "enforces the historic 100% global <=400-line src/ gate & zero-any/as/100-col hygiene",
      () => {
        expect(TRIMMED_NINETEEN.length).toBe(19);
        for (const file of TRIMMED_NINETEEN) {
          const lines = lineCount(file);
          expect(lines, `${file} must be <= 398 lines (got ${lines})`).toBeLessThanOrEqual(398);
        }

        const allSrcTs = listTsFiles("src");
        expect(allSrcTs.length).toBeGreaterThanOrEqual(552);
        const allNonTypes = allSrcTs.filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(551);
        expect(allNonTypes).toContain("src/main.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 400 lines (${lines})`).toBeLessThanOrEqual(400);
        }

        const touched = [...TRIMMED_NINETEEN, "src/shell/lifecycle.ts"];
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
