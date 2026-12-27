import type { Object3D } from "three";
import { paintedTree } from "../scene/foliage.js";
import { bench, lamp, sign } from "../scene/scene-kit.js";
import { groupAt, part } from "./parts";
import { crate, crystals } from "./wild-props";

/** `big` landmarks stand past the edge of the path, where they cannot hide Fae. */
type Landmark = { match: RegExp; big?: boolean; build: (at: Object3D, id: string) => void };
const WOOD = "#a87c57"; const DARK_WOOD = "#7d5a43"; const STONE = "#a7a3ab";
const PETALS: Readonly<Record<string, string>> = {
  lavender: "#c3a4ee", mint: "#9fe0c0", sky: "#9cc9f2", peach: "#f8c0a0",
};

function tablet(at: Object3D, glow: string): void {
  part(at, "box", "#9c98a6", [0, 0.62, 0], [1.1, 1.24, 0.26], { rx: -0.08 });
  part(at, "box", "#8a8696", [0, 0.1, 0.05], [1.4, 0.2, 0.6]);
  for (const [y, wide] of [[0.9, 0.6], [0.68, 0.74], [0.46, 0.5]] as const) {
    part(at, "box", glow, [0, y, 0.16], [wide, 0.06, 0.03], { glow: 0.7, rx: -0.08, cast: false });
  }
}
function openBook(at: Object3D): void {
  part(at, "box", WOOD, [0, 0.38, 0], [0.9, 0.76, 0.6]);
  for (const side of [-1, 1]) {
    part(at, "box", "#fff6df", [side * 0.19, 0.82, 0.03], [0.36, 0.06, 0.44], { rz: side * 0.14 });
  }
}
function pool(at: Object3D, color: string, wide: number, rim = STONE): void {
  part(at, "rod", rim, [0, 0.1, 0], [wide + 0.5, 0.22, wide * 0.7 + 0.5]);
  part(at, "rod", color, [0, 0.19, 0], [wide, 0.08, wide * 0.7], { glow: 0.35, cast: false });
}
function wheel(at: Object3D, color: string, radius: number, y: number, teeth: number): void {
  part(at, "ring", color, [0, y, 0], [radius * 2, radius * 2, 2.4]);
  part(at, "rod", DARK_WOOD, [0, y, 0], [radius * 0.4, 0.4, radius * 0.4], { rx: Math.PI / 2 });
  for (let i = 0; i < teeth; i += 1) {
    const angle = (i / teeth) * Math.PI * 2; const x = Math.cos(angle); const up = Math.sin(angle);
    part(at, "box", color, [x * radius, y + up * radius, 0], [0.3, 0.3, 0.42], { rz: angle });
    if (i % 2 === 0) {
      part(at, "box", color, [x * radius * 0.5, y + up * radius * 0.5, 0],
        [radius, 0.12, 0.14], { rz: angle });
    }
  }
}
function note(at: Object3D, paper = "#fff6df"): void {
  part(at, "rod", WOOD, [0, 0.35, 0], [0.12, 0.7, 0.12]);
  part(at, "box", paper, [0, 0.82, 0.05], [0.62, 0.46, 0.05], { rx: -0.2 });
  part(at, "ball", "#e2857a", [0, 1.0, 0.06], [0.1, 0.1, 0.1]);
}
function cabin(at: Object3D, wall: string, roof: string): void {
  part(at, "box", wall, [0, 1.1, 0], [3.4, 2.2, 2.4]);
  for (const side of [-1, 1]) {
    part(at, "box", roof, [side * 1.05, 2.65, 0], [2.5, 0.24, 2.9], { rz: -side * 0.62 });
  }
  part(at, "box", DARK_WOOD, [0, 0.75, 1.22], [0.8, 1.5, 0.1]);
  for (const side of [-1, 1]) {
    part(at, "box", "#ffe6a6", [side * 1.1, 1.2, 1.22], [0.6, 0.6, 0.08], { glow: 0.5 });
  }
}

const LANDMARKS: readonly Landmark[] = [
  { match: /waterwheel/, big: true, build: (at) => {
    const house = groupAt(at, 1.9, -0.6); cabin(house, "#e8d2a8", "#b5695a");
    const spin = groupAt(at, -0.6, 0); wheel(spin, WOOD, 1.35, 1.35, 12);
    part(at, "box", "#7cc6d6", [-0.6, 0.04, 0.4], [3, 0.06, 1.2], { glow: 0.2, cast: false });
  } },
  { match: /cabin/, big: true, build: (at) => cabin(at, "#b98a62", "#f2f3f6") },
  { match: /gears/, big: true, build: (at) => {
    wheel(at, "#c98f58", 0.9, 1.5, 12);
    const small = groupAt(at, 1.35, 0.05); wheel(small, "#8f9aa5", 0.52, 2.1, 8);
  } },
  { match: /brass-bell/, build: (at) => {
    for (const side of [-1, 1]) part(at, "rod", DARK_WOOD, [side * 0.8, 1.1, 0], [0.16, 2.2, 0.16]);
    part(at, "box", DARK_WOOD, [0, 2.2, 0], [1.9, 0.18, 0.2]);
    part(at, "taper", "#e8b955", [0, 1.55, 0], [0.95, 0.8, 0.95]);
    part(at, "ball", "#c99438", [0, 1.12, 0], [0.22, 0.22, 0.22]);
  } },
  { match: /ledger|logbook/, build: (at) => openBook(at) },
  { match: /mural|chalk/, big: true, build: (at) => {
    part(at, "box", DARK_WOOD, [0, 1.5, 0], [2.8, 1.7, 0.12]);
    part(at, "box", "#fbeed2", [0, 1.5, 0.07], [2.6, 1.5, 0.04], { cast: false });
    ["#f3a7a0", "#f6cf74", "#98cfa0", "#92bfe8", "#c6a6ea"].forEach((color, i) => {
      part(at, "ball", color, [-0.95 + i * 0.48, 1.42 + (i % 2) * 0.24, 0.12], [0.5, 0.5, 0.05],
        { cast: false });
    });
  } },
  { match: /mop-bucket/, build: (at) => {
    part(at, "taper", "#8fb2c4", [0, 0.26, 0], [0.55, 0.52, 0.55]);
    part(at, "rod", WOOD, [0.12, 0.85, 0], [0.07, 1.5, 0.07], { rz: -0.22 });
    part(at, "ball", "#f3e6cd", [0, 0.5, 0], [0.4, 0.2, 0.4]);
  } },
  { match: /cavern-lantern/, build: (at) => lamp(at, 0, 0, 1.6) },
  { match: /chime/, build: (at) => {
    for (const side of [-1, 1]) part(at, "rod", WOOD, [side * 0.7, 0.95, 0], [0.12, 1.9, 0.12]);
    part(at, "box", WOOD, [0, 1.9, 0], [1.7, 0.12, 0.16]);
    ["#f7c6d8", "#ffe7a6", "#bfe6df", "#c9b8f2"].forEach((color, i) => {
      part(at, "rod", color, [-0.45 + i * 0.3, 1.4 - i * 0.07, 0], [0.1, 0.72, 0.1],
        { glow: 0.35 });
    });
  } },
  { match: /spring|stream|mystic-pond/, build: (at) => pool(at, "#8fdcea", 2.4) },
  { match: /cocoa-bath/, big: true, build: (at) => {
    pool(at, "#a9e0ea", 4.2, "#d8d3d6"); pool(groupAt(at, 2.6, 0.9), "#c99a74", 1.4, "#e9e2dc");
    for (let i = 0; i < 4; i += 1) {
      part(at, "ball", "#ffffff", [-1 + i * 0.7, 0.55 + (i % 2) * 0.3, 0], [0.5, 0.4, 0.4],
        { glow: 0.3, cast: false });
    }
  } },
  { match: /tuning-fork/, build: (at) => {
    part(at, "rod", "#c7d3e6", [0, 0.35, 0], [0.14, 0.7, 0.14]);
    for (const side of [-1, 1]) {
      part(at, "rod", "#c7d3e6", [side * 0.2, 1.1, 0], [0.12, 0.95, 0.12], { glow: 0.3 });
    }
    part(at, "box", "#c7d3e6", [0, 0.68, 0], [0.52, 0.12, 0.13]);
  } },
  { match: /heart-crystal/, big: true, build: (at) => {
    crystals(at, "#f09ac0", "heart", 1.9); crystals(groupAt(at, -1.5, 0.3), "#b58be8", "left");
    crystals(groupAt(at, 1.5, 0.3), "#f3cf6b", "right");
  } },
  { match: /tablet|slate|root-lore|plaque|heartwood/, build: (at) => tablet(at, "#ffe19a") },
  { match: /lift/, big: true, build: (at) => {
    for (const side of [-1.5, 1.5]) {
      part(at, "taper", "#8f9aa5", [side, 1.9, 0], [0.4, 3.8, 0.4]);
    }
    part(at, "rod", "#6d7480", [0, 3.6, 0], [0.06, 7, 0.06], { rz: Math.PI / 2 });
    part(at, "box", "#e2857a", [0, 0.8, 0.2], [1.5, 0.16, 0.6]);
    part(at, "box", "#e2857a", [0, 1.2, -0.06], [1.5, 0.8, 0.12]);
    part(at, "rod", "#6d7480", [0, 2.4, 0], [0.08, 2.4, 0.08]);
  } },
  { match: /telescope/, build: (at) => {
    for (let i = 0; i < 3; i += 1) {
      const angle = (i / 3) * Math.PI * 2;
      part(at, "rod", DARK_WOOD, [Math.cos(angle) * 0.24, 0.5, Math.sin(angle) * 0.24],
        [0.08, 1.05, 0.08], { rz: Math.cos(angle) * 0.4, rx: -Math.sin(angle) * 0.4 });
    }
    part(at, "taper", "#e0b45c", [0, 1.2, -0.1], [0.34, 1.2, 0.34], { rx: -1.05 });
  } },
  { match: /wreck/, big: true, build: (at) => {
    for (let i = 0; i < 6; i += 1) {
      part(at, "ring", DARK_WOOD, [-2 + i * 0.8, 0.5, 0], [2.4 - Math.abs(i - 2.5) * 0.3, 2.6, 1.8],
        { ry: Math.PI / 2 });
    }
    part(at, "box", WOOD, [0, 0.35, 0.95], [5, 0.7, 0.14], { rz: 0.05 });
    part(at, "rod", DARK_WOOD, [0.5, 1.9, 0], [0.2, 3.8, 0.2], { rz: 0.3 });
    part(at, "box", "#f3e7cd", [0.1, 2.5, 0.05], [1.3, 1.2, 0.05], { rz: 0.3 });
  } },
  { match: /fish-board|charm-stand/, big: true, build: (at, id) => {
    const cloth = id.includes("fish") ? "#7fb8cf" : "#eba3a0";
    part(at, "box", WOOD, [0, 0.45, 0], [2.4, 0.9, 0.9]);
    for (const side of [-1.1, 1.1]) part(at, "rod", DARK_WOOD, [side, 1.2, 0], [0.12, 2.4, 0.12]);
    for (let i = 0; i < 6; i += 1) {
      part(at, "box", i % 2 === 0 ? cloth : "#fff3dc", [-1.12 + i * 0.45, 2.35, 0.25],
        [0.45, 0.1, 1.5], { rx: 0.28 });
      part(at, "ball", i % 2 === 0 ? "#f3cf6b" : "#a8d8d0", [-0.9 + i * 0.36, 0.98, 0.1],
        [0.26, 0.18, 0.3]);
    }
  } },
  { match: /bench/, build: (at) => { bench(at, 0, 0); } },
  { match: /boat/, big: true, build: (at) => {
    part(at, "ball", "#d98c6e", [0, 0.28, 0], [3, 0.9, 1.3]);
    part(at, "ball", "#8a5b42", [0, 0.5, 0], [2.6, 0.5, 1]);
    part(at, "rod", WOOD, [0.2, 1.5, 0], [0.1, 2.2, 0.1]);
    part(at, "cone", "#fff3dc", [0.62, 1.6, 0], [1.1, 1.7, 0.08]);
  } },
  { match: /shells/, build: (at) => {
    ["#f7c6d8", "#ffe2b8", "#cfe9f7"].forEach((color, i) => {
      part(at, "ball", color, [-0.45 + i * 0.45, 0.16, (i % 2) * 0.2], [0.46, 0.3, 0.38],
        { ry: i });
    });
  } },
  { match: /bottle/, build: (at) => {
    part(at, "rod", "#9fd8c6", [0, 0.16, 0], [0.28, 0.62, 0.28], { rz: 1.3, glow: 0.2 });
    part(at, "rod", WOOD, [0.38, 0.26, 0], [0.12, 0.16, 0.12], { rz: 1.3 });
  } },
  { match: /pearl/, build: (at) => {
    part(at, "ball", "#f0b8c4", [0, 0.24, 0.1], [2.2, 0.55, 1.5]);
    part(at, "ball", "#f7d3d9", [0, 0.95, -0.55], [2.2, 1.6, 0.4], { rx: -0.35 });
    part(at, "ball", "#fff8f2", [0, 0.72, 0.1], [0.72, 0.72, 0.72], { glow: 0.6 });
  } },
  { match: /ancient-tree/, big: true, build: (at) => {
    part(at, "taper", "#8a6448", [0, 1.8, 0], [2.4, 3.6, 2.2]);
    paintedTree(at, 0, 0, 2.2, "pink");
    part(at, "ball", "#5c4232", [0, 0.8, 0.95], [0.8, 1.3, 0.4]);
  } },
  { match: /totem/, build: (at, id) => {
    const key = Object.keys(PETALS).find((name) => id.includes(name));
    const color = PETALS[key ?? "sky"] ?? "#9cc9f2";
    part(at, "taper", "#9c98a6", [0, 0.7, 0], [0.7, 1.4, 0.7]);
    part(at, "ball", color, [0, 1.62, 0], [0.62, 0.62, 0.62], { glow: 0.55 });
    part(at, "ring", color, [0, 1.62, 0], [1.05, 1.05, 1.05], { rx: 1.2, glow: 0.4 });
  } },
  { match: /well/, build: (at) => {
    pool(at, "#c9b8f2", 1.3); for (const side of [-1, 1]) {
      part(at, "rod", WOOD, [side * 0.95, 0.9, 0], [0.13, 1.8, 0.13]);
    }
    part(at, "cone", "#d99ab8", [0, 2.1, 0], [2.5, 0.8, 1.7]);
  } },
  { match: /fairy-ring/, build: (at) => {
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2; const x = Math.cos(angle); const z = Math.sin(angle);
      part(at, "rod", "#fff3dc", [x, 0.12, z * 0.7], [0.1, 0.24, 0.1]);
      part(at, "ball", i % 2 === 0 ? "#eb8f9c" : "#c3a4ee", [x, 0.28, z * 0.7], [0.34, 0.2, 0.34]);
    }
  } },
  { match: /kite/, build: (at) => {
    part(at, "box", "#f2a5b6", [0, 1.3, 0], [0.7, 0.7, 0.05], { rz: Math.PI / 4 });
    part(at, "rod", "#f6cf74", [0.1, 0.6, 0], [0.05, 1.1, 0.05], { rz: 0.2 });
  } },
  { match: /rocket/, build: (at) => {
    part(at, "cone", "#f3a7a0", [0, 0.95, 0], [0.5, 0.6, 0.5]);
    part(at, "box", "#fff6df", [0, 0.4, 0], [0.42, 0.7, 0.42], { ry: 0.5 });
    for (const side of [-1, 1]) {
      part(at, "cone", "#92bfe8", [side * 0.3, 0.2, 0], [0.3, 0.42, 0.1]);
    }
  } },
  { match: /supply/, build: (at) => { crate(at, 0.7); note(groupAt(at, 0.75, 0.1)); } },
  { match: /note|roll|clue/, build: (at) => note(at) },
  { match: /sign|board/, build: (at) => {
    sign(at, "Cloverhollow", 0, 1.25, 0, 0, { w: 1.7, h: 0.6 });
  } },
];

/** Things to look at that already have an authored prop, or are only a spot on the ground. */
const DRAWN_ELSEWHERE = /^(island-lighthouse|summit-thermos|mist-band|gully-posts|seal)$/;

export function landmarkFor(id: string): Landmark | null {
  if (DRAWN_ELSEWHERE.test(id)) return null;
  return LANDMARKS.find(({ match }) => match.test(id)) ?? null;
}
