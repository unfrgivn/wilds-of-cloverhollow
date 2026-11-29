import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState } from "../../src/core";
import * as entityLayer from "../../src/render/entity-layer";
import * as entityPartyRender from "../../src/render/entity-party-render";
import * as restorationMath from "../../src/render/restoration-math";
import * as restorationStatus from "../../src/render/restoration-status";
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

describe(
  "Milestone 447: Credits Postcard Frame+Stamp ARIA/Tooltip & Pure Render Splits (Track E19EJ)",
  () => {
    it("updates credits.ts tooltip and syncs Frame+Stamp aria-label on frame & stamp changes",
      () => {
        const creditsSrc = readFileSync("src/ui/credits.ts", "utf8");
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(335);
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(330);

        // Tooltip lists P/S save, 1–4 / [/] Frame, and T Stamp shortcuts.
        expect(creditsSrc).toContain(
          'postcardFigure.title = "Click or press P/S to save · 1–4 / [/] Frame · T Stamp";',
        );

        // Helper reflects default "none" (frame only) and non-"none" (frame + stamp).
        expect(creditsSrc).toContain(
          "const syncPostcardAriaLabel = (frame: PostcardFrameId, stamp: PostcardStampId): void =>",
        );
        expect(creditsSrc).toContain(
          "`Save commemorative ending postcard (${postcardFrameSpec(frame).label} frame)`",
        );
        expect(creditsSrc).toContain(
          "`(${postcardFrameSpec(frame).label} frame, ${POSTCARD_STAMP_META[stamp].label} stamp)`",
        );
        expect(creditsSrc).toContain('postcardFigure.setAttribute("aria-label", label);');

        // Called in both syncPostcardFrame and subscribePostcardStamp.
        expect(creditsSrc).toContain("syncPostcardAriaLabel(frame, getPostcardStamp());");
        expect(creditsSrc).toContain("syncPostcardAriaLabel(getPostcardFrame(), stamp);");
      },
    );

    it("re-exports restoration-status & entity-party-render === zero-cycle within strict budgets",
      () => {
        // 1. restoration-status.ts -> restoration-math.ts (Pixi-free, DOM-free, zero-cycle).
        expect(restorationMath.evaluateAreaRestoration).toBe(
          restorationStatus.evaluateAreaRestoration,
        );
        expect(restorationMath.restorationMaxRadius).toBe(restorationStatus.restorationMaxRadius);

        const statusSrc = readFileSync("src/render/restoration-status.ts", "utf8");
        const statusCode = stripComments(statusSrc);
        expect(statusSrc).not.toMatch(/from\s+["']\.\/restoration-math["']/);
        expect(statusSrc).not.toMatch(/from\s+["']pixi\.js["']/);
        expect(statusCode).not.toMatch(
          /\b(window|document|HTMLElement|navigator|localStorage|Math\.random|Date)\b/,
        );
        expect(routeModule("/repo/src/render/restoration-status.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/restoration-math.ts")).toBe("render-engine");

        // Functional smoke test on split pure area-restoration evaluator.
        const { world, fixtures } = loadContent();
        const plazaState = createState(world, fixtures.plaza!);
        const status = restorationStatus.evaluateAreaRestoration(world, plazaState, "plaza");
        expect(status).not.toBeNull();
        expect(status?.zone).toBe("plaza");
        expect(status?.restored).toBe(false);
        expect(restorationStatus.restorationMaxRadius(status!)).toBeGreaterThanOrEqual(500);
        expect(restorationStatus.evaluateAreaRestoration(world, plazaState, "bedroom")).toBeNull();

        // 2. entity-party-render.ts -> entity-layer.ts (zero-cycle, render-engine).
        expect(entityLayer.createPartyRenderPools).toBe(entityPartyRender.createPartyRenderPools);
        expect(entityLayer.applyPartyMemberRender).toBe(entityPartyRender.applyPartyMemberRender);

        const partySrc = readFileSync("src/render/entity-party-render.ts", "utf8");
        expect(partySrc).not.toMatch(/from\s+["']\.\/entity-layer["']/);
        expect(routeModule("/repo/src/render/entity-party-render.ts")).toBe("render-engine");
        expect(routeModule("/repo/src/render/entity-layer.ts")).toBe("render-engine");

        // 3. Strict individual file line budgets & global <= 415-line gate.
        expect(lineCount("src/render/restoration-math.ts")).toBeLessThan(315);
        expect(lineCount("src/render/restoration-status.ts")).toBeLessThan(130);
        expect(lineCount("src/render/entity-layer.ts")).toBeLessThan(320);
        expect(lineCount("src/render/entity-party-render.ts")).toBeLessThan(140);
        expect(lineCount("src/ui/credits.ts")).toBeLessThan(335);

        const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
        expect(allNonTypes.length).toBeGreaterThanOrEqual(538);
        for (const file of allNonTypes) {
          const lines = lineCount(file);
          expect(lines, `${file} must stay <= 415 lines (got ${lines})`).toBeLessThanOrEqual(415);
        }

        // 4. Zero any, zero non-const as casts, and <= 100 cols across all touched/new files.
        for (const file of [
          "src/ui/credits.ts",
          "src/render/restoration-math.ts",
          "src/render/restoration-status.ts",
          "src/render/entity-layer.ts",
          "src/render/entity-party-render.ts",
        ]) {
          const raw = readFileSync(file, "utf8");
          const codeOnly = stripComments(raw).replace(
            /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            '""',
          );
          expect(codeOnly, `${file} must have zero any / non-const as casts`).not.toMatch(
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
