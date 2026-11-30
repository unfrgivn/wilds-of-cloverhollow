import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import * as core from "../../src/core";
import * as npcContext from "../../src/core/npc-context";
import * as npcSituation from "../../src/core/npc-situation";
import * as gameView from "../../src/render/view";
import * as viewAreaMount from "../../src/render/view-area-mount";
import { createFluteWheel, fluteWheelShortcutAction } from "../../src/ui/flute-wheel";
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

type FakeKeyEvent = {
  key: string; code: string; repeat: boolean; shiftKey: boolean; ctrlKey: boolean;
  metaKey: boolean; altKey: boolean; target: unknown;
  preventDefault: () => void; stopPropagation: () => void;
};

type MiniDomNode = {
  tagName: string; className: string; type: string; hidden: boolean; tabIndex: number;
  textContent: string; dataset: Record<string, string>; attributes: Record<string, string>;
  children: MiniDomNode[]; isConnected: boolean;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  append: (...nodes: MiniDomNode[]) => void;
  prepend: (...nodes: MiniDomNode[]) => void;
  replaceChildren: (...nodes: MiniDomNode[]) => void;
  replaceWith: (_node: MiniDomNode) => void;
  addEventListener: (_type: string, _listener: () => void) => void;
  contains: (_node: unknown) => boolean;
  focus: (_opts?: { preventScroll?: boolean }) => void;
  classList: {
    add: (...names: string[]) => void;
    remove: (...names: string[]) => void;
    toggle: (_name: string, _force?: boolean) => boolean;
  };
};

function makeMiniNode(tagName: string): MiniDomNode {
  const attributes: Record<string, string> = {};
  const children: MiniDomNode[] = [];
  return {
    tagName, className: "", type: "", hidden: false, tabIndex: 0, textContent: "",
    dataset: {}, attributes, children, isConnected: true,
    setAttribute: (name, value) => { attributes[name] = value; },
    getAttribute: (name) => attributes[name] ?? null,
    append: (...nodes) => { children.push(...nodes); },
    prepend: (...nodes) => { children.unshift(...nodes); },
    replaceChildren: (...nodes) => { children.splice(0, children.length, ...nodes); },
    replaceWith: () => undefined,
    addEventListener: () => undefined,
    contains: () => false,
    focus: () => undefined,
    classList: { add: () => undefined, remove: () => undefined, toggle: () => false },
  };
}

describe(
  "Milestone 463: Harmony Flute Wheel Shift-Safe Shortcuts & Full Repeat Absorption + " +
    "Pure Zero-Cycle npc-situation.ts & view-area-mount.ts Headroom Splits (E19ES)",
  () => {
    it(
      "rejects shiftKey on Digit1–4, KeyB, and Backspace while accepting unmodified shortcuts",
      () => {
        // Unmodified shortcuts remain fully active.
        expect(fluteWheelShortcutAction({ key: "1", code: "Digit1" })).toEqual({
          kind: "note", index: 0,
        });
        expect(fluteWheelShortcutAction({ key: "2", code: "Digit2" })).toEqual({
          kind: "note", index: 1,
        });
        expect(fluteWheelShortcutAction({ key: "3", code: "Digit3" })).toEqual({
          kind: "note", index: 2,
        });
        expect(fluteWheelShortcutAction({ key: "4", code: "Digit4" })).toEqual({
          kind: "note", index: 3,
        });
        expect(fluteWheelShortcutAction({ key: "b", code: "KeyB" })).toEqual({ kind: "close" });
        expect(fluteWheelShortcutAction({ key: "Backspace", code: "Backspace" })).toEqual({
          kind: "close",
        });

        // Shift chords must NEVER misfire note plays or wheel dismissal.
        expect(fluteWheelShortcutAction({ key: "!", code: "Digit1", shiftKey: true })).toBeNull();
        expect(fluteWheelShortcutAction({ key: "@", code: "Digit2", shiftKey: true })).toBeNull();
        expect(fluteWheelShortcutAction({ key: "#", code: "Digit3", shiftKey: true })).toBeNull();
        expect(fluteWheelShortcutAction({ key: "$", code: "Digit4", shiftKey: true })).toBeNull();
        expect(fluteWheelShortcutAction({ key: "B", code: "KeyB", shiftKey: true })).toBeNull();
        expect(
          fluteWheelShortcutAction({ key: "Backspace", code: "Backspace", shiftKey: true }),
        ).toBeNull();

        // OS modifiers also remain rejected.
        expect(fluteWheelShortcutAction({ key: "1", code: "Digit1", ctrlKey: true })).toBeNull();
        expect(fluteWheelShortcutAction({ key: "2", code: "Digit2", metaKey: true })).toBeNull();
        expect(fluteWheelShortcutAction({ key: "b", code: "KeyB", altKey: true })).toBeNull();
      },
    );

    it(
      "absorbs repeating Escape/Backspace/KeyB/KeyX in flute-wheel.ts without firing handlers",
      () => {
      const listeners: ((event: FakeKeyEvent) => void)[] = [];
      const created: MiniDomNode[] = [];
      const prevDoc = globalThis.document;
      const prevWin = globalThis.window;
      const prevHtmlEl = globalThis.HTMLElement;
      class StubHtmlElement {
        closest(_selector: string): object | null { return null; }
      }
      const docElement = makeMiniNode("html");
      Object.defineProperty(globalThis, "HTMLElement", {
        configurable: true, value: StubHtmlElement,
      });
      Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
          documentElement: docElement,
          activeElement: null,
          createElement: (tag: string) => {
            const node = makeMiniNode(tag);
            created.push(node);
            return node;
          },
        },
      });
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: {
          addEventListener: (type: string, fn: (event: FakeKeyEvent) => void) => {
            if (type === "keydown") listeners.push(fn);
          },
        },
      });
      try {
        const root = document.createElement("div");
        const wheel = createFluteWheel(root);
        let noteCalls = 0;
        let closeCalls = 0;
        wheel.onNote(() => { noteCalls += 1; });
        wheel.onClose(() => { closeCalls += 1; });
        const panel = created.find((node) => node.className.includes("flute-wheel"));
        expect(panel).toBeDefined();
        if (panel !== undefined) panel.hidden = false;

        const keydown = listeners[0];
        expect(keydown).toBeDefined();
        const dispatch = (
          overrides: Partial<FakeKeyEvent>,
        ): { prevented: boolean; stopped: boolean } => {
          let prevented = false;
          let stopped = false;
          keydown?.({
            key: "", code: "", repeat: false, shiftKey: false, ctrlKey: false, metaKey: false,
            altKey: false, target: null,
            preventDefault: () => { prevented = true; },
            stopPropagation: () => { stopped = true; },
            ...overrides,
          });
          return { prevented, stopped };
        };

        // Repeating Escape (unmodified and Shift+Escape) is absorbed.
        expect(dispatch({ key: "Escape", code: "Escape", repeat: true })).toEqual({
          prevented: true, stopped: true,
        });
        expect(dispatch({ key: "Escape", code: "Escape", repeat: true, shiftKey: true })).toEqual({
          prevented: true, stopped: true,
        });

        // Repeating unmodified Backspace, KeyB, and KeyX are absorbed.
        for (const item of [
          { key: "Backspace", code: "Backspace" },
          { key: "b", code: "KeyB" },
          { key: "x", code: "KeyX" },
        ] as const) {
          expect(dispatch({ ...item, repeat: true })).toEqual({ prevented: true, stopped: true });
        }

        // Shift+Backspace / Shift+KeyB / Shift+KeyX and OS chords pass through cleanly.
        for (const item of [
          { key: "Backspace", code: "Backspace", repeat: true, shiftKey: true },
          { key: "B", code: "KeyB", repeat: true, shiftKey: true },
          { key: "X", code: "KeyX", repeat: true, shiftKey: true },
          { key: "Escape", code: "Escape", repeat: true, metaKey: true },
          { key: "Escape", code: "Escape", repeat: true, ctrlKey: true },
          { key: "Escape", code: "Escape", repeat: true, altKey: true },
          { key: "b", code: "KeyB", repeat: true, ctrlKey: true },
          { key: "x", code: "KeyX", repeat: true, altKey: true },
        ] as const) {
          expect(dispatch(item)).toEqual({ prevented: false, stopped: false });
        }

        // Fresh Shift+Digit1 / Shift+KeyB do not trigger notes or close; fresh Digit1 & KeyB do.
        expect(dispatch({ key: "!", code: "Digit1", shiftKey: true })).toEqual({
          prevented: false, stopped: false,
        });
        expect(dispatch({ key: "B", code: "KeyB", shiftKey: true })).toEqual({
          prevented: false, stopped: false,
        });
        expect(noteCalls).toBe(0);
        expect(closeCalls).toBe(0);

        expect(dispatch({ key: "1", code: "Digit1" })).toEqual({ prevented: true, stopped: true });
        expect(noteCalls).toBe(1);
        expect(dispatch({ key: "b", code: "KeyB" })).toEqual({ prevented: true, stopped: true });
        expect(closeCalls).toBe(1);
      } finally {
        if (prevDoc === undefined) Reflect.deleteProperty(globalThis, "document");
        else Object.defineProperty(globalThis, "document", { configurable: true, value: prevDoc });
        if (prevWin === undefined) Reflect.deleteProperty(globalThis, "window");
        else Object.defineProperty(globalThis, "window", { configurable: true, value: prevWin });
        if (prevHtmlEl === undefined) Reflect.deleteProperty(globalThis, "HTMLElement");
        else {
          Object.defineProperty(globalThis, "HTMLElement", {
            configurable: true, value: prevHtmlEl,
          });
        }
      }
    });

    it(
      "preserves === re-exports, zero cycles, purity, chunk routing, & strict line/hygiene budgets",
      () => {
        // 1. Pure zero-cycle npc-situation.ts -> npc-context.ts & core/index.ts.
        expect(npcContext.npcWorldSituation).toBe(npcSituation.npcWorldSituation);
        expect(core.npcWorldSituation).toBe(npcSituation.npcWorldSituation);

        const sitSrc = readFileSync("src/core/npc-situation.ts", "utf8");
        expect(sitSrc).not.toMatch(/from\s+["']\.\/npc-context["']/);
        expect(sitSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(sitSrc).not.toMatch(/\b(?:document|window|HTMLElement|Date|Math\.random)\b/);
        expect(routeModule("/repo/src/core/npc-situation.ts")).toBe("core-engine");
        expect(routeModule("/repo/src/core/npc-context.ts")).toBe("core-engine");

        const { world, fixtures } = loadContent();
        const plaza = fixtures.plaza;
        if (plaza === undefined) throw new Error("plaza fixture is missing");
        const state = { ...core.createState(world, plaza, 1), tick: 120 };
        const situation = npcContext.npcWorldSituation(world, state);
        expect(situation.areaId).toBe("plaza");
        expect(npcSituation.facingToward({ x: 0, y: 0 }, { x: 10, y: 2 }, "down")).toBe("right");
        expect(npcSituation.celebrationEmoteFor("kid-bouncy")).toBe("sparkle");
        expect(npcSituation.celebrationEmoteFor("cozy")).toBe("heart");
        const snap = npcContext.evaluateNpcLife(world, state, {
          areaTicks: 120, lastCalmedTick: null, lastTalkNpcId: null, lastTalkTick: null,
        });
        expect(snap.situation.areaId).toBe("plaza");
        expect(snap.npcs.length).toBeGreaterThan(0);

        // 2. Zero-cycle view-area-mount.ts -> view.ts.
        expect(gameView.createAndMountViewScene).toBe(viewAreaMount.createAndMountViewScene);
        expect(gameView.mountAreaIntoScene).toBe(viewAreaMount.mountAreaIntoScene);
        expect(gameView.resetSceneControllers).toBe(viewAreaMount.resetSceneControllers);

        const mountSrc = readFileSync("src/render/view-area-mount.ts", "utf8");
        expect(mountSrc).not.toMatch(/from\s+["']\.\/view["']/);
        expect(routeModule("/repo/src/render/view-area-mount.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/view.ts")).toBe("render-engine");

        // 3. Strict individual file line budgets.
        expect(lineCount("src/ui/flute-wheel.ts")).toBeLessThan(380);
        expect(lineCount("src/ui/flute-wheel.ts")).toBeLessThanOrEqual(366);
        expect(lineCount("src/core/npc-context.ts")).toBeLessThan(240);
        expect(lineCount("src/core/npc-situation.ts")).toBeLessThan(185);
        expect(lineCount("src/render/view.ts")).toBeLessThan(290);
        expect(lineCount("src/render/view-area-mount.ts")).toBeLessThan(155);

        // 4. Global <= 400-line src/ architecture gate across ALL non-types.ts modules.
        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} exceeds 400 lines (${lines})`).toBeLessThanOrEqual(400);
        }

        // 5. Zero any / non-const as casts & <= 100-col lint on every touched/new module.
        const touched = [
          "src/ui/flute-wheel.ts",
          "src/core/npc-context.ts",
          "src/core/npc-situation.ts",
          "src/render/view.ts",
          "src/render/view-area-mount.ts",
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
