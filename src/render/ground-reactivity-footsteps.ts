import type { Direction, Point, Surface } from "../core";

export const FOOTSTEP_POOL_SIZE = 32;
const SNOW_SPARKLE_TINTS: readonly number[] = [0x58aef0, 0x8c96f8, 0x64cce6];

export type FootstepVfxKind =
  | "dust" | "snow-sparkle" | "sand-fleck" | "water-ripple" | "grass-fleck";
export type FootstepTextureKey =
  | "puff" | "sparkle" | "snowCrystal" | "petal" | "energyRing" | "waterGlint";
export type FootstepVfxStyle = {
  kind: FootstepVfxKind; count: number; tints: readonly number[];
  textures: readonly FootstepTextureKey[]; baseAlpha: number;
};

export const FOOTSTEP_VFX_STYLES: Readonly<Record<FootstepVfxKind, FootstepVfxStyle>> = {
  dust: {
    kind: "dust", count: 2, tints: [0xebd7b8, 0xefe2cc], textures: ["puff"], baseAlpha: 0.45,
  },
  "snow-sparkle": {
    kind: "snow-sparkle", count: 2, tints: [0xf8fcff, 0xdcf4ff, 0xe8e4ff, 0xffffff],
    textures: ["puff", "sparkle"], baseAlpha: 0.56,
  },
  "sand-fleck": {
    kind: "sand-fleck", count: 3, tints: [0xebd7b8, 0xf2d9a8, 0xe2be88],
    textures: ["puff", "petal"], baseAlpha: 0.48,
  },
  "water-ripple": {
    kind: "water-ripple", count: 3, tints: [0xb8f0f6, 0xd8fbff, 0xaef2e8],
    textures: ["energyRing", "waterGlint"], baseAlpha: 0.54,
  },
  "grass-fleck": {
    kind: "grass-fleck", count: 3, tints: [0xd3e8a8, 0x8ec470, 0xa8d882],
    textures: ["puff", "petal"], baseAlpha: 0.46,
  },
};

export type FootstepSlot = {
  active: boolean; x: number; y: number; vx: number; vy: number; gravity: number;
  bornTick: number; delay: number; life: number; tint: number; baseAlpha: number;
  startScale: number; endScale: number; scaleYRatio: number; rotation: number; spin: number;
  texture: FootstepTextureKey; blend: "normal" | "add";
};

export function createEmptyFootstepSlot(): FootstepSlot {
  return {
    active: false, x: 0, y: 0, vx: 0, vy: 0, gravity: 0, bornTick: 0, delay: 0, life: 1,
    tint: 0xffffff, baseAlpha: 0, startScale: 0.2, endScale: 0.3, scaleYRatio: 1,
    rotation: 0, spin: 0, texture: "puff", blend: "normal",
  };
}

/** Pure check for whether a world point lies along a wet shore, stream, pond, or shallow pool. */
export function isNearWaterShore(areaId: string, point: Point, surface: Surface): boolean {
  const { x, y } = point;
  if (areaId === "bay") return surface === "sand" && x >= 580 && y <= 665 && x >= 490 + y * 0.65;
  if (areaId === "boardwalk")
    return surface === "sand" && ((y <= 410 && x >= 620) || (x >= 1880 && y >= 610));
  if (areaId === "trail")
    return (surface === "sand" || surface === "stone") && x >= 1200 && y <= 960;
  if (areaId === "island")
    return surface === "sand" && (x <= 420 || x >= 1340 || y <= 290 || y >= 820 ||
      (x >= 430 && x <= 680 && y >= 330 && y <= 450));
  if (areaId === "woods") return x >= 910 && x <= 1210 && y >= 390 && y <= 585;
  if (areaId === "park") return Math.hypot(x - 985, y - 845) <= 135;
  if (areaId === "sanctuary") return x >= 160 && x <= 540 && y >= 240 && y <= 440;
  if (areaId === "plaza") return ((x - 875) / 135) ** 2 + ((y - 518) / 85) ** 2 <= 1;
  if (areaId === "cavern") return x >= 720 && x <= 970 && y >= 280 && y <= 630;
  if (areaId === "cavern-heart") return x >= 310 && x <= 630 && y >= 345 && y <= 550;
  if (areaId === "hot-springs")
    return (x >= 330 && x <= 710 && y >= 340 && y <= 500) ||
      (x >= 700 && x <= 1340 && y >= 370 && y <= 475 + (x - 700) * 0.32);
  if (areaId === "kelp-cove")
    return surface === "sand" && ((x >= 110 && x <= 1080 && y >= 690 && y <= 800) ||
      (x >= 1000 && x <= 1210 && y >= 450 && y <= 700));
  if (areaId === "enchanted")
    return (x >= 400 && x <= 880 && y >= 640 && y <= 700) ||
      (x >= 830 && x <= 905 && y >= 680 && y <= 920);
  if (areaId === "crossing")
    return (x >= 720 && x <= 1160 && y >= 540 && y <= 880 && x + y >= 1520) ||
      (x >= 1370 && x <= 1650 && y >= 640 && y <= 940 && x + y <= 2345);
  if (areaId === "tidal-market")
    return y <= 730 && ((x >= 225 && x <= 685) || (x >= 965 && x <= 1425));
  if (areaId === "grotto-heart") return x >= 940 && x <= 1120 && y >= 520 && y <= 680;
  return false;
}

/** Classifies a footstep into its surface- and shore-aware VFX personality. */
export function classifyFootstepEffect(
  surface: Surface, areaId: string, point: Point,
): FootstepVfxKind {
  if (isNearWaterShore(areaId, point, surface)) return "water-ripple";
  if (surface === "snow") return "snow-sparkle";
  if (surface === "sand") return "sand-fleck";
  return surface === "grass" ? "grass-fleck" : "dust";
}

/** Emits surface- and shore-aware footstep particle slots into the circular pool. */
export function emitFootstepParticles(
  slots: FootstepSlot[], cursor: number, x: number, y: number, facing: Direction,
  surface: Surface, kind: FootstepVfxKind, stride: number, tick: number, isNpc: boolean,
): number {
  let next = cursor;
  const emit = (
    px: number, py: number, vx: number, vy: number, g: number, life: number, tint: number,
    a: number, s0: number, s1: number, sy: number, rot: number, spin: number,
    tex: FootstepTextureKey,
  ): void => {
    const slot = slots[next];
    next = (next + 1) % FOOTSTEP_POOL_SIZE;
    if (slot === undefined) return;
    slot.active = true; slot.x = px; slot.y = py; slot.vx = vx; slot.vy = vy; slot.gravity = g;
    slot.bornTick = tick; slot.delay = 0; slot.life = life; slot.tint = tint; slot.baseAlpha = a;
    slot.startScale = s0; slot.endScale = s1; slot.scaleYRatio = sy; slot.rotation = rot;
    slot.spin = spin; slot.texture = tex; slot.blend = "normal";
  };
  const bx = facing === "left" ? 1 : facing === "right" ? -1 : 0;
  const by = facing === "up" ? 1 : facing === "down" ? -1 : 0;
  const px = -by, py = bx, s = stride % 2 === 0 ? 1 : -1, k = isNpc ? 0.78 : 1;
  const rA = (stride * 0.7) % (Math.PI * 2), rB = (stride * 1.3 + 1.1) % (Math.PI * 2);
  const ox = (b: number, p: number): number => x + bx * b + px * s * p;
  const oy = (b: number, p: number, d = 0): number => y + d + by * b + py * s * p;
  if (kind === "water-ripple") {
    const rx = ox(16, 5), ry = oy(6, 0, 2);
    emit(rx, ry, 0, 0, 0, 28, 0x2a94a8, 0.9 * k, 0.38 * k, 1.12 * k, 0.48, 0, 0, "energyRing");
    if (!isNpc) {
      emit(rx, ry, 0, 0, 0, 26, 0x52c4d8, 0.85, 0.16, 0.68, 0.48, 0, 0, "energyRing");
      emit(rx + bx * 8 + px * s * 14, ry - 4, bx * 0.35 + px * s * 0.4, -0.65, 0.045, 22,
        0x3eb8ce, 0.92, 0.52, 0.72, 0.8, 0, 0, "waterGlint");
    }
    return next;
  }
  if (kind === "snow-sparkle") {
    emit(ox(20, 8), oy(7, 4), bx * 0.48 + px * s * 0.24, by * 0.24 - 0.32, 0, 26, 0x8abde8,
      0.78 * k, 0.36 * k, 0.6 * k, 1, rA, 0.02, "puff");
    if (!isNpc) {
      const sp = SNOW_SPARKLE_TINTS[stride % SNOW_SPARKLE_TINTS.length] ?? 0x58aef0;
      emit(ox(26, -8), oy(8, 6, -4), bx * 0.45 - px * s * 0.32, -0.65, 0.025, 28, sp, 0.96, 0.62,
        0.88, 1, rB, 0.05, "snowCrystal");
      emit(ox(34, 10), oy(10, -6, -2), bx * 0.55 + px * s * 0.26, -0.48, 0.02, 24, 0xd8d0ff, 0.92,
        0.48, 0.72, 1, rA, -0.05, "snowCrystal");
    }
    return next;
  }
  if (kind === "sand-fleck" || kind === "grass-fleck") {
    const gr = kind === "grass-fleck";
    emit(ox(18, 7), oy(6, 4), bx * (gr ? 0.45 : 0.46) + px * s * (gr ? 0.22 : 0.24),
      by * (gr ? 0.2 : 0.22) - 0.32, 0, 24, gr ? 0xc3e08c : 0xd8b27c, 0.72 * k, 0.34 * k, 0.56 * k,
      1, rA, 0.02, "puff");
    if (!isNpc) {
      emit(ox(24, 8), oy(6, 6, gr ? -3 : -2), bx * (gr ? 0.6 : 0.72) + px * s * (gr ? 0.46 : 0.48),
        gr ? -1.28 : -1.25, gr ? 0.095 : 0.11, gr ? 26 : 22, gr ? 0x3f7d32 : 0xc48b48,
        gr ? 0.96 : 0.94, gr ? 0.5 : 0.44, gr ? 0.34 : 0.28, gr ? 0.78 : 1, rA,
        (gr ? 0.12 : 0.09) * s, "petal");
      emit(ox(gr ? 32 : 30, gr ? -8 : -9), oy(8, gr ? -6 : -5, gr ? -1 : 0),
        bx * (gr ? 0.55 : 0.62) - px * s * (gr ? 0.38 : 0.42), gr ? -1.1 : -1.08,
        gr ? 0.095 : 0.11, gr ? 24 : 20, gr ? 0x62a848 : 0xdfb272, gr ? 0.92 : 0.9,
        gr ? 0.44 : 0.38, gr ? 0.3 : 0.24, gr ? 0.78 : 1, rB, -(gr ? 0.11 : 0.1) * s, "petal");
    }
    return next;
  }
  const indoor = surface === "wood" || surface === "tile" || surface === "carpet";
  const tint = indoor ? 0xe8d6ba : 0xdcc09a, alpha = (indoor ? 0.28 : 0.58) * k;
  emit(ox(9, 6), oy(5, 3, -2), bx * 0.45 + px * s * 0.25, by * 0.25 - 0.35, 0, 22, tint, alpha,
    0.26 * k, 0.5 * k, 1, rA, 0.02, "puff");
  if (!isNpc) {
    emit(ox(15, -5), oy(7, -3, -1), bx * 0.6 - px * s * 0.18, by * 0.2 - 0.45, 0, 22, tint,
      alpha * 0.85, 0.2, 0.38, 1, rB, 0.02, "puff");
  }
  return next;
}
