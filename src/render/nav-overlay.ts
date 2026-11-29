import { Container, Graphics } from "pixi.js";
import type { Area, NavField, Point, State, World } from "../core";
import type { NavPathSnapshot } from "../shell/nav-steer";
import { computeDoorApproachCues, computePathwayVisuals } from "./exit-markers";
import { buildSignpost, drawPathwayGround, pathwaySignature } from "./nav-signposts";

const DOOR_CUE_MAX_ALPHA = 0.42;
const TIGHT_MARGIN = 12;
const FALSE_GAP_MIN_CLEARANCE = 8;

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
