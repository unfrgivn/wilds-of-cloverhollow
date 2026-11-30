import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as footsteps from "../../src/render/ground-reactivity-footsteps";
import * as reactivityMath from "../../src/render/ground-reactivity-math";
import * as fish from "../../src/ui/fish";
import * as fishStage from "../../src/ui/fish-stage";
import { createTreasuresBlessingsStrip } from "../../src/ui/journal-blessings";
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

type KeyEventLike = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: object | null;
  preventDefault: () => void;
  stopPropagation: () => void;
};

describe(
  "Milestone 468: Dream Blessings Chip-Bar Keyboard Nav + fish-stage & " +
    "ground-reactivity-footsteps Headroom Splits (Track E19EV)",
  () => {
    it(
      "steps Dream Blessing chips on ArrowRight/ArrowLeft/Home/End and ignores Meta+ArrowRight",
      () => {
        let focusedNode: MiniEl | null = null;
        let scrolledCount = 0;

        class MiniEl {
          tag: string;
          className = "";
          type = "";
          hidden = false;
          disabled = false;
          textContent: string | null = null;
          innerHTML = "";
          attributes: Record<string, string> = {};
          classes = new Set<string>();
          style: {
            width: string;
            borderLeftColor: string;
            props: Record<string, string>;
            setProperty: (name: string, value: string) => void;
          } = {
            width: "",
            borderLeftColor: "",
            props: {},
            setProperty: (name: string, value: string): void => {
              this.style.props[name] = value;
            },
          };
          children: (MiniEl | string)[] = [];
          listeners: Record<string, ((event: KeyEventLike) => void)[]> = {};
          classList = {
            toggle: (cls: string, force?: boolean): boolean => {
              const next = force ?? !this.classes.has(cls);
              if (next) this.classes.add(cls);
              else this.classes.delete(cls);
              return next;
            },
            contains: (cls: string): boolean => this.classes.has(cls),
          };
          constructor(tag: string) {
            this.tag = tag;
          }
          setAttribute(name: string, value: string): void {
            this.attributes[name] = value;
            if (name === "class") this.className = value;
          }
          getAttribute(name: string): string | null {
            return this.attributes[name] ?? null;
          }
          removeAttribute(name: string): void {
            delete this.attributes[name];
          }
          append(...nodes: (MiniEl | string)[]): void {
            this.children.push(...nodes);
          }
          replaceChildren(...nodes: (MiniEl | string)[]): void {
            this.children = [...nodes];
          }
          addEventListener(type: string, fn: (event: KeyEventLike) => void): void {
            const list = this.listeners[type] ?? [];
            list.push(fn);
            this.listeners[type] = list;
          }
          closest(selector: string): MiniEl | null {
            if (
              selector === ".journal-blessing-chip" &&
              this.className === "journal-blessing-chip"
            ) {
              return this;
            }
            return null;
          }
          focus(): void {
            focusedNode = this;
          }
          scrollIntoView(): void {
            scrolledCount += 1;
          }
        }

        const created: MiniEl[] = [];
        const prevDoc = globalThis.document;
        const prevHtmlEl = globalThis.HTMLElement;
        Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: MiniEl });
        Object.defineProperty(globalThis, "document", {
          configurable: true,
          value: {
            createElement: (tag: string): MiniEl => {
              const node = new MiniEl(tag);
              created.push(node);
              return node;
            },
            createElementNS: (_ns: string, tag: string): MiniEl => {
              const node = new MiniEl(tag);
              created.push(node);
              return node;
            },
          },
        });

        try {
          const strip = createTreasuresBlessingsStrip();
          strip.update(["star-crystal", "star-geode", "shell-shard"]);
          const chipsWrap = created.find(
            (n) => n.className === "journal-treasures-blessings-chips",
          );
          const chips = created.filter((n) => n.className === "journal-blessing-chip");
          expect(chipsWrap).toBeDefined();
          expect(chips).toHaveLength(3);
          const keydown = chipsWrap?.listeners.keydown?.[0];
          expect(keydown).toBeDefined();

          const chip0 = chips[0];
          const chip1 = chips[1];
          const chip2 = chips[2];
          if (chip0 === undefined || chip1 === undefined || chip2 === undefined) {
            throw new Error("Expected 3 blessing chip buttons");
          }

          const fire = (
            key: string,
            target: MiniEl,
            mods?: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
          ): { prevented: boolean; stopped: boolean } => {
            let prevented = false;
            let stopped = false;
            keydown?.({
              key,
              ctrlKey: mods?.ctrlKey ?? false,
              metaKey: mods?.metaKey ?? false,
              altKey: mods?.altKey ?? false,
              target,
              preventDefault: () => { prevented = true; },
              stopPropagation: () => { stopped = true; },
            });
            return { prevented, stopped };
          };

          // 1. Focus chip 0 and press ArrowRight -> moves to chip 1, prevents & stops propagation.
          chip0.focus();
          expect(fire("ArrowRight", chip0)).toEqual({ prevented: true, stopped: true });
          expect(focusedNode).toBe(chip1);

          // 2. End jumps to last chip (chip 2).
          expect(fire("End", chip1)).toEqual({ prevented: true, stopped: true });
          expect(focusedNode).toBe(chip2);

          // 3. Home jumps back to chip 0.
          expect(fire("Home", chip2)).toEqual({ prevented: true, stopped: true });
          expect(focusedNode).toBe(chip0);

          // 4. ArrowLeft from chip 0 wraps cleanly to last chip (chip 2).
          expect(fire("ArrowLeft", chip0)).toEqual({ prevented: true, stopped: true });
          expect(focusedNode).toBe(chip2);
          expect(scrolledCount).toBe(4);

          // 5. OS-modified chords & Enter pass through untouched (zero prevent/stop/focus steal).
          chip0.focus();
          expect(fire("ArrowRight", chip0, { metaKey: true })).toEqual({
            prevented: false,
            stopped: false,
          });
          expect(fire("ArrowLeft", chip0, { ctrlKey: true })).toEqual({
            prevented: false,
            stopped: false,
          });
          expect(fire("End", chip0, { altKey: true })).toEqual({
            prevented: false,
            stopped: false,
          });
          expect(fire("Enter", chip0)).toEqual({ prevented: false, stopped: false });
          expect(focusedNode).toBe(chip0);
        } finally {
          if (prevDoc === undefined) Reflect.deleteProperty(globalThis, "document");
          else {
            Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
          }
          if (prevHtmlEl === undefined) Reflect.deleteProperty(globalThis, "HTMLElement");
          else {
            Object.defineProperty(globalThis, "HTMLElement", {
              configurable: true,
              value: prevHtmlEl,
            });
          }
        }
      },
    );

    it(
      "preserves === re-exports, zero cycles, chunk routing, purity & strict line/hygiene budgets",
      () => {
        // 1. fish-stage.ts -> fish.ts: === re-exports, ui-minigames chunk, zero cycles.
        expect(fish.createFishCatchBook).toBe(fishStage.createFishCatchBook);
        expect(fish.createFishStageHud).toBe(fishStage.createFishStageHud);
        expect(routeModule("/repo/src/ui/fish-stage.ts")).toBe("ui-minigames");
        expect(routeModule("/repo/src/ui/fish.ts")).toBe("ui-minigames");
        const fishStageSrc = readFileSync("src/ui/fish-stage.ts", "utf8");
        expect(fishStageSrc).not.toMatch(/from\s+["']\.\/fish["']/);

        // 2. ground-reactivity-footsteps.ts -> ground-reactivity-math.ts: === re-exports,
        //    render-engine chunk, Pixi/DOM-free purity, zero cycles.
        expect(reactivityMath.FOOTSTEP_POOL_SIZE).toBe(footsteps.FOOTSTEP_POOL_SIZE);
        expect(reactivityMath.FOOTSTEP_VFX_STYLES).toBe(footsteps.FOOTSTEP_VFX_STYLES);
        expect(reactivityMath.createEmptyFootstepSlot).toBe(footsteps.createEmptyFootstepSlot);
        expect(reactivityMath.isNearWaterShore).toBe(footsteps.isNearWaterShore);
        expect(reactivityMath.classifyFootstepEffect).toBe(footsteps.classifyFootstepEffect);
        expect(reactivityMath.emitFootstepParticles).toBe(footsteps.emitFootstepParticles);
        expect(routeModule("/repo/src/render/ground-reactivity-footsteps.ts")).toBe(
          "render-engine",
        );
        expect(routeModule("/repo/src/render/ground-reactivity-math.ts")).toBe("render-engine");

        const footstepsSrc = readFileSync("src/render/ground-reactivity-footsteps.ts", "utf8");
        expect(footstepsSrc).not.toMatch(/from\s+["']\.\/ground-reactivity-math["']/);
        expect(footstepsSrc).not.toMatch(
          /\b(pixi|PIXI|document|window|HTMLElement|CanvasRenderingContext2D)\b/,
        );

        // Quick functional verification on extracted footstep helpers.
        expect(footsteps.classifyFootstepEffect("sand", "bay", { x: 800, y: 300 })).toBe(
          "water-ripple",
        );
        expect(footsteps.classifyFootstepEffect("snow", "pass", { x: 200, y: 200 })).toBe(
          "snow-sparkle",
        );
        const pool = Array.from({ length: footsteps.FOOTSTEP_POOL_SIZE }, () =>
          footsteps.createEmptyFootstepSlot(),
        );
        const nextCursor = footsteps.emitFootstepParticles(
          pool, 0, 100, 120, "right", "grass", "grass-fleck", 2, 10, false,
        );
        expect(nextCursor).toBe(3);
        expect(pool[0]?.active).toBe(true);
        expect(pool[2]?.texture).toBe("petal");

        // 3. Strict per-file budgets & global <= 395-line src/ gate.
        expect(lineCount("src/ui/journal-blessings.ts")).toBeLessThan(220);
        expect(lineCount("src/ui/fish.ts")).toBeLessThan(285);
        expect(lineCount("src/ui/fish-stage.ts")).toBeLessThan(160);
        expect(lineCount("src/render/ground-reactivity-math.ts")).toBeLessThan(265);
        expect(lineCount("src/render/ground-reactivity-footsteps.ts")).toBeLessThan(170);

        for (const file of listTsFiles("src")) {
          if (file === "src/core/types.ts") continue;
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 395 lines (${lines})`).toBeLessThanOrEqual(395);
        }

        // 4. Zero any, zero non-const as casts, <= 100-col lint on all touched/new src/ files.
        const touched = [
          "src/ui/journal-blessings.ts",
          "src/ui/fish.ts",
          "src/ui/fish-stage.ts",
          "src/render/ground-reactivity-math.ts",
          "src/render/ground-reactivity-footsteps.ts",
        ];
        for (const file of touched) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw)
            .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
            .replace(/\b(?:import|export)\b[^;]*/g, "");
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
