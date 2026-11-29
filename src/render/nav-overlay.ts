import { Container, Graphics } from "pixi.js";
import type { Area, NavField, Point, State, World } from "../core";
import type { NavPathSnapshot } from "../shell/nav-steer";
import { computeExitMarkersWorld } from "./exit-markers";

const EXIT_UNLOCKED_BASE_ALPHA = 0.78;
const EXIT_LOCKED_BASE_ALPHA = 0.72;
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
  readonly debugLayer = new Container();
  private readonly exitCueGraphics = new Graphics();
  private readonly goalRingGraphics = new Graphics();
  private readonly heatmapGraphics = new Graphics();
  private readonly pathGraphics = new Graphics();
  private heatmapVisible = false;
  private cachedAreaId: string | null = null;
  private cachedField: NavField | null = null;

  constructor() {
    this.groundLayer.label = "nav-ground";
    this.groundLayer.addChild(this.exitCueGraphics, this.goalRingGraphics);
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

  clearArea(): void {
    this.exitCueGraphics.clear();
    this.goalRingGraphics.clear();
    this.heatmapGraphics.clear();
    this.pathGraphics.clear();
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
    const overworldOpen =
      area.id !== "harness" &&
      state.battle === null &&
      state.arcade === null &&
      state.dialogue === null &&
      state.transition === null &&
      !state.journalOpen &&
      state.finale === null &&
      state.cutscene === undefined &&
      !photoMode;

    this.renderExitCues(world, area, state, overworldOpen, reducedMotion);
    this.renderGoalRing(area, state, navSnapshot, overworldOpen, reducedMotion);
    this.renderDebug(area, state, field, navSnapshot);
  }

  private renderExitCues(
    world: World,
    area: Area,
    state: State,
    visible: boolean,
    reducedMotion: boolean,
  ): void {
    this.exitCueGraphics.clear();
    if (!visible || area.triggers.length === 0) return;

    const breath = reducedMotion ? 0 : Math.sin(state.tick * 0.08);
    const markers = computeExitMarkersWorld(area, world, state);

    for (const marker of markers) {
      const { x: cx, y: cy } = marker.centroid;
      if (marker.unlocked) {
        const alpha = Math.min(1, EXIT_UNLOCKED_BASE_ALPHA + marker.proximity * 0.22);
        const boost = marker.proximity * 2;
        const padRadius = 18 + boost + breath * 1.1;

        this.exitCueGraphics
          .circle(cx, cy, padRadius)
          .fill({ color: 0xfff4d6, alpha: alpha * (0.42 + marker.proximity * 0.14) });
        this.exitCueGraphics
          .circle(cx, cy, padRadius - 1.5)
          .stroke({ width: 3.2, color: 0xf4d37e, alpha: alpha * 0.92 });
        this.exitCueGraphics
          .circle(cx, cy, padRadius + 1.2)
          .stroke({ width: 1.8, color: 0x5a4332, alpha: alpha * 0.78 });

        const bob = reducedMotion ? 0 : breath * 2.5;
        const tipX = cx + marker.dirX * (5.5 + bob + marker.proximity * 1.5);
        const tipY = cy + marker.dirY * (5.5 + bob + marker.proximity * 1.5);
        const leftX = tipX - marker.dirX * 8.5 - marker.dirY * 6.5;
        const leftY = tipY - marker.dirY * 8.5 + marker.dirX * 6.5;
        const rightX = tipX - marker.dirX * 8.5 + marker.dirY * 6.5;
        const rightY = tipY - marker.dirY * 8.5 - marker.dirX * 6.5;

        this.exitCueGraphics
          .moveTo(leftX, leftY)
          .lineTo(tipX, tipY)
          .lineTo(rightX, rightY)
          .stroke({
            width: 5.2,
            color: 0x47321f,
            alpha: alpha * 0.92,
            cap: "round",
            join: "round",
          });
        this.exitCueGraphics
          .moveTo(leftX, leftY)
          .lineTo(tipX, tipY)
          .lineTo(rightX, rightY)
          .stroke({
            width: 2.6,
            color: 0xfff6dc,
            alpha,
            cap: "round",
            join: "round",
          });
      } else {
        const alpha = Math.min(0.92, EXIT_LOCKED_BASE_ALPHA + marker.proximity * 0.2);
        this.exitCueGraphics
          .circle(cx, cy, 16)
          .fill({ color: 0xd9cde8, alpha: alpha * 0.5 });
        this.exitCueGraphics
          .circle(cx, cy, 14.5)
          .stroke({ width: 2.2, color: 0xb8a6cf, alpha: alpha * 0.8 });
        this.exitCueGraphics
          .circle(cx, cy, 17.2)
          .stroke({ width: 1.8, color: 0x6f5947, alpha: alpha * 0.82 });
        // Closed lock shackle + body bar + keyhole dot.
        this.exitCueGraphics
          .moveTo(cx - 3.4, cy - 1.2)
          .lineTo(cx - 3.4, cy - 4.2)
          .quadraticCurveTo(cx, cy - 7.6, cx + 3.4, cy - 4.2)
          .lineTo(cx + 3.4, cy - 1.2)
          .stroke({ width: 1.8, color: 0x6f5947, alpha, cap: "round", join: "round" });
        this.exitCueGraphics
          .roundRect(cx - 5, cy - 1.4, 10, 7.6, 2)
          .fill({ color: 0x6f5947, alpha: alpha * 0.92 });
        this.exitCueGraphics
          .circle(cx, cy + 2.4, 1.35)
          .fill({ color: 0xfaf3e1, alpha });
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
