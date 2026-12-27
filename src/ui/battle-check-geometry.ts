import type { Point } from "../core";

type BoxRect = { x: number; y: number; width: number; height: number };

export type BattleCheckGeometryV2 =
  | { kind: "which-one"; x: number; y: number; cupSize: number; cupSpacing: number; hintAt: Point }
  | { kind: "whack"; x: number; y: number; slotSize: number; spread: number; hintAt: Point }
  | { kind: "spin-snag"; rect: BoxRect; hintAt: Point };

// Where a battle check is drawn, in CSS px (spec 8.1); `hintAt` is the hint sticker's top centre.
export type BattleCheckGeometry =
  | { kind: "ring"; x: number; y: number; radius: number; hintAt: Point }
  | { kind: "charge"; x: number; y: number; width: number; height: number; hintAt: Point }
  | { kind: "chain"; from: Point; to: Point; radius: number; hintAt: Point }
  | {
      kind: "catch"; lanes: [number, number, number]; fromX: number; catcherX: number;
      radius: number; toyScale: number; hintAt: Point;
    }
  | {
      kind: "lean"; track: BoxRect; wind: { x: number; rows: number[]; length: number };
      hintAt: Point;
    }
  | {
      kind: "trace"; rect: BoxRect; brush: Point; points: Point[];
      checkpoint: number; hintAt: Point;
    }
  | { kind: "peekaboo"; x: number; y: number; track: BoxRect; hintAt: Point }
  | { kind: "echo"; x: number; y: number; hintAt: Point }
  | BattleCheckGeometryV2;
