import { describe, expect, it } from "vitest";
import {
  cornerBalloon, nearest, placeBalloon, placeChoices, tailPoints, type Box, type Head,
} from "../../../src/view3d/balloon-layout";

const desktop: Box = { x: 26, y: 44, w: 1228, h: 650 };
const phone: Box = { x: 26, y: 30, w: 822, h: 346 };

const covers = (box: Box, { x, y, r }: Head): boolean => {
  const edge = nearest(box, { x, y }); return Math.hypot(edge.x - x, edge.y - y) < r;
};

describe("speech balloon placement", () => {
  const size = { w: 420, h: 150 };
  const rooms: [string, Box, number, { w: number; h: number }][] = [
    ["desktop", desktop, 60, size], ["phone", phone, 34, { w: 300, h: 102 }],
  ];
  for (const [name, room, r, paper] of rooms) {
    it(`keeps every face in view wherever the speaker stands (${name})`, () => {
      for (const across of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        for (const down of [0.3, 0.5, 0.7]) {
          const speaker = { x: room.x + room.w * across, y: room.y + room.h * down, r };
          const fae = { x: speaker.x + r * 2, y: speaker.y + r * 1.2, r };
          const at = placeBalloon(paper, speaker, [fae], room); const box = { ...at, ...paper };
          expect(covers(box, speaker)).toBe(false); expect(covers(box, fae)).toBe(false);
          expect(at.x).toBeGreaterThanOrEqual(room.x);
          expect(at.y).toBeGreaterThanOrEqual(room.y);
          expect(at.x + paper.w).toBeLessThanOrEqual(room.x + room.w + 0.01);
          expect(at.y + paper.h).toBeLessThanOrEqual(room.y + room.h + 0.01);
        }
      }
    });
  }

  it("stays put while the speaker sways, and moves once it would hide a face", () => {
    const speaker = { x: 600, y: 330, r: 60 };
    const now = placeBalloon(size, speaker, [], desktop);
    expect(placeBalloon(size, { ...speaker, x: 612 }, [], desktop, now)).toEqual(now);
    const under = { x: now.x + size.w / 2, y: now.y + size.h / 2, r: 60 };
    expect(placeBalloon(size, under, [], desktop, now)).not.toEqual(now);
  });

  it("never runs the tail across somebody standing beside the speaker", () => {
    const mom = { x: 590, y: 260, r: 60 }; const fae = { x: 690, y: 330, r: 62 };
    const at = placeBalloon(size, mom, [fae], desktop); const box = { ...at, ...size };
    const tail = tailPoints(box, mom); if (tail === null) throw new Error("no tail");
    const [a, b, tip] = tail; const root = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    for (let t = 0; t <= 1; t += 0.05) {
      const x = root.x + (tip.x - root.x) * t; const y = root.y + (tip.y - root.y) * t;
      expect(Math.hypot(x - fae.x, y - fae.y)).toBeGreaterThan(fae.r);
    }
  });

  it("steps off the landmark a scene is about, and still keeps every face", () => {
    // The finale on a small touch screen: the Ancient Tree's trunk stands beside Fae.
    const paper = { w: 283, h: 102 };
    const fae = { x: 496, y: 344, r: 17 };
    const friends = [[424, 362, 19], [360, 329, 16], [415, 363, 15], [321, 299, 13], [50, 280, 11],
      [210, 271, 10], [710, 303, 13], [550, 339, 13]]
      .map(([x = 0, y = 0, r = 0]) => ({ x, y, r }));
    const trunk = { x: 375, y: 226, w: 54, h: 91 };
    const hides = (at: { x: number; y: number }): number =>
      Math.max(0, Math.min(at.x + paper.w, trunk.x + trunk.w) - Math.max(at.x, trunk.x)) *
      Math.max(0, Math.min(at.y + paper.h, trunk.y + trunk.h) - Math.max(at.y, trunk.y));
    const before = placeBalloon(paper, fae, friends, phone);
    expect(hides(before)).toBeGreaterThan(0);
    // It moves even if it was already up there.
    const at = placeBalloon(paper, fae, friends, phone, before, [trunk]);
    expect(hides(at)).toBe(0);
    for (const head of [fae, ...friends]) expect(covers({ ...at, ...paper }, head)).toBe(false);
  });

  it("keeps the foot of the tail on the paper wherever the speaker is", () => {
    const box = { x: 300, y: 150, w: 260, h: 90 };
    for (let turn = 0; turn < 360; turn += 5) {
      const a = turn * Math.PI / 180;
      const head = { x: 430 + Math.cos(a) * 320, y: 195 + Math.sin(a) * 230, r: 34 };
      for (const { x, y } of tailPoints(box, head)?.slice(0, 2) ?? []) {
        expect(x).toBeGreaterThan(box.x); expect(x).toBeLessThan(box.x + box.w);
        expect(y).toBeGreaterThan(box.y); expect(y).toBeLessThan(box.y + box.h);
      }
    }
  });

  it("ends the tail just outside the speaker's head", () => {
    const head = { x: 640, y: 400, r: 60 };
    const tail = tailPoints({ x: 200, y: 80, w: 400, h: 150 }, head);
    const tip = tail?.[2] ?? { x: 0, y: 0 };
    const away = Math.hypot(tip.x - head.x, tip.y - head.y);
    expect(away).toBeGreaterThan(head.r); expect(away).toBeLessThan(head.r * 1.2);
    expect(tailPoints({ x: 560, y: 330, w: 400, h: 150 }, head)).toBeNull();
  });

  it("keeps to one corner while the camera shows something, unless that hides a face", () => {
    const paper = { w: 300, h: 102 }; const corner = { x: phone.x, y: phone.y };
    const middle = { x: 437, y: 200, r: 40 };
    expect(cornerBalloon(paper, [middle], phone)).toEqual(corner);
    // Somebody brushing past the edge of it isn't worth moving for mid-sentence.
    const passing = { x: corner.x + paper.w + 2, y: 90, r: 20 };
    expect(cornerBalloon(paper, [middle, passing], phone, corner)).toEqual(corner);
    const behind = { x: corner.x + 150, y: corner.y + 50, r: 20 };
    const moved = cornerBalloon(paper, [middle, behind], phone, corner);
    for (const head of [middle, behind]) expect(covers({ ...moved, ...paper }, head)).toBe(false);
    expect(cornerBalloon(paper, [middle], phone, moved)).toEqual(moved);
  });

  it("lists answers clear of the balloon and of faces", () => {
    const balloon = { x: 800, y: 480, w: 420, h: 150 };
    const at = placeChoices({ w: 340, h: 200 }, balloon, [], desktop);
    expect(at.x + 340 <= balloon.x || at.y + 200 <= balloon.y).toBe(true);
    const face = { x: 1080, y: 560, r: 70 };
    const box = { ...placeChoices({ w: 340, h: 200 }, { x: 40, y: 50, w: 300, h: 120 }, [face],
      desktop), w: 340, h: 200 };
    expect(covers(box, face)).toBe(false);
  });
});
