import { Container, Graphics, Text } from "pixi.js";
import type { Area, State, World } from "../core";
import {
  isExitUnlocked,
  isPathwayExit,
  type PathwayBiome,
  type PathwayVisual,
} from "./exit-markers";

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

export function buildSignpost(pathway: PathwayVisual): Container {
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

export function pathwaySignature(area: Area, world: World, state: State): string {
  let sig = area.id;
  for (const trigger of area.triggers) {
    if (!isPathwayExit(area.id, trigger.id)) continue;
    sig += `|${trigger.id}:${isExitUnlocked(trigger, world, state) ? "1" : "0"}`;
  }
  return sig;
}
