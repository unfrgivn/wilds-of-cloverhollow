import type { Point } from "../core";
import type { OverworldHealParticle } from "./overworld-affection-vfx";

export type OverworldToolBurstKind = "lantern-on" | "flute-play" | "lasso-snap" | "arcade-best"
  | "encore-win" | "encore-trophy" | "puzzle-reset" | "keepsake-found" | "heart-shared"
  | "party-join" | "workbench-craft" | "decor-style" | "wayfinder-ping" | "skill-learned";
export const TOOL_BURST_TICKS = 32; const FADE_OUT_TICKS = 8; const BODY_CENTER_OFFSET_Y = 36;
export const TOOL_BURST_TINTS: Readonly<Record<OverworldToolBurstKind, readonly number[]>> = {
  "lantern-on": [0xc9b4f7, 0xffe478, 0x9fd8ff, 0xefe0ff],
  "flute-play": [0x9be8be, 0xffe478, 0xffa8c8, 0xd4b6fa],
  "lasso-snap": [0xff9ec4, 0xffe478, 0x9be8be, 0x8be2f7, 0xd4b6fa],
  "arcade-best": [0xffe478, 0xffc668, 0xffa8c8, 0x9be8be, 0xfff5c4],
  "encore-win": [0xd4b6fa, 0xffe478, 0xffa8c8, 0x9fd8ff, 0xf2e4ff],
  "encore-trophy": [0xc8a4ff, 0xffe478, 0xf2b8e8, 0x9fd8ff, 0xfff5c4],
  "puzzle-reset": [0x8be2f7, 0xffe478, 0xd4f7ff, 0x9be8be],
  "keepsake-found": [0xffe478, 0xd4b6fa, 0xffa8c8, 0x9be8be, 0xfff5c4],
  "heart-shared": [0xff9ec4, 0xffd084, 0xffb8cf, 0xffe97a, 0xffd8e8],
  "party-join": [0x9be8be, 0xffe478, 0xffa8c8, 0x8be2f7, 0xd4b6fa],
  "workbench-craft": [0xffe478, 0x9be8be, 0xffc668, 0x8be2f7, 0xfff5c4],
  "decor-style": [0xffa8c8, 0xffe478, 0xd4b6fa, 0xfff5c4, 0x9be8be],
  "wayfinder-ping": [0xffe478, 0xffd084, 0x9fd8ff, 0x9be8be, 0xfff5c4],
  "skill-learned": [0x8eb8ff, 0xc9a8ff, 0xffe478, 0xa8f0ff, 0xfff5c4],
};
export const isToolBurstKind = (kind: string): kind is OverworldToolBurstKind =>
  Object.prototype.hasOwnProperty.call(TOOL_BURST_TINTS, kind);
export const PARTY_CELEBRATION_TOOL_BURSTS: ReadonlySet<OverworldToolBurstKind> = new Set([
  "party-join", "heart-shared", "skill-learned", "encore-trophy",
  "encore-win", "keepsake-found", "arcade-best",
]);
export const CELEBRATION_COMPANION_ECHO_COUNT = 3;
export const MAX_CELEBRATION_COMPANIONS = 3;
type Lane = readonly [number, number, number, number, number, number, ("sparkle" | "heart")?];
const COMPANION_ECHO_LANES: readonly Lane[] = [
  [-34, -26, 24, -5, 0.66, 0], [34, -28, 26, 5, 0.66, 2], [0, -68, 28, 3, 0.7, 1, "heart"],
];
type RingSpec = readonly [number, number, number, number, number, number, number, number];
type GlowSpec = readonly [number, number, number, number, number, number, number];
type BurstProfile = { glow: GlowSpec; ring: RingSpec; ring2?: RingSpec; lanes: readonly Lane[] };
const PROFILES: Readonly<Record<OverworldToolBurstKind, BurstProfile>> = {
  "lantern-on": {
    glow: [8, 0, 0.86, 0.72, 0.2, 0.22, 0.26], ring: [12, 2, 0.94, 0.52, 0.78, 0.56, 0.74, 0.45],
    lanes: [[-52, -8, 18, -10, 0.66, 0], [52, -12, 20, 10, 0.66, 2], [-36, -60, 22, -8, 0.62, 1],
      [36, -58, 22, 8, 0.62, 3], [0, -80, 24, 0, 0.68, 1]] },
  "flute-play": {
    glow: [6, 1, 0.78, 0.66, 0.18, 0.18, 0.22], ring: [10, 0, 0.86, 0.48, 0.68, 0.52, 0.7, 0.48],
    lanes: [[-46, -24, 28, -6, 0.64, 0], [-24, -56, 34, -4, 0.66, 1], [2, -78, 36, 3, 0.7, 2],
      [28, -60, 32, 4, 0.64, 3], [48, -28, 28, 6, 0.62, 0]] },
  "lasso-snap": {
    glow: [8, 1, 0.84, 0.7, 0.2, 0.2, 0.25], ring: [12, 0, 0.92, 0.46, 0.82, 0.56, 0.76, 0.44],
    lanes: [[-50, -18, 22, 12, 0.68, 0], [-28, -64, 26, 10, 0.66, 1], [0, -82, 24, 12, 0.72, 2],
      [30, -62, 26, 10, 0.66, 3], [52, -16, 22, 12, 0.68, 4]] },
  "arcade-best": {
    glow: [6, 0, 0.9, 0.76, 0.22, 0.24, 0.28], ring: [12, 1, 0.98, 0.52, 0.84, 0.58, 0.78, 0.42],
    lanes: [[-54, -14, 28, -10, 0.7, 0], [54, -16, 30, 10, 0.7, 1], [-26, -74, 32, -6, 0.72, 4],
      [26, -76, 34, 6, 0.72, 3], [-42, -52, 34, -5, 0.68, 2, "heart"],
      [42, -50, 32, 5, 0.66, 0, "heart"]] },
  "encore-win": {
    glow: [6, 0, 0.92, 0.78, 0.22, 0.24, 0.28], ring: [12, 0, 1.04, 0.56, 0.86, 0.56, 0.76, 0.42],
    ring2: [8, 1, 0.64, 0.36, 0.48, 0.62, 0.84, 0.4],
    lanes: [[-54, -14, 30, -9, 0.72, 0], [54, -16, 32, 9, 0.72, 1], [-30, -72, 34, -6, 0.7, 3],
      [30, -74, 34, 6, 0.7, 4], [0, -86, 36, 0, 0.74, 2, "heart"]] },
  "encore-trophy": { glow: [6, 0, 0.96, 0.82, 0.24, 0.24, 0.3],
    ring: [12, 0, 1.12, 0.6, 0.94, 0.64, 0.86, 0.36],
    ring2: [8, 1, 0.76, 0.42, 0.58, 0.68, 0.9, 0.34],
    lanes: [[-58, -16, 28, -8, 0.82, 0], [58, -18, 30, 8, 0.82, 1], [-48, -62, 30, -6, 0.78, 3],
      [48, -64, 30, 6, 0.78, 4], [-32, -74, 30, -4, 0.84, 2, "heart"],
      [32, -76, 30, 4, 0.84, 1, "heart"], [0, -90, 32, 0, 0.86, 1]] },
  "puzzle-reset": {
    glow: [8, 0, 0.84, 0.7, 0.2, 0.2, 0.24], ring: [12, 0, 0.96, 0.5, 0.8, 0.56, 0.76, 0.44],
    ring2: [8, 1, 0.62, 0.34, 0.46, 0.62, 0.82, 0.42],
    lanes: [[-46, -14, 26, -8, 0.66, 0], [46, -16, 28, 8, 0.66, 1],
      [-26, -66, 30, -5, 0.64, 2], [26, -68, 30, 5, 0.64, 3]] },
  "keepsake-found": {
    glow: [6, 0, 0.94, 0.8, 0.22, 0.24, 0.28], ring: [12, 1, 1.08, 0.6, 0.92, 0.62, 0.84, 0.36],
    ring2: [8, 0, 0.72, 0.42, 0.56, 0.66, 0.88, 0.36],
    lanes: [[-56, -16, 30, -9, 0.74, 0], [56, -18, 32, 9, 0.74, 1], [-44, -66, 34, -6, 0.72, 1],
      [44, -68, 34, 6, 0.72, 4], [-22, -84, 34, -4, 0.72, 3], [0, -90, 36, 0, 0.76, 2, "heart"]] },
  "heart-shared": {
    glow: [6, 1, 0.92, 0.78, 0.22, 0.24, 0.28], ring: [12, 0, 1.04, 0.56, 0.86, 0.58, 0.78, 0.4],
    lanes: [[-48, -44, 34, -7, 0.74, 0, "heart"], [48, -46, 34, 7, 0.74, 2, "heart"],
      [-24, -78, 36, -5, 0.7, 4, "heart"], [24, -80, 36, 5, 0.7, 0, "heart"],
      [-58, -14, 28, -9, 0.68, 1], [58, -16, 30, 9, 0.68, 3], [0, -92, 34, 0, 0.74, 3]] },
  "party-join": {
    glow: [6, 1, 0.94, 0.8, 0.22, 0.24, 0.28], ring: [12, 0, 1.08, 0.58, 0.92, 0.62, 0.84, 0.38],
    ring2: [8, 1, 0.72, 0.4, 0.56, 0.66, 0.88, 0.36],
    lanes: [[-56, -16, 30, -9, 0.74, 0], [56, -18, 32, 9, 0.74, 3], [-42, -68, 34, -6, 0.72, 1],
      [42, -70, 34, 6, 0.72, 4], [-24, -84, 36, -5, 0.74, 2, "heart"],
      [24, -86, 36, 5, 0.74, 1, "heart"]] },
  "workbench-craft": {
    glow: [6, 0, 0.92, 0.78, 0.22, 0.24, 0.28], ring: [12, 1, 1.02, 0.54, 0.86, 0.6, 0.8, 0.4],
    lanes: [[-54, -16, 30, -9, 0.72, 0], [54, -18, 32, 9, 0.72, 2], [-38, -68, 34, -6, 0.7, 3],
      [38, -70, 34, 6, 0.7, 4], [-22, -84, 34, -4, 0.7, 1, "heart"],
      [22, -86, 34, 4, 0.7, 0, "heart"]] },
  "decor-style": {
    glow: [6, 1, 0.92, 0.78, 0.22, 0.24, 0.28], ring: [12, 0, 1.04, 0.56, 0.86, 0.6, 0.8, 0.4],
    lanes: [[-54, -14, 28, -9, 0.72, 2], [54, -16, 30, 9, 0.72, 4], [-36, -66, 32, -6, 0.7, 1],
      [36, -68, 32, 6, 0.7, 3], [-24, -84, 36, -5, 0.72, 0, "heart"],
      [24, -86, 36, 5, 0.72, 2, "heart"]] },
  "wayfinder-ping": {
    glow: [6, 0, 0.94, 0.8, 0.24, 0.26, 0.3], ring: [12, 1, 1.06, 0.58, 0.9, 0.64, 0.86, 0.36],
    lanes: [[-54, -14, 28, -9, 0.76, 0], [54, -16, 30, 9, 0.76, 2], [-40, -64, 32, -6, 0.74, 1],
      [40, -66, 32, 6, 0.74, 3], [-22, -82, 34, -4, 0.72, 4], [0, -88, 36, 0, 0.76, 0, "heart"]] },
  "skill-learned": {
    glow: [6, 0, 0.94, 0.8, 0.22, 0.24, 0.28], ring: [12, 0, 1.08, 0.58, 0.92, 0.62, 0.84, 0.36],
    ring2: [8, 2, 0.72, 0.4, 0.56, 0.66, 0.88, 0.36],
    lanes: [[-56, -16, 30, -9, 0.74, 0], [56, -18, 32, 9, 0.74, 2], [-42, -68, 34, -6, 0.72, 1],
      [42, -70, 34, 6, 0.72, 3], [-20, -86, 36, -4, 0.74, 2], [20, -88, 36, 4, 0.74, 4]] },
};
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const pushRing = (
  out: OverworldHealParticle[], x: number, cy: number, r: RingSpec, tints: readonly number[],
  p: number, ease: number, env: number, rm: boolean,
): void => { out.push({ sprite: "energyRing", x, y: cy + r[0], rotation: 0,
  tint: tints[r[1]] ?? tints[0] ?? 0x9fd8ff, scale: rm ? r[2] : r[3] + ease * r[4],
  alpha: (rm ? r[5] : r[6] * (1 - p * r[7])) * env }); };
/** Pure zero-Pixi evaluator for overworld tool, arcade, encore, rewind, keepsake & heart bursts. */
export function emitToolBurst(
  out: OverworldHealParticle[], anchor: Point, elapsed: number, kind: OverworldToolBurstKind,
  reducedMotion: boolean, companions?: readonly Point[],
): void {
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= TOOL_BURST_TICKS) return;
  const rem = TOOL_BURST_TICKS - elapsed; const cy = anchor.y - BODY_CENTER_OFFSET_Y;
  const fade = rem >= FADE_OUT_TICKS ? 1 : clamp01(rem / FADE_OUT_TICKS);
  const env = reducedMotion ? fade : clamp01((elapsed + 1) / 4) * fade;
  const tints = TOOL_BURST_TINTS[kind]; const pr = PROFILES[kind]; const g = pr.glow;
  const p = elapsed / TOOL_BURST_TICKS; const ease = 1 - (1 - p) * (1 - p);
  out.push({ sprite: "softGlow", x: anchor.x, y: cy + g[0], rotation: 0,
    tint: tints[g[1]] ?? tints[0] ?? 0xc9b4f7, alpha: (reducedMotion ? g[5] : g[6]) * env,
    scale: reducedMotion ? g[2] : g[3] + g[4] * Math.sin(p * Math.PI) });
  pushRing(out, anchor.x, cy, pr.ring, tints, p, ease, env, reducedMotion);
  if (pr.ring2) pushRing(out, anchor.x, cy, pr.ring2, tints, p, ease, env, reducedMotion);
  for (let i = 0; i < pr.lanes.length; i += 1) {
    const l = pr.lanes[i]; if (l === undefined) continue;
    const [dx, dy0, rise, spread, scale, tintIdx, kindSprite] = l;
    const sprite = kindSprite ?? "sparkle";
    const tint = tints[tintIdx % tints.length] ?? tints[0] ?? 0xc9b4f7;
    if (reducedMotion) { out.push({ sprite, x: anchor.x + dx, y: cy + dy0 - rise * 0.35, scale,
      alpha: 0.92 * env, tint, rotation: 0 }); continue; }
    const wave = 0.88 + 0.14 * Math.sin(elapsed * 0.34 + i * 1.9);
    const ang = p * Math.PI * 2.4 + i * 1.25; const isLasso = kind === "lasso-snap";
    const sway = kind === "lantern-on" ? spread * ease : isLasso
      ? Math.cos(ang) * spread : Math.sin(p * Math.PI * 2 + i * 1.3) * spread;
    const dy = (kind === "flute-play" ? -p : -ease) * rise + (isLasso ? Math.sin(ang) * 6 : 0);
    const rot = (i % 2 === 0 ? 1 : -1) * (isLasso ? 0.22 : 0.16) * Math.sin(elapsed * 0.24 + i);
    out.push({ sprite, x: anchor.x + dx + sway, y: cy + dy0 + dy, scale: scale * wave,
      alpha: 0.96 * env, tint, rotation: rot });
  }
  if (companions === undefined || companions.length === 0) return;
  if (!PARTY_CELEBRATION_TOOL_BURSTS.has(kind)) return;
  const count = Math.min(MAX_CELEBRATION_COMPANIONS, companions.length);
  for (let c = 0; c < count; c += 1) {
    const comp = companions[c]; if (comp === undefined) continue;
    const ccy = comp.y - BODY_CENTER_OFFSET_Y;
    for (let i = 0; i < COMPANION_ECHO_LANES.length; i += 1) {
      const l = COMPANION_ECHO_LANES[i]; if (l === undefined) continue;
      const [dx, dy0, rise, spread, scale, tintIdx, kindSprite] = l;
      const sprite = kindSprite ?? "sparkle";
      const tint = tints[(tintIdx + c) % tints.length] ?? tints[0] ?? 0xc9b4f7;
      if (reducedMotion) { out.push({ sprite, x: comp.x + dx, y: ccy + dy0 - rise * 0.35, scale,
        alpha: 0.9 * env, tint, rotation: 0 }); continue; }
      const phase = i * 1.6 + (c + 1) * 1.1;
      const wave = 0.88 + 0.14 * Math.sin(elapsed * 0.34 + phase);
      const sway = Math.sin(p * Math.PI * 2 + phase) * spread;
      const rot = ((i + c) % 2 === 0 ? 1 : -1) * 0.14 * Math.sin(elapsed * 0.24 + phase);
      out.push({ sprite, x: comp.x + dx + sway, y: ccy + dy0 - ease * rise, scale: scale * wave,
        alpha: 0.94 * env, tint, rotation: rot });
    }
  }
}
