import {
  activeBlessingEffects, type Area, type Point, type PresentCritter, type State, type World,
} from "../core";
import { PETTABLE_IDS } from "../core/rest";
import { interpolatePoint } from "./camera";

export type BackdropTransform = {
  cover: number; x: number; y: number;
  bounds: { x: number; y: number; width: number; height: number };
};

export type StarGemGlint = {
  id: string; x: number; y: number; haloSize: number; haloAlpha: number;
  haloTint: number; starScale: number; starAlpha: number; starRotation: number;
};

type OverworldRoamerEmote = {
  x: number; y: number; height: number; notice: number; noticeTicks: number; chasing: boolean;
};

type OverworldCalmEmote = { x: number; y: number; height: number; index: number };
type OverworldNapEmote = {
  id: string; x: number; y: number; height: number; stillTicks: number; index: number;
};

const STAR_GEM_KNOT_VARIABLES: Readonly<Record<string, string>> = {
  park_gem: "gem_park", bay_gem: "gem_bay", trail_gem: "gem_trail", pass_gem: "gem_pass",
  cavern_gem: "gem_cavern", woods_gem: "gem_woods", hills_gem: "gem_hills",
};

const STAR_GEM_HALO_PALETTE: readonly [number, number, number] = [0xd4b2ff, 0x9be7f2, 0xffe58f];

function lerpTint(from: number, to: number, t: number): number {
  const r = Math.round(((from >> 16) & 0xff) + (((to >> 16) & 0xff) - ((from >> 16) & 0xff)) * t);
  const g = Math.round(((from >> 8) & 0xff) + (((to >> 8) & 0xff) - ((from >> 8) & 0xff)) * t);
  const b = Math.round((from & 0xff) + ((to & 0xff) - (from & 0xff)) * t);
  return (r << 16) | (g << 8) | b;
}

function prismaticHaloTint(tick: number): number {
  const phase = (((tick * 0.025) % 3) + 3) % 3;
  const index = Math.floor(phase);
  const nextIndex = (index + 1) % 3;
  const frac = phase - index;
  const smooth = frac * frac * (3 - 2 * frac);
  const from = STAR_GEM_HALO_PALETTE[index] ?? 0xffe58f;
  const to = STAR_GEM_HALO_PALETTE[nextIndex] ?? 0xffe58f;
  return lerpTint(from, to, smooth);
}

export function computeBackdropTransform(
  area: { width: number; height: number },
  focus: Point,
  width: number,
  height: number,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
): BackdropTransform {
  const insetX = area.width * 0.08;
  const insetY = area.height * 0.08;
  const margin = 32;
  const baseCover = Math.max(
    (width + margin * 2) / (area.width - insetX * 2),
    (height + margin * 2) / (area.height - insetY * 2),
    Math.min(width / viewWidth, height / viewHeight),
  );
  const cover = baseCover * zoom;
  const clamp = (value: number, low: number, high: number): number =>
    Math.min(high, Math.max(low, value));
  const x = clamp(
    width / 2 - focus.x * cover,
    width + margin - (area.width - insetX) * cover,
    -margin - insetX * cover,
  );
  const y = clamp(
    height / 2 - focus.y * cover,
    height + margin - (area.height - insetY) * cover,
    -margin - insetY * cover,
  );
  return { cover, x, y, bounds: { x, y, width: area.width * cover, height: area.height * cover } };
}

export function computeLanternBlend(
  currentBlend: number,
  lastTick: number | undefined,
  tick: number,
  on: boolean,
  snap: boolean,
): number {
  const target = on ? 1 : 0;
  if (snap || lastTick === undefined || tick < lastTick || tick - lastTick > 18) return target;
  if (tick > lastTick) {
    const gap = target - currentBlend;
    return currentBlend + Math.sign(gap) * Math.min(Math.abs(gap), 0.12 * (tick - lastTick));
  }
  return currentBlend;
}

export function computeGlowTransform(
  glow: Area["glows"][number],
  player: Point,
  tick: number,
  index: number,
  lanternBlend: number,
  reducedMotion = false,
  visibilityBonus = 0,
): { scaleX: number; scaleY: number; alpha: number } {
  const dx = glow.point.x - player.x;
  const dy = glow.point.y - player.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const radius = visibilityBonus > 0 ? 320 * (1 + visibilityBonus) : 320;
  const proximity = dist >= radius ? 0.78 : 0.78 + 0.22 * (1 - dist / radius);
  const pulse = reducedMotion ? 0.88 : 0.84 + Math.sin(tick / 24 + index * 1.15) * 0.12;
  const boost = visibilityBonus > 0 ? 1 + visibilityBonus * 0.25 : 1;
  const s = reducedMotion ? 0.5 : 0.5 * (1 + 0.025 * Math.sin(tick / 18 + index * 1.15));
  return {
    scaleX: glow.flip === true ? -s : s,
    scaleY: s,
    alpha: Math.min(1, pulse * proximity * boost) * Math.max(0.35, lanternBlend),
  };
}

/**
 * Pure evaluator for prismatic overworld Star Gem glints in the current area.
 * Open-air interactable gems shimmer whenever uncollected; blacklight-secret glow
 * gems (`park_gem`, `cavern_gem`) shimmer only while Fae's lantern is active.
 */
export function evaluateStarGemGlints(
  world: World,
  state: State,
  reducedMotion: boolean,
): StarGemGlint[] {
  if (state.battle !== null || state.arcade !== null || state.area === "harness") return [];
  const area = world.areas[state.area];
  if (area === undefined) return [];

  const visibilityBonus = activeBlessingEffects(world, state).glowVisibilityBonus;
  const tick = state.tick;
  const bobY = reducedMotion ? 0 : Math.sin(tick * 0.09) * 3;
  const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(tick * 0.11);
  const baseHaloSize = 38 + 8 * pulse;
  const haloSize =
    visibilityBonus > 0 ? baseHaloSize * (1 + visibilityBonus * 0.45) : baseHaloSize;
  const baseHaloAlpha = reducedMotion ? 0.42 : 0.36 + 0.18 * pulse;
  const haloAlpha =
    visibilityBonus > 0 ? Math.min(0.92, baseHaloAlpha + visibilityBonus * 0.28) : baseHaloAlpha;
  const haloTint = reducedMotion ? 0xffe58f : prismaticHaloTint(tick);
  const starScale = 0.34 + 0.12 * pulse;
  const starAlpha = 0.88;
  const fullTurn = Math.PI * 2;
  const starRotation = reducedMotion ? 0 : (((tick * 0.035) % fullTurn) + fullTurn) % fullTurn;

  const glints: StarGemGlint[] = [];
  const pushGlint = (id: string, point: Point): void => {
    glints.push({
      id, x: point.x, y: point.y - 12 + bobY,
      haloSize, haloAlpha, haloTint, starScale, starAlpha, starRotation,
    });
  };
  for (const item of area.interactables) {
    const variable = STAR_GEM_KNOT_VARIABLES[item.knot];
    if (variable === undefined || world.storyVariable(state.ink, variable) === true) continue;
    pushGlint(item.id, item.point);
  }
  if (state.lantern) {
    for (const glow of area.glows) {
      if (glow.knot === undefined) continue;
      const variable = STAR_GEM_KNOT_VARIABLES[glow.knot];
      if (variable === undefined || world.storyVariable(state.ink, variable) === true) continue;
      pushGlint(glow.id, glow.point);
    }
  }
  return glints;
}

export function computeOverworldEmoteInputs(
  world: World,
  state: State,
  present: readonly PresentCritter[],
  previousState: State | undefined,
  alpha: number,
): {
  roamers: OverworldRoamerEmote[];
  calmedCritters: OverworldCalmEmote[];
  nappingMembers: OverworldNapEmote[];
} {
  const noticeTicks = world.tunables.roam.noticeTicks;
  const roamers: OverworldRoamerEmote[] = [];
  const calmedCritters: OverworldCalmEmote[] = [];
  present.forEach((critter, index) => {
    const roamer = critter.wild;
    const prevWild = roamer === null || previousState === undefined
      ? undefined
      : previousState.wild.find((item) => item.den === roamer.den && item.kind === roamer.kind);
    const pt = prevWild !== undefined && alpha < 1
      ? interpolatePoint(prevWild, critter.point, alpha)
      : critter.point;
    if (roamer !== null && critter.mood === "chaos") {
      roamers.push({
        x: pt.x, y: pt.y, height: critter.kind.overworldHeight,
        notice: roamer.notice, noticeTicks, chasing: roamer.notice >= noticeTicks,
      });
    } else if (critter.mood === "calm") {
      calmedCritters.push({ x: pt.x, y: pt.y, height: critter.kind.overworldHeight, index });
    }
  });
  const nappingMembers: OverworldNapEmote[] = [];
  state.party.forEach((member, index) => {
    if (!PETTABLE_IDS.has(member.id)) return;
    const content = world.party[member.id];
    if (content === undefined) return;
    const prevMember = previousState?.party.find((item) => item.id === member.id);
    const pos = prevMember !== undefined && alpha < 1
      ? interpolatePoint(prevMember, member, alpha)
      : member;
    nappingMembers.push({
      id: member.id, x: pos.x, y: pos.y, height: content.box.height,
      stillTicks: member.stillTicks, index,
    });
  });
  return { roamers, calmedCritters, nappingMembers };
}
