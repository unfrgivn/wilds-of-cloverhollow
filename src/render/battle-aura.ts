import { Assets, type Sprite, type Spritesheet, type Texture } from "pixi.js";
import {
  battleView,
  peekabooStatus,
  type CheckSide,
  type Point,
  type State,
  type World,
} from "../core";
import type { CozyWeatherKind } from "../core/weather";
import type { AreaView } from "./area-view";
import { selectBattleActorPose } from "./animation";
import type { BattleDefeatRenderInfo } from "./battle-defeat-render";
import { BURST_FRAME_DROPS_SPIRAL_EYES, resolveRestingBattleFrame } from "./battle-ko";
export { BURST_FRAME_DROPS_SPIRAL_EYES };
import type { BattleCheckGeometry, BattleLayout } from "./battle-layout";
import type { BattleBackdropBounds } from "./battle-stage-render";

// The check for tests (spec 11): its side and geometry, plus an anchor
// (`x`, `y`: a ring's centre, a meter's top-left, a chain's target, the
// catch where it is, a lean's star where it is).
export type BattleCheckInfo = BattleCheckGeometry & { side: CheckSide; x: number; y: number };

export type BattleRenderInfo = {
  phase: string | null;
  talk: {
    speaker: string | null;
    text: string;
    revealed: number;
    choices: string[];
    selected: number;
  } | null;
  check: BattleCheckInfo | null;
  critter: { id: string; frame: string } | null;
  foeFlips?: boolean[];
  faePose: string | null;
  partyPoses: Record<string, string>;
  layout: {
    critter: { x: number; baseline: number; height: number };
    fae: { x: number; baseline: number; height: number };
    party: { x: number; y: number }[];
  } | null;
  backdrop: BattleBackdropBounds | null;
  overworldVisible: boolean;
  auraAlpha: number;
  weather: { kind: CozyWeatherKind; count: number };
  defeat?: BattleDefeatRenderInfo | null;
  vfxCount?: number;
};

export type BattleRenderContext = {
  state: State;
  areaView: AreaView | undefined;
  width: number;
  height: number;
  viewWidth: number;
  viewHeight: number;
  reducedMotion: boolean;
};

// Critter frames are 512 px with the feet at y 504 (docs/art/critters.md).
// Aura and body centroids are measured in each critter's content atlas.
export function placeAura(
  aura: Sprite,
  feet: { x: number; y: number },
  scale: number,
  auraCentre: Point,
  bodyCentre: Point,
  flipX = false,
): void {
  aura.anchor.set(auraCentre.x / 512, auraCentre.y / 512);
  aura.scale.set(scale * 1.15);
  const dx = (bodyCentre.x - 256) * (flipX ? -1 : 1);
  aura.position.set(
    feet.x + dx * scale,
    feet.y + (bodyCentre.y - 504) * scale,
  );
}

export function resolveBattleActorFrame(
  actorId: string, battle: NonNullable<State["battle"]>, fallback: Texture | undefined,
  resting = false, justFellTicks: number | null = null,
): { texture: Texture | undefined; mirror: boolean; poseName: string } {
  if (resting && battle.phase !== "rest") {
    const ko = resolveRestingBattleFrame(actorId, justFellTicks);
    const koTex = Assets.get<Spritesheet | undefined>(ko.sheet)?.animations[ko.animation]?.[0];
    if (koTex !== undefined) return { texture: koTex, mirror: ko.mirror, poseName: ko.animation };
  }
  const pose = selectBattleActorPose(actorId, battle);
  const poseTex = pose === null
    ? undefined
    : Assets.get<Spritesheet | undefined>(`${actorId}-poses`)?.animations[pose.animation]?.[0];
  return poseTex !== undefined && pose !== null
    ? { texture: poseTex, mirror: pose.mirror, poseName: pose.animation }
    : { texture: fallback, mirror: true, poseName: "idle_left" };
}

export function critterFrameForBattle(
  battle: NonNullable<State["battle"]>, species?: string,
): string {
  const peekabooWatching =
    battle.phase === "check" && battle.check?.kind === "peekaboo" &&
    peekabooStatus(battle.check) === "watching";
  if (battle.phase === "soothed") return "soothed_01";
  if (battle.phase === "reward") return "calm_idle_01";
  const attacking = battle.phase === "burst" || (battle.phase === "check" &&
    battle.check?.side === "fae" && (battle.check.kind !== "peekaboo" || peekabooWatching));
  if (attacking) {
    return species !== undefined && BURST_FRAME_DROPS_SPIRAL_EYES.has(species)
      ? "chaos_idle_01" : "chaos_burst_01";
  }
  return "chaos_idle_01";
}

// Where the critter's thought cloud floats (spec 8.1), in CSS px.
export function computeBattleFeelingAnchor(layout: BattleLayout): Point {
  const nearSide = layout.fae.x + 0.45 * layout.fae.height;
  const auraEdge = layout.critter.x - 0.62 * layout.critter.height;
  const critterTop = layout.critter.baseline - layout.critter.height;
  return { x: (nearSide + auraEdge) / 2, y: critterTop - 0.4 * layout.fae.height };
}

export function buildBattleCheckInfo(
  world: World,
  state: State,
  geometry: BattleCheckGeometry | null,
): BattleCheckInfo | null {
  const check = state.battle?.check ?? null;
  if (check === null || geometry === null) return null;
  const side = check.side;
  if (geometry.kind === "chain") return { ...geometry, side, x: geometry.to.x, y: geometry.to.y };
  if (geometry.kind === "catch") {
    const lane = check.kind === "catch" ? check.catcher : 1;
    const y = geometry.lanes[lane] ?? geometry.lanes[1];
    return { ...geometry, side, x: geometry.catcherX, y };
  }
  if (geometry.kind === "lean") {
    const view = battleView(world, state)?.check;
    const balance = view?.kind === "lean" ? view.balance : 0;
    const { track } = geometry;
    return { ...geometry, side, x: track.x + balance * track.width / 2, y: track.y };
  }
  if (geometry.kind === "trace") {
    return {
      ...geometry, side,
      x: geometry.rect.x + geometry.rect.width * geometry.brush.x / 1000,
      y: geometry.rect.y + geometry.rect.height * geometry.brush.y / 1000,
    };
  }
  if (geometry.kind === "spin-snag") {
    return {
      ...geometry, side,
      x: geometry.rect.x + geometry.rect.width / 2,
      y: geometry.rect.y + geometry.rect.height / 2,
    };
  }
  return { ...geometry, side };
}
