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
  it("ships the app icon and launch pictures opaque and at Apple's sizes", () => {
    expect(png(`${ASSETS}/AppIcon.appiconset/AppIcon-512@2x.png`))
      .toEqual({ width: 1024, height: 1024, colorType: OPAQUE_RGB });
    for (const end of ["", "-1", "-2"]) {
      expect(png(`${ASSETS}/Splash.imageset/splash-2732x2732${end}.png`))
        .toEqual({ width: 2732, height: 2732, colorType: OPAQUE_RGB });
    }
  });

  it("carries the launch picture's paper and clover size on to the page", () => {
    const bake = text("tools/art/wool-brand/bake.ts");
    const plum = /const PLUM = "(#[0-9a-f]{6})"/.exec(bake)?.[1] ?? "missing";
    const share = Number(/const CLOVER_SHARE = ([\d.]+)/.exec(bake)?.[1]);
    for (const page of ["index.html", "classic.html"]) {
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
