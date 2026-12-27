// How the lens frames the title on any landscape screen. Pure numbers: the name
// sits across the top, and Fae and Maddie stand at fixed places on the screen,
// whatever its shape, so the menu in the lower left never covers any of them.

export const TITLE_FOV = 34;
export const EYE_HEIGHT = 2.5;
/** The sewn name, in metres: both words together, standing at z = 0. */
export const LETTERS = { left: -6.1, right: 6.1, bottom: 2.55, top: 5.22 } as const;
/** Where feet go, as fractions of the screen from its left and top. */
export const FAE_AT = { u: 0.775, v: 0.93 } as const;
export const MADDIE_AT = { u: 0.65, v: 0.935 } as const;
/** The ball of yarn lies past Fae, clear of her and of the edge. */
export const BALL_AT = { u: 0.922, v: 0.915 } as const;
/**
 * The yarn's way down from the "w": how far right of its end and how far down the
 * screen, in front of the lettering first, then on the grass.
 */
export const TAIL_DROP = [{ right: 0.009, down: 0.004 }, { right: 0.024, down: 0.033 },
  { right: 0.043, down: 0.11 },
  { right: 0.04, down: 0.21 }, { right: 0.022, down: 0.31 }] as const;
export const TAIL_LAID =
  [{ u: 0.935, v: 0.73 }, { u: 0.89, v: 0.8 }, { u: 0.875, v: 0.89 }] as const;
/** The frog comes up in the open, between the menu and Maddie. */
export const FROG_AT = { u: 0.555, v: 0.8 } as const;
/** Where the two trees stand: how far across the screen, and how far back. */
export const TREES_AT = { left: 0.11, right: 0.93, depth: -5 } as const;
/** A ladybird sits on a daisy between the menu and Maddie. */
export const LADYBIRD_AT = { u: 0.505, v: 0.945 } as const;
/** Friends already met wave from further up the field, by how far across the screen. */
export const FRIENDS_AT = { sue: 0.565, jordan: 0.64 } as const;
export const FRIENDS_DEPTH = -4;
/** Where no flower may stand (left, top, right, bottom), so none covers anybody's feet. */
export const NO_FLOWERS = [
  [FAE_AT.u - 0.06, 0.88, FAE_AT.u + 0.06, 1.1],
  [MADDIE_AT.u - 0.07, 0.88, MADDIE_AT.u + 0.07, 1.1],
  [BALL_AT.u - 0.045, 0.85, BALL_AT.u + 0.045, 0.98],
  [FROG_AT.u - 0.045, 0.77, FROG_AT.u + 0.045, 0.9],
  [LADYBIRD_AT.u - 0.028, 0.9, LADYBIRD_AT.u + 0.028, 1.1],
  [FRIENDS_AT.sue - 0.03, 0.55, FRIENDS_AT.sue + 0.03, 0.68],
  [FRIENDS_AT.jordan - 0.03, 0.55, FRIENDS_AT.jordan + 0.03, 0.68],
] as const;

export type Box = { left: number; top: number; right: number; bottom: number };

/** The first box under a finger. Small things get at least a fingertip to land on. */
export function pickBox<T extends { box: Box }>(
  x: number, y: number, list: readonly T[], finger = 44,
): T | null {
  return list.find(({ box }) => {
    const spareX = Math.max(0, finger - (box.right - box.left)) / 2;
    const spareY = Math.max(0, finger - (box.bottom - box.top)) / 2;
    return x >= box.left - spareX && x <= box.right + spareX &&
      y >= box.top - spareY && y <= box.bottom + spareY;
  }) ?? null;
}

/** The name's top edge; squarer screens have height to spare, so it hangs lower. */
const TOP = { wide: 0.065, square: 0.13 } as const; const WIDE = 0.82; const NEAREST = 13.8;
const TAN = Math.tan(TITLE_FOV * Math.PI / 360);

/** How far back the lens stands, and how far down the screen the picture is shifted. */
export function frameTitle(aspect: number): { distance: number; shift: number } {
  const distance = Math.max(NEAREST, (LETTERS.right - LETTERS.left) / (WIDE * 2 * TAN * aspect));
  const top = Math.min(TOP.square, TOP.wide + Math.max(0, 16 / 9 - aspect) * 0.2);
  const shift = top - 0.5 + (LETTERS.top - EYE_HEIGHT) / (2 * distance * TAN);
  return { distance, shift };
}

type Vector = { x: number; y: number; z: number };

/** Where a ray from the lens meets the ground. */
export function groundHit(
  from: Vector, along: Vector, height: (x: number, z: number) => number, pace = 0.02,
): Vector {
  let x = from.x; let z = from.z;
  for (let far = 1; far < 40; far += pace) {
    x = from.x + along.x * far; z = from.z + along.z * far;
    if (from.y + along.y * far <= height(x, z)) break;
  }
  return { x, y: height(x, z), z };
}
