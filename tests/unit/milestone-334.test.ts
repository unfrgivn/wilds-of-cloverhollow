import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as areaParsers from "../../src/content/area-parsers";
import * as contentLoad from "../../src/content/load";
import * as worldParsers from "../../src/content/world-parsers";
import * as shellAssets from "../../src/shell/assets";
import * as assetsPortraits from "../../src/shell/assets-portraits";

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

describe(
  "Milestone 334: 100% WCAG 1.1.1 Structural Closure & assets-portraits / world-parsers Splits",
  () => {
    it("enforces 100% WCAG 1.1.1 structural accessibility across src/ui/ and src/dev/", () => {
      const uiFiles = listTsFiles("src/ui");
      const devFiles = listTsFiles("src/dev");
      const allFiles = [...uiFiles, ...devFiles];
      expect(allFiles.length).toBeGreaterThan(100);

      const missingButtonType: string[] = [];
      const missingSvgA11y: string[] = [];
      const missingImgAlt: string[] = [];
      let buttonCount = 0;
      let svgCount = 0;
      let imgCount = 0;

      for (const file of allFiles) {
        const src = readFileSync(file, "utf8");

        // Every created <button> sets explicit type="button".
        const btnDeclRe = new RegExp(
          "(?:const|let)\\s+(\\w+)\\s*=\\s*" +
            "(?:document\\.createElement|element|hiddenEl)\\(\\s*[\"']button[\"']",
          "g",
        );
        for (const match of src.matchAll(btnDeclRe)) {
          const name = match[1];
          if (name === undefined || match.index === undefined) continue;
          buttonCount += 1;
          const line = src.slice(0, match.index).split("\n").length;
          const hasType = new RegExp(
            `\\b${name}\\.type\\s*=\\s*["']button["']|` +
              `setAttribute\\(\\s*${name}\\s*,\\s*["']type["']\\s*,\\s*["']button["']`,
          ).test(src);
          if (!hasType) missingButtonType.push(`${file}:${line} ${name}`);
        }
        const btnAllRe = /(?:document\.createElement|element|hiddenEl)\(\s*["']button["']/g;
        for (const match of src.matchAll(btnAllRe)) {
          if (match.index === undefined) continue;
          const lineStart = src.lastIndexOf("\n", match.index) + 1;
          const lineEnd = src.indexOf("\n", match.index);
          const lineText = src.slice(lineStart, lineEnd === -1 ? src.length : lineEnd);
          if (/(?:const|let)\s+\w+\s*=/.test(lineText)) continue;
          buttonCount += 1;
          const line = src.slice(0, match.index).split("\n").length;
          const assignMatch = lineText.match(/^\s*(\w+)\s*=\s*document\.createElement/);
          const assignTarget = assignMatch?.[1];
          const ok =
            /type:\s*["']button["']/.test(lineText) ||
            (assignTarget !== undefined &&
              new RegExp(`\\b${assignTarget}\\.type\\s*=\\s*["']button["']`).test(
                src.slice(match.index, match.index + 300),
              ));
          if (!ok) missingButtonType.push(`${file}:${line} unnamed button`);
        }

        // Every created <svg> carries aria-hidden, aria-label, or role.
        const svgDeclRe = new RegExp(
          "(?:const|let)\\s+(\\w+)\\s*=\\s*" +
            "(?:document\\.createElementNS\\([^,]+,\\s*|svgElement\\(\\s*)[\"']svg[\"']",
          "g",
        );
        for (const match of src.matchAll(svgDeclRe)) {
          const name = match[1];
          if (name === undefined || match.index === undefined) continue;
          svgCount += 1;
          const line = src.slice(0, match.index).split("\n").length;
          const hasA11y = new RegExp(
            `(?:\\b${name}\\.setAttribute\\(\\s*|setAttribute\\(\\s*${name}\\s*,\\s*)` +
              `["'](?:aria-hidden|aria-label|role)["']|` +
              `(?:attrs|setAttrs)\\(\\s*${name}\\s*,\\s*\\{[^}]*(?:aria-hidden|aria-label|role)`,
          ).test(src);
          if (!hasA11y) missingSvgA11y.push(`${file}:${line} ${name}`);
        }
        for (const match of src.matchAll(/<svg\b([^>]*)>/g)) {
          svgCount += 1;
          const attrsText = match[1] ?? "";
          if (!/\b(?:aria-hidden|aria-label|role)\s*=/.test(attrsText)) {
            const line = src.slice(0, match.index ?? 0).split("\n").length;
            missingSvgA11y.push(`${file}:${line} inline <svg>`);
          }
        }

        // Every created <img> carries alt or aria-hidden.
        const imgDeclRe =
          /(?:const|let)\s+(\w+)\s*=\s*(?:document\.createElement|element)\(\s*["']img["']/g;
        for (const match of src.matchAll(imgDeclRe)) {
          const name = match[1];
          if (name === undefined || match.index === undefined) continue;
          imgCount += 1;
          const line = src.slice(0, match.index).split("\n").length;
          const hasAlt = new RegExp(
            `\\b${name}\\.alt\\s*=|` +
              `(?:\\b${name}\\.setAttribute\\(\\s*|setAttribute\\(\\s*${name}\\s*,\\s*)` +
              `["'](?:alt|aria-hidden)["']`,
          ).test(src);
          if (!hasAlt) missingImgAlt.push(`${file}:${line} ${name}`);
        }
      }

      expect(buttonCount).toBeGreaterThan(70);
      expect(svgCount).toBeGreaterThan(70);
      expect(imgCount).toBeGreaterThanOrEqual(5);
      expect(missingButtonType).toEqual([]);
      expect(missingSvgA11y).toEqual([]);
      expect(missingImgAlt).toEqual([]);

      // Every aria-labelledby / aria-describedby ID resolves to a matching id in src/ui/.
      const definedIds = new Set<string>();
      const referencedIds: { file: string; attr: string; id: string }[] = [];
      for (const file of uiFiles) {
        const src = readFileSync(file, "utf8");
        const idRe = new RegExp(
          "\\.id\\s*=\\s*[\"']([a-zA-Z0-9_-]+)[\"']|" +
            "setAttribute\\([^,]+,\\s*[\"']id[\"']\\s*,\\s*[\"']([a-zA-Z0-9_-]+)[\"']|" +
            'id="([a-zA-Z0-9_-]+)"',
          "g",
        );
        for (const match of src.matchAll(idRe)) {
          const id = match[1] ?? match[2] ?? match[3];
          if (id !== undefined) definedIds.add(id);
        }
        const refRe =
          /(aria-labelledby|aria-describedby)["']?\s*(?:,|\s*=)\s*["']([a-zA-Z0-9_\s-]+)["']/g;
        for (const match of src.matchAll(refRe)) {
          const attr = match[1];
          const raw = match[2];
          if (attr === undefined || raw === undefined) continue;
          for (const id of raw.trim().split(/\s+/)) referencedIds.push({ file, attr, id });
        }
      }
      expect(referencedIds.length).toBeGreaterThanOrEqual(5);
      const unresolved = referencedIds.filter((ref) => !definedIds.has(ref.id));
      expect(unresolved).toEqual([]);

      // Explicit regression checks for the 3 closed elements.
      const battleChecksSrc = readFileSync("src/ui/battle-checks.ts", "utf8");
      expect(battleChecksSrc).toContain('traceSvg.setAttribute("aria-hidden", "true");');
      const fishArtSrc = readFileSync("src/ui/fish-art.ts", "utf8");
      expect(fishArtSrc).toContain('fishIcon.setAttribute("aria-hidden", "true");');
      const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
      expect(postcardsSrc).toContain(
        'lbImg.className = "journal-lightbox-img"; lbImg.alt = ""; lbImg.draggable = false;',
      );
      expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThanOrEqual(345);
    });

    it("re-exports assets-portraits & world-parsers identically with zero cycles", () => {
      // Reference-identical re-exports: assets-portraits.ts -> assets.ts.
      expect(shellAssets.createAtlasPortraitStore).toBe(assetsPortraits.createAtlasPortraitStore);
      expect(shellAssets.encoreBossAtlases).toBe(assetsPortraits.encoreBossAtlases);

      // Reference-identical re-exports: world-parsers.ts -> area-parsers.ts -> load.ts.
      expect(areaParsers.parseTunables).toBe(worldParsers.parseTunables);
      expect(areaParsers.parseLands).toBe(worldParsers.parseLands);
      expect(areaParsers.parseFixture).toBe(worldParsers.parseFixture);
      expect(areaParsers.parseGroundManifest).toBe(worldParsers.parseGroundManifest);
      expect(areaParsers.parseMapCentres).toBe(worldParsers.parseMapCentres);
      expect(areaParsers.parseCharacters).toBe(worldParsers.parseCharacters);
      expect(areaParsers.completeSurfaceMaps).toBe(worldParsers.completeSurfaceMaps);

      expect(contentLoad.parseTunables).toBe(worldParsers.parseTunables);
      expect(contentLoad.parseLands).toBe(worldParsers.parseLands);
      expect(contentLoad.parseFixture).toBe(worldParsers.parseFixture);
      expect(contentLoad.parseGroundManifest).toBe(worldParsers.parseGroundManifest);
      expect(contentLoad.parseMapCentres).toBe(worldParsers.parseMapCentres);
      expect(contentLoad.parseCharacters).toBe(worldParsers.parseCharacters);
      expect(contentLoad.completeSurfaceMaps).toBe(worldParsers.completeSurfaceMaps);

      // Pure helper behavior sanity check.
      const { world } = contentLoad.loadContent();
      const firstCritter = Object.values(world.critters)[0];
      expect(firstCritter).toBeDefined();
      if (firstCritter !== undefined) {
        expect(
          assetsPortraits.encoreBossAtlases(world, [firstCritter.id, firstCritter.id, "missing"]),
        ).toEqual([firstCritter.atlas]);
      }

      // Zero circular imports.
      const portraitsSrc = readFileSync("src/shell/assets-portraits.ts", "utf8");
      expect(portraitsSrc).not.toMatch(/from\s+["']\.\/assets["']/);
      const worldParsersSrc = readFileSync("src/content/world-parsers.ts", "utf8");
      expect(worldParsersSrc).not.toMatch(/from\s+["']\.\/area-parsers["']/);
      expect(worldParsersSrc).not.toMatch(/from\s+["']\.\/load["']/);

      // Strict line budgets.
      expect(lineCount("src/shell/assets.ts")).toBeLessThan(430);
      expect(lineCount("src/shell/assets-portraits.ts")).toBeLessThan(230);
      expect(lineCount("src/content/area-parsers.ts")).toBeLessThan(400);
      expect(lineCount("src/content/world-parsers.ts")).toBeLessThan(270);

      for (const file of [...listTsFiles("src/shell"), ...listTsFiles("src/content")]) {
        const lines = lineCount(file);
        expect(
          lines,
          `${file} must stay strictly < 560 lines (got ${lines})`,
        ).toBeLessThan(560);
      }
    });
  },
);
