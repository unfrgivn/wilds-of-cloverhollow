import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { paperShift } from "../../../src/view3d/stage-overlay";

const text = (path: string): string => readFileSync(path, "utf8");
const png = (path: string): { width: number; height: number; colorType: number | undefined } => {
  const bytes = readFileSync(path);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), colorType: bytes[25] };
};
const ASSETS = "ios/App/App/Assets.xcassets";
const OPAQUE_RGB = 2;

describe("launch art", () => {
  it("ships the app icon and launch pictures opaque and full size", () => {
    expect(png(`${ASSETS}/AppIcon.appiconset/AppIcon-512@2x.png`))
      .toEqual({ width: 1024, height: 1024, colorType: OPAQUE_RGB });
    const splash = png(`${ASSETS}/Splash.imageset/splash.png`);
    expect(splash).toEqual({ width: 2732, height: 2732, colorType: OPAQUE_RGB });
  });

  it("walks the loader and the waiting paper through one light strip of frames", () => {
    const strip = readFileSync("public/assets/ui/boot/walk.webp");
    const frames = Number(/const FRAMES = (\d+)/.exec(text("tools/art/wool-brand/bake.ts"))?.[1]);
    expect(text("tools/art/wool-brand/emblem.js")).toContain(`const WALK = ${frames};`);
    for (const page of ["index.html", "src/view3d/play.css"]) {
      expect(text(page)).toContain("/assets/ui/boot/walk.webp");
      expect(text(page)).toContain(`steps(${frames})`);
      expect(text(page)).toContain(`width: ${frames}00%`);
    }
    // An extended WebP keeps its canvas in the VP8X chunk; it is tagged like the launch picture.
    expect(strip.readUIntLE(24, 3) + 1).toBe((strip.readUIntLE(27, 3) + 1) * frames);
    expect(strip.includes("ICCP")).toBe(true);
    expect(strip.length).toBeLessThan(160 * 1024);
  });

  it("carries the launch picture's paper and emblem size on to the page", () => {
    const bake = text("tools/art/wool-brand/bake.ts");
    const plum = /const PLUM = "(#[0-9a-f]{6})"/.exec(bake)?.[1] ?? "missing";
    const share = Number(/const EMBLEM_SHARE = ([\d.]+)/.exec(bake)?.[1]);
    for (const page of ["index.html"]) {
      const html = text(page);
      expect(html).toContain(`name="theme-color" content="${plum}"`);
      expect(html).toContain(`width: ${Math.round(share * 100)}vmax`);
    }
    expect(text("capacitor.config.ts")).toContain(plum);
    expect(text("public/manifest.webmanifest")).toContain(`"background_color": "${plum}"`);
  });
});

describe("the paper between two places", () => {
  it("slides on from the left, covers, and leaves on the right", () => {
    const arriving = [0, 0.5, 1].map((alpha) => paperShift({ alpha, leaving: false }));
    const leaving = [1, 0.5, 0].map((alpha) => paperShift({ alpha, leaving: true }));
    expect(arriving).toEqual([-1, -0.5, 0]);
    expect(leaving).toEqual([0, 0.5, 1]);
  });
});
