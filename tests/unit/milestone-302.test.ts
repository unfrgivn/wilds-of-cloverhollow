import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

describe("Milestone 302: PR #55 Touch Hygiene, Prompt ARIA/Press & photo-flow Extraction", () => {
  it("hides .touch-stick-surface across all 19 overlay states including travel vignette", () => {
    const css = readFileSync("src/ui/touch-controls.css", "utf8");
    const expectedFlags = [
      'data-dialogue="open"',
      'data-battle="open"',
      'data-cutscene="open"',
      'data-playground="open"',
      'data-flute-wheel="open"',
      'data-arcade="open"',
      'data-arcade-game="comet"',
      'data-journal="open"',
      'data-title="open"',
      'data-defeat="open"',
      'data-shrine="open"',
      'data-decor="open"',
      'data-workbench="open"',
      'data-qa-console="open"',
      'data-credits="open"',
      'data-photo="on"',
      'data-vista="open"',
      'data-discovery="open"',
      'data-travel-vignette="open"',
    ] as const;

    expect(expectedFlags).toHaveLength(19);
    const surfaceHideBlock = css.match(
      /:root\[data-dialogue="open"\] \.touch-stick-surface[\s\S]*?\{[^}]*display:\s*none;[^}]*\}/,
    )?.[0];
    expect(surfaceHideBlock, "missing .touch-stick-surface display: none block").toBeDefined();

    for (const flag of expectedFlags) {
      expect(surfaceHideBlock, `missing :root[${flag}] .touch-stick-surface`).toContain(
        `:root[${flag}] .touch-stick-surface`,
      );
    }
  });

  it("syncs .sticker-prompt aria-label and provides reduced-motion-safe touch :active feedback",
    () => {
      const stickerTs = readFileSync("src/ui/sticker-prompts.ts", "utf8");
      expect(stickerTs).toContain('prompt.setAttribute("role", "button")');
      expect(stickerTs).toContain('prompt.setAttribute("aria-label", view.label)');
      expect(stickerTs).toContain('prompt.removeAttribute("aria-label")');

      const stickerCss = readFileSync("src/ui/sticker.css", "utf8");
      const activeIdx = stickerCss.indexOf(':root[data-touch="on"] .sticker-prompt:active {');
      expect(activeIdx).toBeGreaterThan(-1);
      const activeRule = stickerCss.slice(activeIdx, stickerCss.indexOf("}", activeIdx) + 1);
      expect(activeRule).toContain("filter: brightness(0.95);");
      expect(activeRule).toContain("transform: translate(-50%, calc(-100% - 43px)) scale(0.97);");

      const mediaPattern = new RegExp(
        "@media \\(prefers-reduced-motion: reduce\\)\\s*\\{[^}]*" +
          ':root\\[data-touch="on"\\] \\.sticker-prompt:active\\s*\\{[^}]*' +
          "transform:\\s*translate\\(-50%, calc\\(-100% - 45px\\)\\);[^}]*\\}\\s*\\}",
      );
      const mediaMatch = mediaPattern.exec(stickerCss);
      expect(mediaMatch, "missing prefers-reduced-motion flattening for prompt :active")
        .not.toBeNull();
      expect(mediaMatch?.index ?? -1).toBeGreaterThan(activeIdx);

      const rootReducedPattern = new RegExp(
        ':root\\[data-reduced-motion="on"\\]\\[data-touch="on"\\] \\.sticker-prompt:active' +
          "\\s*\\{\\s*transform:\\s*translate\\(-50%, calc\\(-100% - 45px\\)\\);\\s*\\}",
      );
      const rootReducedMatch = rootReducedPattern.exec(stickerCss);
      expect(rootReducedMatch, "missing data-reduced-motion flattening for prompt :active")
        .not.toBeNull();
      expect(rootReducedMatch?.index ?? -1).toBeGreaterThan(activeIdx);
    },
  );

  it("extracts src/shell/photo-flow.ts (<130 lines), slims src/main.ts (<830), & resets stick",
    () => {
      expect(lineCount("src/main.ts")).toBeLessThan(830);
      expect(lineCount("src/shell/photo-flow.ts")).toBeLessThan(130);

      const mainSrc = readFileSync("src/main.ts", "utf8");
      expect(mainSrc).toContain('import { createPhotoModeController } from "./shell/photo-flow"');
      expect(mainSrc).toContain("const photo = createPhotoModeController({");
      expect(mainSrc).toContain("photo.syncRender(gate, state.area)");
      const stickResetPattern = new RegExp(
        "if \\(!canOverworldSteer\\(overlayContext\\(\\)\\) \\|\\| fluteWheelView\\.visible " +
          "\\|\\| pg \\|\\| hasLevelUpNotice \\|\\|\\s*" +
          "areaLoader\\.isTravelVignetteActive\\(\\)\\) touch\\.resetStick\\(\\);",
      );
      expect(mainSrc).toMatch(stickResetPattern);

      const photoSrc = readFileSync("src/shell/photo-flow.ts", "utf8");
      expect(photoSrc).toContain("export function createPhotoModeController(");
      expect(photoSrc).toContain("createPhotoTouchBar(");
      expect(photoSrc).toContain("createPostcardSnapper(");
      expect(photoSrc).toContain("createPhotoWeatherCycler(");
      expect(photoSrc).toContain("createPhotoGridToggler(");
    },
  );
});
