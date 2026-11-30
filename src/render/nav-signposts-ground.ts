import type { Graphics } from "pixi.js";
import type { Area, State, World } from "../core";
import { polygonCentroid } from "../core/wayfinder-anchors";
import {
  isExitUnlocked,
  isPathwayTrigger,
  type PathwayBiome,
  type PathwayVisual,
} from "./exit-markers";

export type BiomeTrailPalette = {
  outerWash: number;
  innerWash: number;
  stoneFill: number;
  stoneHi: number;
  stoneShade: number;
  grass: number;
};

export const BIOME_PALETTES: Readonly<Record<PathwayBiome, BiomeTrailPalette>> = {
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

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function organicOval(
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

export function drawPathwayGround(graphics: Graphics, pathways: readonly PathwayVisual[]): void {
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
      const under = organicOval(
        stone.x, stone.y + 2.3, stone.rx * 1.02, stone.ry * 0.96, stone.rotation, seed,
      );
      graphics.poly(under, true).fill({ color: shade, alpha: 0.42 });
      const body = organicOval(stone.x, stone.y, stone.rx, stone.ry, stone.rotation, seed);
      graphics.poly(body, true).fill({ color: fill, alpha: 0.88 });
      const highlight = organicOval(
        stone.x - 1.5, stone.y - 1.2, stone.rx * 0.56, stone.ry * 0.48,
        stone.rotation, seed + 0.7, 0.05,
      );
      graphics.poly(highlight, true).fill({ color: hi, alpha: 0.4 });
      graphics.poly(body, true).stroke({ width: 1.65, color: 0x553e2d, alpha: 0.62 });
    }
  }
}

export function arrowBoardPoints(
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

export function pathwaySignature(area: Area, world: World, state: State): string {
  let sig = area.id;
  for (const trigger of area.triggers) {
    if (!isPathwayTrigger(trigger)) continue;
    const { x, y } = polygonCentroid(trigger.polygon);
    const open = isExitUnlocked(trigger, world, state) ? "1" : "0";
    const pos = trigger.signPos === undefined ? "" : `${trigger.signPos.x},${trigger.signPos.y}`;
    const center = `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`;
    sig += `|${trigger.id}:${trigger.target.area}:${open}:${trigger.label ?? ""}:${pos}:${center}`;
  }
  return sig;
}
