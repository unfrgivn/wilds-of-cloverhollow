import { scrawl, scrawlUp } from "../wool/scrawl.js";
import type { Object3D } from "three";
import { paintedPalm, paintedTree, type TreeKind } from "../scene/foliage.js";
import { bench, fence, lamp, rock } from "../scene/scene-kit.js";
import { groupAt, part, seeded } from "./parts";

type Maker = (at: Object3D, name: string, tree: TreeKind) => void;
const GEMS: Readonly<Record<string, string>> = {
  purple: "#b58be8", teal: "#74d3cc", gold: "#f3cf6b",
};
const STONE = "#a7a3ab"; const WOOD = "#a87c57"; const DARK_WOOD = "#7d5a43";

export function crystals(at: Object3D, color: string, seed: string, size = 1): void {
  const roll = seeded(seed);
  for (let i = 0; i < 5; i += 1) {
    const tall = (i === 0 ? 1.7 : 0.6 + roll() * 0.8) * size;
    const angle = roll() * Math.PI * 2; const out = i === 0 ? 0 : (0.3 + roll() * 0.3) * size;
    part(at, "gem", color, [Math.cos(angle) * out, tall * 0.42, Math.sin(angle) * out],
      [0.46 * size, tall, 0.46 * size],
      { glow: 0.42, rz: (roll() - 0.5) * 0.7, rx: (roll() - 0.5) * 0.4, ry: angle });
  }
}
function boulders(at: Object3D, seed: string, size = 1): void {
  const roll = seeded(seed);
  for (let i = 0; i < 4; i += 1) {
    const wide = (0.6 + roll() * 0.7) * size;
    part(at, "stone", i % 2 === 0 ? STONE : "#b9b3b0",
      [(roll() - 0.5) * 1.5 * size, wide * 0.3, (roll() - 0.5) * 0.8 * size],
      [wide, wide * 0.8, wide], { ry: roll() * 3, rz: roll() * 0.4 });
  }
}
function ferns(at: Object3D, seed: string): void {
  const roll = seeded(seed);
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI * 2;
    part(at, "cone", i % 2 === 0 ? "#7da368" : "#93b878",
      [Math.cos(angle) * 0.34, 0.26, Math.sin(angle) * 0.34], [0.16, 0.7 + roll() * 0.25, 0.06],
      { rz: -Math.cos(angle) * 0.9, rx: Math.sin(angle) * 0.9, cast: false });
  }
}
function driftwood(at: Object3D): void {
  part(at, "rod", "#c7a98a", [0, 0.17, 0], [0.32, 2.1, 0.32], { rz: Math.PI / 2, ry: 0.25 });
  part(at, "rod", "#b89878", [0.35, 0.36, 0.05], [0.16, 0.9, 0.16], { rz: 0.8 });
}

/** Sewn into the ground they cross, by `wool/gaps.js`. */
const IN_THE_GAPS = /^(crystal-steps|mist-stones|seal-open|bridge-posts|rope-bridge)$/;
/** Scribbles on standing stones the painting had and this forest doesn't. */
const NO_STONE = /^stone-(upper|left)-scribbles$/;

const MAKERS: readonly (readonly [RegExp, Maker])[] = [
  [/tree-scribbles/, (at) => { scrawlUp(at, 4.2); }],
  [/scribbles/, (at, name) => { scrawl(at, 1.7, name.length * 31); }],
  [/pond-fizz/, (at, name) => {
    const roll = seeded(name);
    for (let i = 0; i < 12; i += 1) {
      const size = 0.12 + roll() * 0.2;
      part(at, "ball", "#c98be8", [(roll() - 0.5) * 2, 0.12 + roll() * 0.6, (roll() - 0.5) * 1.3],
        [size, size, size], { glow: 0.5, cast: false });
    }
  }],
  [/crystal/, (at, name) => {
    const hue = Object.keys(GEMS).find((key) => name.includes(key));
    crystals(at, GEMS[hue ?? "teal"] ?? "#74d3cc", name);
  }],
  [/lantern/, (at) => {
    lamp(at, 0, 0, 1.9);
    part(at, "ball", "#ffe3a0", [0, 1.95, 0], [0.36, 0.42, 0.36], { glow: 0.9, cast: false });
  }],
  [/lighthouse/, (at) => {
    for (let i = 0; i < 5; i += 1) {
      const wide = 2.5 - i * 0.24;
      part(at, "taper", i % 2 === 0 ? "#fbf3e2" : "#e2857a", [0, 0.6 + i * 1.15, 0],
        [wide, 1.16, wide]);
    }
    part(at, "rod", "#ffe9a8", [0, 6.55, 0], [1.05, 0.8, 1.05], { glow: 0.9 });
    part(at, "cone", "#c96c62", [0, 7.3, 0], [1.6, 0.8, 1.6]);
    part(at, "box", DARK_WOOD, [0, 0.65, 1.2], [0.66, 1.3, 0.14]);
  }],
  [/cairn/, (at) => {
    [1, 0.78, 0.56, 0.36].forEach((wide, i) => part(at, "stone", i % 2 === 0 ? STONE : "#c0bab4",
      [(i % 2) * 0.05, 0.22 + i * 0.36, 0], [wide, 0.44, wide * 0.9], { ry: i }));
  }],
  [/standing-stone/, (at) => {
    part(at, "box", "#9c98a6", [0, 1.1, 0], [0.9, 2.2, 0.46], { rz: 0.06 });
    part(at, "ring", "#c9b4f0", [0, 1.4, 0.25], [0.5, 0.5, 0.5], { glow: 0.6 });
  }],
  [/reeds/, (at, name) => {
    const roll = seeded(name);
    for (let i = 0; i < 14; i += 1) {
      const x = (roll() - 0.5) * 1.8; const z = (roll() - 0.5) * 0.6;
      const tall = 0.7 + roll() * 0.6;
      part(at, "cone", i % 3 === 0 ? "#b3b873" : "#8fae72", [x, tall / 2, z], [0.1, tall, 0.1],
        { rz: (roll() - 0.5) * 0.3, cast: false });
    }
  }],
  [/driftwood/, (at) => driftwood(at)],
  [/bench/, (at) => {
    bench(at, 0, 0);
    part(at, "rod", "#d9786c", [0.6, 0.78, 0], [0.16, 0.42, 0.16]);
  }],
  [/palm/, (at, name) => { paintedPalm(at, 0, 0, 0.9, name.length); }],
  [/pines?-/, (at, name, tree) => {
    const clump = name.includes("hill");
    paintedTree(at, 0, 0, clump ? 0.62 : 0.85, tree);
    if (clump) { paintedTree(at, -1, 0.3, 0.45, tree); paintedTree(at, 1, 0.2, 0.5, tree); }
  }],
  [/barrel/, (at) => {
    part(at, "rod", WOOD, [0, 0.42, 0], [0.7, 0.84, 0.7]);
    for (const y of [0.18, 0.66]) part(at, "rod", DARK_WOOD, [0, y, 0], [0.74, 0.07, 0.74]);
    for (let i = 0; i < 6; i += 1) {
      part(at, "ball", "#d8667a", [Math.cos(i) * 0.18, 0.88, Math.sin(i) * 0.18], [0.2, 0.2, 0.2]);
    }
  }],
  [/crate/, (at) => { crate(at, 0.9); }],
  [/fence/, (at) => { fence(at, 0, 0, 2.4); }],
  [/fern/, (at, name) => {
    if (name.includes("rock")) rock(at, -0.4, -0.1, 0.55); ferns(at, name);
  }],
  [/stone|boulder|rock/, (at, name) => boulders(at, name, name.includes("path") ? 0.6 : 0.9)],
];

export function crate(at: Object3D, size: number): void {
  part(at, "box", "#c69a6c", [0, size / 2, 0], [size, size, size]);
  for (const y of [0.06, size - 0.06]) {
    part(at, "box", "#9a6f4c", [0, y, 0], [size + 0.05, 0.12, size + 0.05]);
  }
  for (const side of [-1, 1]) {
    part(at, "box", "#9a6f4c", [side * size / 2, size / 2, size / 2], [0.12, size, 0.08]);
  }
}

/** Builds the model for one authored prop, chosen from its art name. */
export function buildProp(
  parent: Object3D, name: string, x: number, z: number, tree: TreeKind,
): Object3D {
  const at = groupAt(parent, x, z); if (IN_THE_GAPS.test(name) || NO_STONE.test(name)) return at;
  const maker = MAKERS.find(([pattern]) => pattern.test(name));
  if (maker === undefined) rock(at, 0, 0, 0.8); else maker[1](at, name, tree);
  return at;
}
