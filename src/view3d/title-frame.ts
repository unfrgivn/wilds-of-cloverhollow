// How the lens frames the title on any landscape screen. Pure numbers: the name
// sits across the top, and Fae and Maddie stand at fixed places on the screen,
// whatever its shape, so the menu in the lower left never covers any of them.

export const TITLE_FOV = 34;
export const EYE_HEIGHT = 2.5;
/** The sewn name, in metres: both words together, standing at z = 0. */
export const LETTERS = { left: -5.6, right: 5.8, bottom: 2.62, top: 6.08 } as const;
/** Where feet go, as fractions of the screen from its left and top. */
export const FAE_AT = { u: 0.8, v: 0.93 } as const;
export const MADDIE_AT = { u: 0.665, v: 0.935 } as const;
/** The lucky clover grows between the menu and Maddie. */
export const CLOVER_AT = { u: 0.525, v: 0.915 } as const;
/** Friends already met wave from further up the field, by how far across the screen. */
export const FRIENDS_AT = { sue: 0.6, jordan: 0.69 } as const;
export const FRIENDS_DEPTH = -4;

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
  from: Vector, along: Vector, height: (x: number, z: number) => number,
): Vector {
  let x = from.x; let z = from.z;
  for (let far = 1; far < 40; far += 0.02) {
    x = from.x + along.x * far; z = from.z + along.z * far;
    if (from.y + along.y * far <= height(x, z)) break;
  }
  return { x, y: height(x, z), z };
}
