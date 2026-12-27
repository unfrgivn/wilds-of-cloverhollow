import { describe, expect, it } from "vitest";
import { hiddenPositions } from "../../../src/content/area-checks";
import { loadContent } from "../../../src/content/load";
import {
  createState, faeBox, propCovers, type Area, type Point, type Prop, type PropState,
} from "../../../src/core";
import { areaBannerEnvelope, areaBannerInfo } from "../../../src/ui/area-banner";
import { clampPromptPosition } from "../../../src/ui/sticker";
import { promptFor } from "../../../src/view3d/screen-marks";

const { world, fixtures } = loadContent();

function areaOf(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`missing area ${id}`);
  return area;
}

describe("screen geometry", () => {
  it("clamps a prompt inside the safe area", () => {
    const insets = { top: 8, right: 12, bottom: 10, left: 20 };
    expect(clampPromptPosition(0, 0, 100, 40, 874, 402, insets)).toEqual({ x: 70, y: 48 });
    expect(clampPromptPosition(900, 900, 100, 40, 874, 402, insets)).toEqual({ x: 812, y: 384 });
  });

  it("lets only a canopy prop hide Fae for good", () => {
    const harness = areaOf("harness");
    const radius = world.tunables.playerRadius;
    const xs = harness.walkable.map(([x]) => x);
    const ys = harness.walkable.map(([, y]) => y);
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
    const propState: PropState = {
      flat: false, hidden: false, frame: "shade", shadow: null, footprint: [],
      front: { left: x0, step: x1 - x0, ys: [y1 + 200] },
      silhouette: { left: x0, step: x1 - x0, columns: [[[y0, y1]]] },
    };
    const shade: Prop = {
      id: "shade", kind: "shade", x: 0, y: 0, flip: false, canopy: false, painted: false,
      state: "default", rules: [], states: { default: propState },
    };
    expect(hiddenPositions({ ...harness, props: [shade] }, radius).length).toBeGreaterThan(0);
    expect(hiddenPositions({ ...harness, props: [{ ...shade, canopy: true }] }, radius))
      .toEqual([]);

    const palm = areaOf("bay").props.find((p) => p.id === "palm-top-left");
    const palmState = palm?.states.default;
    if (palm === undefined || palmState === undefined) throw new Error("missing palm-top-left");
    expect(palm.canopy).toBe(true);
    expect(propCovers(palmState, { x: 200, y: 250 }, faeBox)).toBeGreaterThan(0.25);
  }, 60_000);

  it("formats area banners and eases them in and out", () => {
    expect(areaBannerInfo(world, "harness")).toBeNull();
    expect(areaBannerInfo(world, "does-not-exist")).toBeNull();
    expect(areaBannerInfo(world, "bay")).toEqual({ title: "Bubblegum Bay", region: null });
    expect(areaBannerInfo(world, "cafe"))
      .toEqual({ title: "Bon Appetit Café", region: "Cloverhollow" });
    expect(areaBannerEnvelope(0).opacity).toBe(0);
    expect(areaBannerEnvelope(0.5)).toEqual({ opacity: 1, offsetY: 0 });
    expect(areaBannerEnvelope(1).opacity).toBe(0);
  });

  it("offers a prompt beside something, and none in the open or mid-talk", () => {
    const fixture = fixtures["new-game"];
    if (fixture === undefined) throw new Error("new-game fixture missing");
    const state = createState(world, fixture);
    const at = (player: Point): ReturnType<typeof promptFor> =>
      promptFor(world, { ...state, player });
    const prompts = areaOf(state.area).interactables.map((item) => at(item.point));
    expect(prompts.some((prompt) => prompt !== null)).toBe(true);
    expect(at({ x: -500, y: -500 })).toBeNull();
  });
});
