import { Container, Graphics, Text } from "pixi.js";
import type { Area, NavField, Point, State, World } from "../core";
import type { NavPathSnapshot } from "../shell/nav-steer";
import {
  computeDoorApproachCues,
  computePathwayVisuals,
  isExitUnlocked,
  isPathwayExit,
  type PathwayBiome,
  type PathwayVisual,
} from "./exit-markers";

const DOOR_CUE_MAX_ALPHA = 0.42;
const TIGHT_MARGIN = 12;
const FALSE_GAP_MIN_CLEARANCE = 8;

type BiomeTrailPalette = {
  outerWash: number;
  innerWash: number;
  stoneFill: number;
  stoneHi: number;
  stoneShade: number;
  grass: number;
};

const BIOME_PALETTES: Readonly<Record<PathwayBiome, BiomeTrailPalette>> = {
  meadow: {
    outerWash: 0xd2b783,
    innerWash: 0xc2a26b,
    stoneFill: 0xd7c5a5,
    stoneHi: 0xe8dbc2,
    stoneShade: 0x9b8668,
    grass: 0x769959,
  },
  coast: {
    outerWash: 0xe7d2a4,
    innerWash: 0xd4b782,
    stoneFill: 0xdfd0b4,
    stoneHi: 0xefe4cf,
    stoneShade: 0xa48f70,
    grass: 0x89a168,
  },
  mountain: {
    outerWash: 0xc0b8a0,
    innerWash: 0xaba189,
    stoneFill: 0xd2c9b6,
    stoneHi: 0xe4ddd0,
    stoneShade: 0x857b6a,
    grass: 0x648353,
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function organicOval(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotation: number,
  seed: number,
  wobble = 0.08,
): number[] {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const steps = 12;
  const pts: number[] = [];
  for (let i = 0; i < steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    const wave =
      1 + Math.sin(theta * 3 + seed) * wobble + Math.cos(theta * 2 - seed) * wobble * 0.6;
    const lx = Math.cos(theta) * rx * wave;
    const ly = Math.sin(theta) * ry * wave;
    pts.push(cx + lx * cos - ly * sin, cy + lx * sin + ly * cos);
  }
  return pts;
}

function drawPathwayGround(graphics: Graphics, pathways: readonly PathwayVisual[]): void {
  graphics.clear();
  for (let pIdx = 0; pIdx < pathways.length; pIdx += 1) {
    const pathway = pathways[pIdx];
    if (pathway === undefined || pathway.stones.length === 0) continue;
    const palette = BIOME_PALETTES[pathway.biome];
    const washScale = pathway.unlocked ? 1 : 0.8;
    const trailAngle = Math.atan2(pathway.dirY, pathway.dirX);

    // Layered soft watercolor earth/sand/stone wash beneath the stepping-stone spur.
    for (let i = 0; i < pathway.stones.length; i += 1) {
      const stone = pathway.stones[i];
      if (stone === undefined) continue;
      const seed = pIdx * 13 + i * 3.7;
      graphics
        .poly(organicOval(stone.x, stone.y, 26, 17.5, trailAngle, seed, 0.1), true)
        .fill({ color: palette.outerWash, alpha: 0.14 * washScale });
      graphics
        .poly(organicOval(stone.x, stone.y, 17.5, 11.8, trailAngle, seed + 1.2, 0.09), true)
        .fill({ color: palette.innerWash, alpha: 0.2 * washScale });
    }

    // Individual hand-inked stepping stones with underside shadow and warm highlight.
    const fill = pathway.unlocked ? palette.stoneFill : 0xe4dce8;
    const shade = pathway.unlocked ? palette.stoneShade : 0x9b8da3;
    const hi = pathway.unlocked ? palette.stoneHi : 0xf1ebf4;
    for (let i = 0; i < pathway.stones.length; i += 1) {
      const stone = pathway.stones[i];
      if (stone === undefined) continue;
      const seed = pIdx * 19 + i * 5.3;
      graphics
        .poly(
          organicOval(
            stone.x,
            stone.y + 2.3,
            stone.rx * 1.02,
            stone.ry * 0.96,
            stone.rotation,
            seed,
          ),
          true,
        )
        .fill({ color: shade, alpha: 0.42 });
      const body = organicOval(stone.x, stone.y, stone.rx, stone.ry, stone.rotation, seed);
      graphics.poly(body, true).fill({ color: fill, alpha: 0.88 });
      graphics
        .poly(
          organicOval(
            stone.x - 1.5,
            stone.y - 1.2,
            stone.rx * 0.56,
            stone.ry * 0.48,
            stone.rotation,
            seed + 0.7,
            0.05,
          ),
          true,
        )
        .fill({ color: hi, alpha: 0.4 });
      graphics.poly(body, true).stroke({ width: 1.65, color: 0x553e2d, alpha: 0.62 });
    }
  }
}

function arrowBoardPoints(
  halfW: number,
  halfH: number,
  tipLen: number,
  pointsLeft: boolean,
): number[] {
  if (pointsLeft) {
    return [
      -halfW, 0,
      -halfW + tipLen, -halfH,
      halfW, -halfH,
      halfW, halfH,
      -halfW + tipLen, halfH,
    ];
  }
  return [
    -halfW, -halfH,
    halfW - tipLen, -halfH,
    halfW, 0,
    halfW - tipLen, halfH,
    -halfW, halfH,
  ];
}

function buildSignpost(pathway: PathwayVisual): Container {
  const root = new Container();
  root.label = `pathway-sign-${pathway.id}`;
  root.position.set(pathway.signPos.x, pathway.signPos.y);

  const palette = BIOME_PALETTES[pathway.biome];
  const postGfx = new Graphics();

  // Soft watercolor ground shadow beneath the wooden post.
  postGfx.ellipse(0, 1.5, 14, 5).fill({ color: 0x47321f, alpha: 0.16 });

  // Tapered cedar wooden post with warm left highlight and right shade.
  const postBody = [-4.6, 1.5, -3.5, -40, 3.5, -40, 4.6, 1.5];
  postGfx.poly(postBody, true).fill({ color: 0xa67a50 });
  postGfx.ellipse(0, -40, 3.5, 1.7).fill({ color: 0xbd9063 });
  postGfx
    .poly([-4.3, 1.0, -3.3, -39.5, -0.7, -39.5, -1.1, 1.0], true)
    .fill({ color: 0xc69b6f, alpha: 0.65 });
  postGfx
    .poly([1.4, 1.0, 1.0, -39.5, 3.3, -39.5, 4.3, 1.0], true)
    .fill({ color: 0x7b5636, alpha: 0.74 });
  postGfx
    .moveTo(-0.4, -36)
    .lineTo(-0.9, -4)
    .stroke({ width: 0.85, color: 0x6b4a2e, alpha: 0.36 });
  postGfx.poly(postBody, true).stroke({ width: 1.5, color: 0x47321f, alpha: 0.9, join: "round" });
  postGfx.ellipse(0, -40, 3.5, 1.7).stroke({ width: 1.3, color: 0x47321f, alpha: 0.85 });

  // Tiny hand-inked grass tufts hugging the post base.
  const tufts: readonly (readonly number[])[] = [
    [-8.5, 2.0, -10.5, -4.0, -5.2, 1.8],
    [-4.8, 2.6, -5.6, -5.0, -1.6, 2.3],
    [4.4, 2.3, 7.6, -4.4, 8.8, 2.0],
  ];
  for (const blade of tufts) {
    postGfx
      .poly([...blade], true)
      .fill({ color: palette.grass, alpha: 0.88 })
      .stroke({ width: 0.95, color: 0x47321f, alpha: 0.56, join: "round" });
  }
  root.addChild(postGfx);

  // Pointed wooden arrow plank angled gently along the pathway direction.
  const board = new Container();
  board.position.set(0, -27);
  const pointsLeft = pathway.dirX < 0;
  board.rotation = (pointsLeft ? -1 : 1) * clamp(pathway.dirY * 0.12, -0.14, 0.14);

  const labelText = new Text({
    text: pathway.label,
    style: {
      fontFamily: "Nunito, Trebuchet MS, sans-serif",
      fontSize: 11,
      fontWeight: "800",
      fill: pathway.unlocked ? 0x47321f : 0x5c5064,
    },
    resolution: 2,
  });

  const tipLen = 11;
  const halfH = 10;
  const bodyW = Math.max(58, Math.ceil(labelText.width) + 22);
  const halfW = (bodyW + tipLen) / 2;
  const plankFill = pathway.unlocked ? 0xdab683 : 0xc9bdd0;
  const plankHi = pathway.unlocked ? 0xe9cc9f : 0xdcd3e2;
  const plankShade = pathway.unlocked ? 0xb9905c : 0xa99cb3;

  const boardGfx = new Graphics();
  const shadowPts = arrowBoardPoints(halfW, halfH, tipLen, pointsLeft).map((v, idx) =>
    idx % 2 === 0 ? v + 0.8 : v + 2.0,
  );
  boardGfx.poly(shadowPts, true).fill({ color: 0x47321f, alpha: 0.18 });

  const pts = arrowBoardPoints(halfW, halfH, tipLen, pointsLeft);
  boardGfx.poly(pts, true).fill({ color: plankFill, alpha: 0.98 });

  // Soft upper bevel highlight and lower bevel shade for hand-painted wood thickness.
  const bevelLeft = pointsLeft ? -halfW + tipLen + 1 : -halfW + 1.5;
  const bevelRight = pointsLeft ? halfW - 1.5 : halfW - tipLen - 1;
  boardGfx
    .moveTo(bevelLeft, -halfH + 1.6)
    .lineTo(bevelRight, -halfH + 1.6)
    .stroke({ width: 1.6, color: plankHi, alpha: 0.65 });
  boardGfx
    .moveTo(bevelLeft, halfH - 1.6)
    .lineTo(bevelRight, halfH - 1.6)
    .stroke({ width: 1.6, color: plankShade, alpha: 0.6 });

  boardGfx.poly(pts, true).stroke({ width: 1.5, color: 0x47321f, alpha: 0.9, join: "round" });

  // Two tiny hand-inked nail dots near the blunt end of the plank.
  const nailX = pointsLeft ? halfW - 5.2 : -halfW + 5.2;
  boardGfx.circle(nailX, -4.2, 1.15).fill({ color: 0x47321f, alpha: 0.72 });
  boardGfx.circle(nailX, 4.2, 1.15).fill({ color: 0x47321f, alpha: 0.72 });

  const textX = pointsLeft ? (tipLen - 8) / 2 : (8 - tipLen) / 2;
  labelText.anchor.set(0.5, 0.5);
  labelText.position.set(textX, -0.5);

  board.addChild(boardGfx, labelText);
  root.addChild(board);
  return root;
}

function pathwaySignature(area: Area, world: World, state: State): string {
  let sig = area.id;
  for (const trigger of area.triggers) {
    if (!isPathwayExit(area.id, trigger.id)) continue;
    sig += `|${trigger.id}:${isExitUnlocked(trigger, world, state) ? "1" : "0"}`;
  }
  return sig;
}

function drawHeatmap(graphics: Graphics, field: NavField): void {
  graphics.clear();
  const { cols, rows, cellSize, radius, clearance, reachable } = field;
  const half = cellSize * 0.5;
  const comfortable: Point[] = [];
  const tight: Point[] = [];
  const falseGap: Point[] = [];
  const unreachable: Point[] = [];

  for (let gy = 0; gy < rows; gy += 1) {
    const wy = gy * cellSize - half;
    const rowOffset = gy * cols;
    for (let gx = 0; gx < cols; gx += 1) {
      const idx = rowOffset + gx;
      const c = clearance[idx] ?? -Infinity;
      const wx = gx * cellSize - half;
      if (c >= radius) {
        if (reachable[idx] === 0) unreachable.push({ x: wx, y: wy });
        else if (c >= radius + TIGHT_MARGIN) comfortable.push({ x: wx, y: wy });
        else tight.push({ x: wx, y: wy });
      } else if (c > FALSE_GAP_MIN_CLEARANCE) {
        falseGap.push({ x: wx, y: wy });
      }
    }
  }

  const paintBucket = (cells: readonly Point[], color: number, alpha: number): void => {
    if (cells.length === 0) return;
    for (const cell of cells) graphics.rect(cell.x, cell.y, cellSize, cellSize);
    graphics.fill({ color, alpha });
  };

  paintBucket(comfortable, 0x4caf50, 0.18);
  paintBucket(tight, 0xffb300, 0.36);
  paintBucket(falseGap, 0xe53935, 0.44);
  paintBucket(unreachable, 0x8e24aa, 0.5);
}

export class NavOverlayController {
  readonly groundLayer = new Container();
  readonly signLayer = new Container();
  readonly debugLayer = new Container();
  private readonly pathwayGroundGraphics = new Graphics();
  private readonly doorCueGraphics = new Graphics();
  private readonly goalRingGraphics = new Graphics();
  private readonly heatmapGraphics = new Graphics();
  private readonly pathGraphics = new Graphics();
  private heatmapVisible = false;
  private cachedPathwayKey: string | null = null;
  private cachedAreaId: string | null = null;
  private cachedField: NavField | null = null;

  constructor() {
    this.groundLayer.label = "nav-ground";
    this.groundLayer.addChild(
      this.pathwayGroundGraphics,
      this.doorCueGraphics,
      this.goalRingGraphics,
    );
    this.signLayer.label = "nav-signs";
    this.debugLayer.label = "nav-debug";
    this.debugLayer.visible = false;
    this.debugLayer.addChild(this.heatmapGraphics, this.pathGraphics);
  }

  setHeatmapVisible(visible: boolean): boolean {
    this.heatmapVisible = visible;
    this.debugLayer.visible = visible;
    if (!visible) this.pathGraphics.clear();
    return this.heatmapVisible;
  }

  isHeatmapVisible(): boolean {
    return this.heatmapVisible;
  }

  private clearSignposts(): void {
    for (const child of this.signLayer.removeChildren()) {
      child.destroy({ children: true });
    }
  }

  clearArea(): void {
    this.pathwayGroundGraphics.clear();
    this.doorCueGraphics.clear();
    this.goalRingGraphics.clear();
    this.heatmapGraphics.clear();
    this.pathGraphics.clear();
    this.clearSignposts();
    this.cachedPathwayKey = null;
    this.cachedAreaId = null;
    this.cachedField = null;
  }

  render(
    world: World,
    area: Area,
    state: State,
    field: NavField | null,
    navSnapshot: NavPathSnapshot | null,
    photoMode: boolean,
    reducedMotion: boolean,
  ): void {
    const sceneryVisible =
      area.id !== "harness" &&
      state.battle === null &&
      state.arcade === null &&
      state.finale === null;
    const overworldOpen =
      sceneryVisible &&
      state.dialogue === null &&
      state.transition === null &&
      !state.journalOpen &&
      state.cutscene === undefined &&
      !photoMode;

    this.syncPathwayScenery(world, area, state, sceneryVisible);
    this.renderDoorCues(area, state, overworldOpen, reducedMotion);
    this.renderGoalRing(area, state, navSnapshot, overworldOpen, reducedMotion);
    this.renderDebug(area, state, field, navSnapshot);
  }

  private syncPathwayScenery(world: World, area: Area, state: State, visible: boolean): void {
    this.pathwayGroundGraphics.visible = visible;
    this.signLayer.visible = visible;
    if (!visible) return;

    const key = pathwaySignature(area, world, state);
    if (key === this.cachedPathwayKey) return;
    this.cachedPathwayKey = key;

    this.clearSignposts();
    const pathways = computePathwayVisuals(area, world, state);
    drawPathwayGround(this.pathwayGroundGraphics, pathways);
    for (const pathway of pathways) {
      this.signLayer.addChild(buildSignpost(pathway));
    }
  }

  private renderDoorCues(
    area: Area,
    state: State,
    visible: boolean,
    reducedMotion: boolean,
  ): void {
    this.doorCueGraphics.clear();
    if (!visible || area.triggers.length === 0) return;

    const breath = reducedMotion ? 0 : Math.sin(state.tick * 0.08);
    const pulse = reducedMotion ? 1 : 0.85 + 0.15 * breath;
    const cues = computeDoorApproachCues(area, state);

    for (const cue of cues) {
      const alpha = DOOR_CUE_MAX_ALPHA * cue.proximity * pulse;
      if (alpha <= 0.005) continue;

      const { x: cx, y: cy } = cue.centroid;
      this.doorCueGraphics
        .circle(cx, cy, 17 + breath * 1.8)
        .stroke({ width: 3.5, color: 0xfff4d6, alpha: alpha * 0.55 });
      this.doorCueGraphics
        .circle(cx, cy, 13.5 + breath * 1.2)
        .stroke({ width: 1.8, color: 0xf4d37e, alpha });

      if (cue.distance > 1) {
        const ux = (cx - state.player.x) / cue.distance;
        const uy = (cy - state.player.y) / cue.distance;
        const bob = reducedMotion ? 0 : breath * 2.2;
        const tipX = cx + ux * (4 + bob);
        const tipY = cy + uy * (4 + bob);
        const leftX = tipX - ux * 6.5 - uy * 5;
        const leftY = tipY - uy * 6.5 + ux * 5;
        const rightX = tipX - ux * 6.5 + uy * 5;
        const rightY = tipY - uy * 6.5 - ux * 5;
        this.doorCueGraphics
          .moveTo(leftX, leftY)
          .lineTo(tipX, tipY)
          .lineTo(rightX, rightY)
          .stroke({
            width: 2,
            color: 0xfff6dc,
            alpha: Math.min(DOOR_CUE_MAX_ALPHA, alpha),
            cap: "round",
            join: "round",
          });
      }
    }
  }

  private renderGoalRing(
    area: Area,
    state: State,
    navSnapshot: NavPathSnapshot | null,
    visible: boolean,
    reducedMotion: boolean,
  ): void {
    this.goalRingGraphics.clear();
    if (!visible || navSnapshot === null || navSnapshot.area !== area.id) return;

    const { x, y } = navSnapshot.goal;
    const pulse = reducedMotion ? 0 : Math.sin(state.tick * 0.14);
    this.goalRingGraphics
      .circle(x, y, 13 + pulse * 1.4)
      .fill({ color: 0xf4d37e, alpha: 0.2 });
    this.goalRingGraphics
      .circle(x, y, 15.5 + pulse * 2)
      .stroke({ width: 2.5, color: 0xf4d37e, alpha: 0.85 });
    this.goalRingGraphics
      .circle(x, y, 9.5 - pulse * 0.8)
      .stroke({ width: 1.75, color: 0x5a4332, alpha: 0.72 });
    this.goalRingGraphics
      .circle(x, y, 2.2)
      .fill({ color: 0x5a4332, alpha: 0.65 });
  }

  private renderDebug(
    area: Area,
    state: State,
    field: NavField | null,
    navSnapshot: NavPathSnapshot | null,
  ): void {
    const showDebug = this.heatmapVisible && state.battle === null && state.arcade === null;
    this.debugLayer.visible = showDebug;
    if (!showDebug) return;

    if (field !== this.cachedField || area.id !== this.cachedAreaId) {
      if (field === null) this.heatmapGraphics.clear();
      else drawHeatmap(this.heatmapGraphics, field);
      this.cachedField = field;
      this.cachedAreaId = area.id;
    }

    this.pathGraphics.clear();
    if (
      navSnapshot !== null &&
      navSnapshot.area === area.id &&
      navSnapshot.waypoints.length > 0
    ) {
      this.pathGraphics.moveTo(state.player.x, state.player.y);
      for (const wp of navSnapshot.waypoints) {
        this.pathGraphics.lineTo(wp.x, wp.y);
      }
      this.pathGraphics.stroke({ width: 3, color: 0x26c6da, alpha: 0.9, cap: "round" });
      for (const wp of navSnapshot.waypoints) {
        this.pathGraphics.circle(wp.x, wp.y, 4);
      }
      this.pathGraphics.fill({ color: 0x26c6da, alpha: 0.9 });
    }
  }
}
