import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  battleView,
  createState,
  setInkVariables,
  startBattle,
  type State,
} from "../../src/core";
import {
  formatPeekBlessingsSummary,
  projectBattleBlessings,
} from "../../src/shell/battle-loadout";
import { buildBattleHudView } from "../../src/shell/battle-view-model";
import {
  createTreasuresBlessingsStrip,
  formatBlessingsProgressLabel,
} from "../../src/ui/journal-blessings";
import { stripComments } from "../../tools/purity";

const { world: CONTENT_WORLD, fixtures: CONTENT_FIXTURES } = loadContent();
const rawPlaza = CONTENT_FIXTURES["plaza-party"];
if (rawPlaza === undefined) throw new Error("Missing plaza-party fixture");
const PLAZA_FIXTURE = rawPlaza;

const ALL_KEEPSAKE_VARS: Readonly<Record<string, boolean>> = {
  cavern_chime_rung: true,
  spice_returned: true,
  gem_reward_all: true,
  sanctuary_reward_14: true,
  sue_compass: true,
  jordan_clover: true,
  buster_reward: true,
  milo_loft_visited: true,
  rosie_cottage_visited: true,
  summit_aurora_read: true,
  island_shells_solved: true,
  festival_toast_done: true,
};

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

type MiniNode = {
  tag: string;
  className: string;
  type: string;
  hidden: boolean;
  textContent: string | null;
  innerHTML: string;
  attributes: Record<string, string>;
  classes: Set<string>;
  style: {
    width: string;
    borderLeftColor: string;
    props: Record<string, string>;
    setProperty: (name: string, value: string) => void;
  };
  children: (MiniNode | string)[];
  listeners: Record<string, (() => void)[]>;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  removeAttribute: (name: string) => void;
  append: (...nodes: (MiniNode | string)[]) => void;
  replaceChildren: (...nodes: (MiniNode | string)[]) => void;
  addEventListener: (event: string, fn: () => void) => void;
  click: () => void;
  classList: {
    toggle: (cls: string, force?: boolean) => boolean;
    contains: (cls: string) => boolean;
  };
};

function makeMiniNode(tag: string): MiniNode {
  const classes = new Set<string>();
  const attributes: Record<string, string> = {};
  const props: Record<string, string> = {};
  const listeners: Record<string, (() => void)[]> = {};
  const node: MiniNode = {
    tag,
    className: "",
    type: "",
    hidden: false,
    textContent: null,
    innerHTML: "",
    attributes,
    classes,
    style: {
      width: "",
      borderLeftColor: "",
      props,
      setProperty: (name, value) => {
        props[name] = value;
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
      for (const fn of listeners.click ?? []) fn();
    },
    classList: {
      toggle: (cls, force) => {
        const next = force ?? !classes.has(cls);
        if (next) classes.add(cls);
        else classes.delete(cls);
        return next;
      },
      contains: (cls) => classes.has(cls),
    },
  };
  return node;
}

describe(
  "Milestone 463: Interactive Field Treasures Dream Blessings Inspector + 0..13 Meter & " +
    "Battle Field Guide Peek Live BLESSINGS Row",
  () => {
    it(
      "formats progress labels and toggles the interactive Dream Blessing inspector cleanly",
      () => {
      expect(formatBlessingsProgressLabel(0, 13)).toBe("Dream Blessings progress: 0 of 13 active");
      expect(formatBlessingsProgressLabel(5, 13)).toBe("Dream Blessings progress: 5 of 13 active");
      expect(formatBlessingsProgressLabel(13, 13)).toBe(
        "Dream Blessings progress: 13 of 13 active",
      );

      const created: MiniNode[] = [];
      const prevDoc = globalThis.document;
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

      try {
        const strip = createTreasuresBlessingsStrip();
        const meter = created.find((n) => n.className === "journal-blessings-meter");
        const fill = created.find((n) => n.className === "journal-blessings-meter-fill");
        const inspector = created.find((n) => n.className === "journal-blessing-inspector");
        const inspCat = created.find((n) => n.className === "journal-blessing-inspector-cat");
        const inspTitle = created.find((n) => n.className === "journal-blessing-inspector-title");
        const inspEffect = created.find(
          (n) => n.className === "journal-blessing-inspector-effect",
        );
        const inspSummary = created.find(
          (n) => n.className === "journal-blessing-inspector-summary",
        );

        expect(meter?.getAttribute("role")).toBe("progressbar");
        expect(meter?.getAttribute("aria-valuemin")).toBe("0");
        expect(meter?.getAttribute("aria-valuemax")).toBe("13");
        expect(inspector?.getAttribute("role")).toBe("status");
        expect(inspector?.getAttribute("aria-live")).toBe("polite");
        expect(inspector?.getAttribute("aria-atomic")).toBe("true");
        expect(inspector?.hidden).toBe(true);

        // Seed 2 owned keepsakes and inspect Coastal Harmony.
        strip.update(["star-geode", "shell-shard"]);
        expect(meter?.getAttribute("aria-valuenow")).toBe("2");
        expect(meter?.getAttribute("aria-label")).toBe(
          "Dream Blessings progress: 2 of 13 active",
        );
        expect(fill?.style.width).toBe("15%");
        expect(inspector?.hidden).toBe(true);

        const shardBtn = created.find(
          (n) =>
            n.tag === "button" &&
            n.className === "journal-blessing-chip" &&
            n.getAttribute("data-blessing") === "shell-shard",
        );
        const geodeBtn = created.find(
          (n) =>
            n.tag === "button" &&
            n.className === "journal-blessing-chip" &&
            n.getAttribute("data-blessing") === "star-geode",
        );
        expect(shardBtn?.type).toBe("button");
        expect(shardBtn?.getAttribute("aria-pressed")).toBe("false");
        expect(shardBtn?.getAttribute("aria-label")).toBe(
          "Inspect Coastal Harmony: +4% Great/Dodge & +4 Flute Calm",
        );

        // Click to open inspector.
        shardBtn?.click();
        expect(shardBtn?.getAttribute("aria-pressed")).toBe("true");
        expect(geodeBtn?.getAttribute("aria-pressed")).toBe("false");
        expect(inspector?.hidden).toBe(false);
        expect(inspector?.getAttribute("data-blessing")).toBe("shell-shard");
        expect(inspCat?.textContent).toBe("CRAFT");
        expect(inspTitle?.textContent).toBe("Coastal Harmony");
        expect(inspEffect?.textContent).toBe("+4% Great/Dodge & +4 Flute Calm");
        expect(inspSummary?.textContent).toBe(
          "Tide-pool shells hum in tune with the sea breeze.",
        );

        // Re-running update with the same owned set preserves active selection smoothly.
        strip.update(["star-geode", "shell-shard"]);
        expect(inspector?.hidden).toBe(false);
        expect(shardBtn?.getAttribute("aria-pressed")).toBe("true");

        // Clicking the same chip toggles the inspector closed.
        shardBtn?.click();
        expect(shardBtn?.getAttribute("aria-pressed")).toBe("false");
        expect(inspector?.hidden).toBe(true);

        // Re-select and verify update([]) clears selection and hides inspector cleanly.
        geodeBtn?.click();
        expect(inspector?.hidden).toBe(false);
        expect(inspTitle?.textContent).toBe("Prismatic Calm");
        strip.update([]);
        expect(inspector?.hidden).toBe(true);
        expect(meter?.getAttribute("aria-valuenow")).toBe("0");
        expect(fill?.style.width).toBe("0%");
      } finally {
        if (prevDoc === undefined) {
          Reflect.deleteProperty(globalThis, "document");
        } else {
          Object.defineProperty(globalThis, "document", {
            configurable: true,
            value: prevDoc,
          });
        }
      }
    });

    it("projects all 5 battle-boosting Dream Blessings & Battle Peek blessingsNote cleanly", () => {
      const freshBase = createState(CONTENT_WORLD, PLAZA_FIXTURE);
      const freshNoKeepsakes: State = { ...freshBase, stickers: [] };

      expect(projectBattleBlessings(CONTENT_WORLD, freshNoKeepsakes)).toEqual([]);
      expect(formatPeekBlessingsSummary([])).toBeNull();

      const fullState: State = {
        ...freshBase,
        stickers: ["starry-owl", "taco-chef"],
        ink: setInkVariables(freshBase.ink, ALL_KEEPSAKE_VARS),
      };
      const projected = projectBattleBlessings(CONTENT_WORLD, fullState);
      expect(projected.map((b) => b.title)).toEqual([
        "Chime Resonance",
        "Prismatic Calm",
        "Quiet Footsteps",
        "Pinecone Footing",
        "Coastal Harmony",
      ]);
      // Excludes arcade/explore/non-battle craft blessings.
      const titles = projected.map((b) => b.title);
      expect(titles).not.toContain("Golden Pass");
      expect(titles).not.toContain("Tide Reader");
      expect(titles).not.toContain("Lucky Star Arcade");
      expect(titles).not.toContain("Sunny Jubilee");

      expect(formatPeekBlessingsSummary(projected.slice(0, 2))).toBe(
        "✦ Chime Resonance · ✦ Prismatic Calm",
      );

      // Verify buildBattleHudView wires peek.blessingsNote (null when empty, full when owned).
      const frog = CONTENT_WORLD.critters["fountain-frog"];
      if (frog === undefined) throw new Error("Missing fountain-frog");
      const emptyBattle: State = {
        ...freshNoKeepsakes,
        battle: { ...startBattle(CONTENT_WORLD, freshNoKeepsakes, frog), phase: "command" },
      };
      const emptyHud = buildBattleHudView({
        world: CONTENT_WORLD,
        state: emptyBattle,
        battle: battleView(CONTENT_WORLD, emptyBattle),
        partyCommands: {},
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
        inputMode: "keyboard",
      });
      expect(emptyHud.peek?.blessingsNote).toBeNull();

      const blessedBattle: State = {
        ...fullState,
        battle: { ...startBattle(CONTENT_WORLD, fullState, frog), phase: "command" },
      };
      const blessedHud = buildBattleHudView({
        world: CONTENT_WORLD,
        state: blessedBattle,
        battle: battleView(CONTENT_WORLD, blessedBattle),
        partyCommands: {},
        paused: false,
        canPeek: true,
        peekOpen: true,
        speakerPortrait: () => null,
        inputMode: "keyboard",
      });
      expect(blessedHud.peek?.blessingsNote).toBe(
        "✦ Chime Resonance · ✦ Prismatic Calm · ✦ Quiet Footsteps · " +
          "✦ Pinecone Footing · ✦ Coastal Harmony",
      );
    });

    it("enforces zero cycles, ARIA 1.2, CSS hygiene, strict types & <=400-line src/ gate", () => {
      const loadoutSrc = readFileSync("src/shell/battle-loadout.ts", "utf8");
      expect(loadoutSrc).not.toMatch(/\b(document|window|HTMLElement)\b/);
      expect(loadoutSrc).not.toMatch(/from\s+["']\.\.?\/ui\//);

      const blessingsSrc = readFileSync("src/ui/journal-blessings.ts", "utf8");
      expect(blessingsSrc).toContain('meter.setAttribute("role", "progressbar")');
      expect(blessingsSrc).toContain('chip.type = "button"');
      expect(blessingsSrc).toContain('setAttribute(chip, "aria-pressed"');
      expect(blessingsSrc).toContain('inspector.setAttribute("role", "status")');
      expect(blessingsSrc).toContain('inspector.setAttribute("aria-live", "polite")');
      expect(blessingsSrc).toContain('inspector.setAttribute("aria-atomic", "true")');

      const blessingsCss = readFileSync("src/ui/journal-blessings.css", "utf8");
      expect(blessingsCss).toContain(".journal-blessing-chip:focus-visible");
      expect(blessingsCss).toContain("outline: 3px solid #6b9e56;");
      expect(blessingsCss).toContain("outline-offset: 2px;");
      expect(blessingsCss).toContain("@media (hover: hover) and (pointer: fine)");
      expect(blessingsCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(blessingsCss).toContain(':root[data-reduced-motion="on"]');
      expect(blessingsCss).toContain("-webkit-touch-callout: none;");
      const inspectorKf = extractKeyframeBlock(blessingsCss, "blessing-inspector-in");
      expect(inspectorKf).not.toBeNull();
      expect(inspectorKf ?? "").not.toMatch(/\bscale\s*\(/i);
      expect(inspectorKf ?? "").toMatch(/\btranslateY\s*\(/i);
      expect(inspectorKf ?? "").toMatch(/\bopacity\s*:/i);

      const stripCss = readFileSync("src/ui/battle-loadout-strip.css", "utf8");
      expect(stripCss).toContain(".battle-peek-row.is-blessings[hidden]");
      expect(stripCss).toContain(".battle-peek-blessings-text");

      // Strict per-file budgets.
      expect(lineCount("src/ui/journal-blessings.ts")).toBeLessThan(220);
      expect(lineCount("src/ui/journal-blessings.css")).toBeLessThan(330);
      expect(lineCount("src/shell/battle-loadout.ts")).toBeLessThan(75);
      expect(lineCount("src/shell/battle-view-model.ts")).toBeLessThan(270);
      expect(lineCount("src/ui/battle-peek.ts")).toBeLessThan(295);
      expect(lineCount("src/ui/battle-foes.ts")).toBeLessThanOrEqual(398);
      expect(lineCount("src/ui/battle-loadout-strip.css")).toBeLessThan(85);

      const touchedTs = [
        "src/ui/journal-blessings.ts",
        "src/shell/battle-loadout.ts",
        "src/shell/battle-view-model.ts",
        "src/ui/battle-peek.ts",
        "src/ui/battle-foes.ts",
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

      // Historic 100% global <= 400-line src/ gate for all non-types.ts files.
      for (const file of listTsFiles("src")) {
        if (file === "src/core/types.ts") continue;
        expect(lineCount(file), `${file} exceeds 400 lines`).toBeLessThanOrEqual(400);
      }
    });
  },
);
