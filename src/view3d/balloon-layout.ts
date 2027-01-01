import type { Point } from "../core";

/** A face on screen, in CSS pixels. */
export type Head = Point & { r: number };
export type Box = Point & { w: number; h: number };
export type Size = { w: number; h: number };

/** How far the paper likes to be from the middle of a face, in head radii. */
const TAIL = 2.3;
/** The paper is cut askew: this far in, it is there whatever the slant. */
const HEM = 8;
const COLUMNS = 13;
const ROWS = 9;
/** What hiding all of a landmark costs: less than a face, more than a short walk. */
const LANDMARK = 7;
/** A new spot has to be this much better before a balloon that is already up moves. */
const STAY = 0.9;

const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

const face = ({ x, y, r }: Head): Box => ({ x: x - r, y: y - r, w: r * 2, h: r * 2 });
const body = ({ x, y, r }: Head): Box => ({ x: x - r * 0.8, y: y + r, w: r * 1.6, h: r * 2 });

/** How much of somebody the paper hides: a whole face is 1, and a body much less. */
const covering = (box: Box, head: Head): number =>
  overlap(box, face(head)) / (4 * head.r * head.r) +
  0.16 * overlap(box, body(head)) / (3.2 * head.r * head.r);

/** The part of the box closest to a point. */
export function nearest(box: Box, at: Point): Point {
  return {
    x: Math.min(Math.max(at.x, box.x), box.x + box.w),
    y: Math.min(Math.max(at.y, box.y), box.y + box.h),
  };
}

/** How deep a line from the paper to the speaker's cheek cuts into somebody else, 0 to 1. */
function crossing(from: Point, speaker: Head, other: Head): number {
  const dx = speaker.x - from.x; const dy = speaker.y - from.y;
  const long = Math.hypot(dx, dy); const reach = long - speaker.r;
  if (reach <= 0) return 0;
  const along = ((other.x - from.x) * dx + (other.y - from.y) * dy) / long;
  const t = Math.min(Math.max(along, 0), reach) / long;
  const off = Math.hypot(from.x + dx * t - other.x, from.y + dy * t - other.y);
  return Math.max(0, 1 - off / other.r);
}

/** Higher is worse: covering faces most of all, then bodies, then sitting far from the speaker. */
export function balloonCost(
  box: Box, speaker: Head, others: readonly Head[], keep: readonly Box[] = [],
): number {
  let cost = 0;
  for (const head of [speaker, ...others]) {
    cost += (head === speaker ? 9 : 6) * covering(box, head);
  }
  for (const thing of keep) cost += LANDMARK * overlap(box, thing) / (thing.w * thing.h);
  const edge = nearest(box, speaker);
  const gap = Math.hypot(edge.x - speaker.x, edge.y - speaker.y) / speaker.r;
  // A tail across somebody else's face looks like their line.
  for (const other of others) cost += 5 * crossing(edge, speaker, other);
  // Room for a tail, but not a long walk from the mouth to the words.
  cost += gap < TAIL ? (TAIL - gap) * 2 : (gap - TAIL) * 0.45;
  // People read the balloon first when it is level with the speaker or above.
  cost += Math.max(0, box.y + box.h / 2 - speaker.y) / speaker.r * 0.25;
  return cost;
}

/**
 * Where a balloon goes inside `room` so its speaker, everybody near and whatever the scene
 * is about (`keep`) stay in view.
 */
export function placeBalloon(
  size: Size, speaker: Head, others: readonly Head[], room: Box, now: Point | null = null,
  keep: readonly Box[] = [],
): Point {
  const spanX = Math.max(0, room.w - size.w); const spanY = Math.max(0, room.h - size.h);
  let best = { x: room.x, y: room.y }; let least = Infinity;
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const x = room.x + (spanX * column) / (COLUMNS - 1);
      const y = room.y + (spanY * row) / (ROWS - 1);
      const cost = balloonCost({ x, y, ...size }, speaker, others, keep);
      if (cost < least) { least = cost; best = { x, y }; }
    }
  }
  if (now === null) return best;
  const kept = {
    x: Math.min(Math.max(now.x, room.x), room.x + spanX),
    y: Math.min(Math.max(now.y, room.y), room.y + spanY),
  };
  return balloonCost({ ...kept, ...size }, speaker, others, keep) < least + STAY ? kept : best;
}

/**
 * The corner a balloon keeps to while the camera shows something: the top left, or the next
 * one that is clear. It stays there for as long as it isn't hiding half of somebody's face.
 */
export function cornerBalloon(
  size: Size, heads: readonly Head[], room: Box, now: Point | null = null,
): Point {
  const right = room.x + room.w - size.w; const low = room.y + room.h - size.h;
  const corners = [
    { x: room.x, y: room.y }, { x: right, y: room.y }, { x: room.x, y: low }, { x: right, y: low },
  ];
  const hides = (at: Point): number =>
    Math.max(0, ...heads.map((head) => covering({ ...at, ...size }, head)));
  const kept = now === null ? undefined
    : corners.find(({ x, y }) => Math.hypot(x - now.x, y - now.y) < 1);
  if (kept !== undefined && hides(kept) < 0.5) return kept;
  return corners.find((at) => hides(at) < 0.15) ??
    corners.reduce((a, b) => (hides(b) < hides(a) ? b : a));
}

/** The corner of the room where a list of answers covers the least. */
export function placeChoices(
  size: Size, balloon: Box, heads: readonly Head[], room: Box,
): Point {
  const right = room.x + room.w - size.w; const low = room.y + room.h - size.h;
  const middle = room.y + (room.h - size.h) / 2;
  const spots = [
    { x: right, y: low }, { x: room.x, y: low }, { x: room.x + (room.w - size.w) / 2, y: low },
    { x: right, y: middle }, { x: room.x, y: middle }, { x: right, y: room.y }, room,
  ];
  let best = { x: right, y: low }; let least = Infinity;
  spots.forEach(({ x, y }, index) => {
    const box = { x, y, ...size };
    let cost = index * 0.04 + 12 * overlap(box, balloon) / (size.w * size.h);
    for (const head of heads) {
      cost += 6 * overlap(box, face(head)) / (4 * head.r * head.r);
      cost += overlap(box, body(head)) / (3.2 * head.r * head.r);
    }
    if (cost < least) { least = cost; best = { x, y }; }
  });
  return best;
}

/** The balloon's tail as three points: two inside the paper, then the tip by the face. */
export function tailPoints(box: Box, head: Head): [Point, Point, Point] | null {
  const inset = Math.min(34, box.w / 3, box.h / 3);
  const root = nearest({
    x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2,
  }, head);
  const dx = head.x - root.x; const dy = head.y - root.y; const reach = Math.hypot(dx, dy);
  if (reach < head.r + inset * 0.8) return null;
  const ux = dx / reach; const uy = dy / reach; const half = Math.min(42, inset * 1.25);
  const tip = reach - head.r * 1.08;
  // Near a corner the foot of the tail would stick out past the paper's own edge.
  const paper = { x: box.x + HEM, y: box.y + HEM, w: box.w - HEM * 2, h: box.h - HEM * 2 };
  return [
    nearest(paper, { x: root.x - uy * half, y: root.y + ux * half }),
    nearest(paper, { x: root.x + uy * half, y: root.y - ux * half }),
    { x: root.x + ux * tip, y: root.y + uy * tip },
  ];
}
