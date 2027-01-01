import type { PerspectiveCamera } from "three";
import type { Point, State, World } from "../core";
import { isReducedMotionActive } from "../platform/reduced-motion";
import { setStyle, svgElement } from "../ui/dom";
import type { DialogueView } from "../ui/sticker";
import type { AreaScene } from "./area-scene";
import {
  cornerBalloon, placeBalloon, placeChoices, tailPoints, type Box, type Head,
} from "./balloon-layout";
import { findSpeaker } from "./speaker";

export type Balloon = {
  /** Moves the dialogue box beside whoever talks and points its tail at them. */
  place: (box: HTMLElement, view: DialogueView, state: State, scene: AreaScene | null) => void;
};

const points = (list: readonly Point[]): string =>
  list.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** Seconds a balloon in a corner may hide somebody before it moves. */
const PATIENCE = 0.8;

/** Cuts the paper behind a line of dialogue. Nothing about it is quite square. */
export function createBalloon(world: World, camera: PerspectiveCamera): Balloon {
  const paper = svgElement("svg", "pop-paper"); paper.setAttribute("aria-hidden", "true");
  const shade = svgElement("g", "pop-shade", paper);
  const sheet = svgElement("g", "pop-sheet", paper);
  const shapes = [shade, sheet].map((group) => ({
    card: svgElement("polygon", "", group), tail: svgElement("polygon", "", group),
  }));
  let line = ""; let talker = ""; let at: Point | null = null; let goal: Point | null = null;
  let shown = false; let hiding = 0; let answers = ""; let last = performance.now();

  // CSS keeps this empty box clear of notches and touch buttons.
  const room = document.createElement("div"); room.className = "pop-room";

  /** Trims the paper to the widest line, so wrapping never leaves a blank strip. */
  const fit = (box: HTMLElement): void => {
    const words = box.querySelector(".sticker-text-full"); if (words === null) return;
    const range = document.createRange(); range.selectNodeContents(words);
    setStyle(box, "--tight", `${Math.ceil(range.getBoundingClientRect().width) + 1}px`);
  };

  const draw = (box: Box, head: Head | null): void => {
    const { w, h } = box; const lean = Math.min(12, w * 0.03);
    const card = [
      { x: -4, y: 7 }, { x: w * 0.46, y: -3 }, { x: w + 2, y: 3 }, { x: w + 8 - lean, y: h * 0.6 },
      { x: w + 5, y: h + 2 }, { x: w * 0.38, y: h - 3 }, { x: -9, y: h + 5 }, { x: 1, y: h * 0.4 },
    ];
    const tail = head === null ? null : tailPoints(box, head);
    for (const shape of shapes) {
      shape.card.setAttribute("points", points(card));
      shape.tail.setAttribute("points", tail === null ? ""
        : points(tail.map(({ x, y }) => ({ x: x - box.x, y: y - box.y }))));
    }
  };

  return {
    place: (box, view, state, scene) => {
      if (paper.parentElement !== box) { box.prepend(paper); box.after(room); }
      const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const { x, y, width: w, height: h } = room.getBoundingClientRect();
      const free = { x, y, w, h };
      const cast = scene === null || state.battle !== null || state.arcade !== null
        ? { speaker: null, others: [], keep: [] }
        : findSpeaker(world, state, scene, camera, view.speaker);
      const who = view.speaker ?? "";
      const fresh = who !== talker || at === null || line === "";
      if (`${who}|${view.text}` !== line) {
        line = `${who}|${view.text}`; talker = who; shown = false; hiding = 0;
        // Longer lines get wider paper, so a balloon stays a balloon and never a banner.
        setStyle(box, "--tight", "auto");
        const wide = Math.min(27, Math.max(12, Math.sqrt(view.text.length) * 2));
        setStyle(box, "--wide", `${wide.toFixed(1)}em`);
        fit(box);
        box.classList.remove("pop-in");
        if (fresh) { void box.offsetWidth; box.classList.add("pop-in"); }
      }
      const size = { w: box.offsetWidth, h: box.offsetHeight };
      // While the camera shows something, the words pop up in a corner and keep to it until
      // the line is done: nobody can read a balloon that runs after Fae.
      const begins = !shown &&
        (state.dialogue?.look !== undefined || (scene?.errandAt() ?? null) !== null);
      shown ||= begins;
      const heads = cast.speaker === null ? cast.others : [cast.speaker, ...cast.others];
      if (shown) {
        const corner = cornerBalloon(size, heads, free, goal);
        const still = goal !== null && Math.hypot(corner.x - goal.x, corner.y - goal.y) < 1;
        hiding = still ? 0 : hiding + dt;
        // Somebody passing behind it is soon gone again.
        if (begins || goal === null || hiding > PATIENCE) goal = corner;
      } else {
        // Narration has no mouth to point at, so it rests along the bottom.
        goal = cast.speaker === null
          ? { x: free.x + (free.w - size.w) / 2, y: free.y + free.h - size.h }
          : placeBalloon(size, cast.speaker, cast.others, free, fresh ? null : goal, cast.keep);
      }
      const jumps = fresh || begins || at === null || isReducedMotionActive();
      const ease = jumps ? 1 : 1 - Math.exp(-dt * 9);
      const from = at ?? goal;
      at = { x: from.x + (goal.x - from.x) * ease, y: from.y + (goal.y - from.y) * ease };
      setStyle(box, "left", `${at.x.toFixed(1)}px`); setStyle(box, "top", `${at.y.toFixed(1)}px`);
      draw({ ...at, ...size }, shown ? null : cast.speaker);

      const list = box.querySelector<HTMLElement>(".sticker-choices");
      const key = view.choices.length === 0 ? "" : `${line}|${innerWidth}x${innerHeight}`;
      if (list === null || key === answers) return;
      answers = key; if (key === "") return;
      // Answers never move once they are up: somebody may be about to press one.
      const spot = placeChoices(
        { w: list.offsetWidth, h: list.offsetHeight }, { ...goal, ...size }, heads, free);
      setStyle(list, "left", `${spot.x.toFixed(1)}px`);
      setStyle(list, "top", `${spot.y.toFixed(1)}px`);
    },
  };
}
