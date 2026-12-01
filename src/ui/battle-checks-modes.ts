import { applyAtlasCrop } from "./atlas";
import { element, place, setAttribute, setStyle, svgElement } from "./dom";
import {
  chainIcon, clamp01, GRADE_GAP, PUFF_GAP, PUFF_SPACING, starIcon, SWOOSH_CYCLES, swooshIcon,
  type BattleCheckView, type TimingGrade,
} from "./battle-checks-helpers";
import type { ChainLook } from "../core";
export type ClassicBattleCheckView =
  Extract<BattleCheckView, { kind: "ring" | "charge" | "chain" | "catch" | "lean" }>;
export function isClassicCheckView(view: BattleCheckView): view is ClassicBattleCheckView {
  return view.kind === "ring" || view.kind === "charge" || view.kind === "chain" ||
    view.kind === "catch" || view.kind === "lean";
}
const hide = (node: HTMLElement | SVGSVGElement, hidden: boolean): void => {
  setStyle(node, "display", hidden ? "none" : "");
};
const syncProgress = (
  node: HTMLElement, now: number, max: number, label: string, text: string,
): void => {
  setAttribute(node, "aria-valuemax", String(max));
  setAttribute(node, "aria-valuenow", String(now));
  setAttribute(node, "aria-label", label); setAttribute(node, "aria-valuetext", text);
};
/** Builds and renders the 5 classic overlays (`ring`, `charge`, `chain`, `catch`, `lean`). */
export function createClassicBattleChecks(): {
  layers: readonly (HTMLElement | SVGSVGElement)[];
  render: (
    view: ClassicBattleCheckView | null,
    onGrade: (value: TimingGrade | null, x: number, y: number) => void,
  ) => void;
} {
  const ring = svgElement("svg", "battle-ring");
  ring.setAttribute("aria-hidden", "true");
  const rim = svgElement("circle", "battle-ring-rim");
  const ink = svgElement("circle", "battle-ring-ink");
  const target = svgElement("circle", "battle-ring-target");
  ring.append(rim, ink, target);

  const meter = element("div", "battle-charge-meter");
  meter.setAttribute("role", "progressbar"); meter.setAttribute("aria-valuemin", "0");
  meter.setAttribute("aria-valuemax", "100"); meter.setAttribute("aria-valuenow", "0");
  meter.setAttribute("aria-valuetext", "0% charged");
  meter.setAttribute("aria-label", "Charge meter");
  const fill = element("div", "battle-charge-fill");
  const goodBand = element("div", "battle-charge-good");
  const greatBand = element("div", "battle-charge-great");
  const tick = element("div", "battle-charge-tick");
  meter.append(fill, goodBand, greatBand, tick);

  const chain = element("div", "battle-chain");
  const chainTarget = element("div", "battle-chain-target");
  const beats = element("div", "battle-chain-beats");
  beats.setAttribute("role", "progressbar"); beats.setAttribute("aria-valuemin", "0");
  beats.setAttribute("aria-valuemax", "1"); beats.setAttribute("aria-valuenow", "0");
  beats.setAttribute("aria-valuetext", "0 of 1 beats hit");
  beats.setAttribute("aria-label", "Beat chain progress: 0 of 1");
  chain.append(chainTarget, beats);

  // A catch: three lane dots, the catch circle, and the toys in flight.
  const catchLayer = element("div", "battle-catch");
  catchLayer.setAttribute("role", "region");
  catchLayer.setAttribute("aria-label", "Toy catch lane");
  const laneDots = [0, 1, 2].map(() => element("span", "battle-catch-lane"));
  const catcher = element("div", "battle-catch-ring");
  const toys = element("div", "battle-catch-toys");
  catchLayer.append(...laneDots, catcher, toys);

  // A lean: swooshes blowing in at Fae, the balance track with the star on
  // it, and a dot per puff above the track.
  const leanLayer = element("div", "battle-lean");
  const swooshes = [0, 1, 2, 3].map(() => swooshIcon());
  const track = element("div", "battle-lean-track");
  const star = starIcon();
  const puffDots = element("div", "battle-lean-puffs");
  puffDots.setAttribute("role", "progressbar"); puffDots.setAttribute("aria-valuemin", "0");
  puffDots.setAttribute("aria-valuemax", "1"); puffDots.setAttribute("aria-valuenow", "0");
  puffDots.setAttribute("aria-valuetext", "0 of 1 gusts held");
  puffDots.setAttribute("aria-label", "Wind balance progress: 0 of 1");
  leanLayer.append(...swooshes, track, star, puffDots);

  const layers: readonly (HTMLElement | SVGSVGElement)[] = [
    ring, meter, chain, catchLayer, leanLayer,
  ];
  for (const node of layers) hide(node, true);

  const icons: HTMLElement[] = [];
  const toyNodes: { node: HTMLElement; src: string }[] = [];
  const dotNodes: HTMLElement[] = [];
  let iconLook: ChainLook | null = null;

  return {
    layers,
    render: (view, onGrade) => {
      hide(ring, view?.kind !== "ring");
      hide(meter, view?.kind !== "charge");
      hide(chain, view?.kind !== "chain");
      hide(catchLayer, view?.kind !== "catch");
      hide(leanLayer, view?.kind !== "lean");
      if (view === null) return;

      if (view.kind === "ring") {
        const size = view.radius * 2;
        setAttribute(ring, "width", String(size)); setAttribute(ring, "height", String(size));
        setAttribute(ring, "viewBox", `0 0 ${size} ${size}`);
        setStyle(ring, "left", `${view.x}px`); setStyle(ring, "top", `${view.y}px`);
        const c = String(view.radius);
        for (const node of [rim, ink, target]) {
          setAttribute(node, "cx", c); setAttribute(node, "cy", c);
        }
        const r = view.radius * (1 - clamp01(view.progress));
        setAttribute(rim, "r", String(r)); setAttribute(ink, "r", String(r));
        setAttribute(target, "r", String(view.radius * (1 - clamp01(view.target))));
        onGrade(view.grade, view.x, view.y - view.radius * (1 - view.target) - GRADE_GAP);
      } else if (view.kind === "charge") {
        place(meter, view);
        const fillRatio = clamp01(view.fill);
        const pct = Math.round(fillRatio * 100);
        setStyle(fill, "height", `${fillRatio * 100}%`);
        syncProgress(meter, pct, 100, "Charge meter", `${pct}% charged`);
        setStyle(goodBand, "bottom", `${view.good[0] * 100}%`);
        setStyle(goodBand, "height", `${(view.good[1] - view.good[0]) * 100}%`);
        setStyle(greatBand, "bottom", `${view.great[0] * 100}%`);
        setStyle(greatBand, "height", `${(view.great[1] - view.great[0]) * 100}%`);
        setStyle(tick, "bottom", `${view.great[0] * 100}%`);
        onGrade(view.grade, view.x + view.width / 2, view.y - GRADE_GAP);
      } else if (view.kind === "catch") {
        const laneY = (lane: number): number => view.lanes[lane] ?? view.lanes[1];
        laneDots.forEach((dot, lane) => {
          setStyle(dot, "left", `${view.catcherX}px`);
          setStyle(dot, "top", `${laneY(lane)}px`);
        });
        setStyle(catcher, "left", `${view.catcherX}px`);
        setStyle(catcher, "top", `${laneY(view.catcher)}px`);
        setStyle(catcher, "width", `${view.radius * 2}px`);
        setStyle(catcher, "height", `${view.radius * 2}px`);
        while (toyNodes.length < view.toys.length) {
          const node = element("span", "battle-catch-toy");
          node.setAttribute("aria-hidden", "true");
          toys.append(node);
          toyNodes.push({ node, src: "" });
        }
        toyNodes.forEach((item, index) => {
          const toy = view.toys[index];
          item.node.hidden = toy === undefined || !toy.appeared || toy.image === null;
          if (toy === undefined || toy.image === null) return;
          // A new battle's toys may be another critter's: crop only on change.
          const key = `${toy.image.src}#${toy.image.frame.x},${toy.image.frame.y}`;
          if (item.src !== key) {
            applyAtlasCrop(item.node, toy.image);
            item.src = key;
          }
          item.node.classList.toggle("is-hit", toy.result === "hit");
          item.node.classList.toggle("is-miss", toy.result === "miss");
          setStyle(item.node, "width", `${toy.width}px`);
          setStyle(item.node, "height", `${toy.height}px`);
          const p = clamp01(toy.progress);
          setStyle(item.node, "left", `${view.fromX + (view.catcherX - view.fromX) * p}px`);
          setStyle(item.node, "top", `${laneY(toy.lane)}px`);
        });
        onGrade(view.grade, view.catcherX, laneY(view.catcher) - view.radius - GRADE_GAP);
      } else if (view.kind === "lean") {
        const { x, y, width, height } = view.track;
        place(track, view.track);
        setAttribute(star, "width", String(2 * height));
        setAttribute(star, "height", String(2 * height));
        setStyle(star, "left", `${x + Math.max(-1, Math.min(1, view.balance)) * width / 2}px`);
        setStyle(star, "top", `${y}px`);
        while (dotNodes.length < view.puffs.length) {
          const dot = element("span", "battle-lean-puff");
          dot.setAttribute("aria-hidden", "true");
          puffDots.append(dot);
          dotNodes.push(dot);
        }
        let held = 0;
        dotNodes.forEach((dot, index) => {
          const puff = view.puffs[index];
          dot.hidden = puff === undefined;
          if (puff === undefined) return;
          if (puff.result === "hit") held += 1;
          dot.classList.toggle("is-blowing", puff.blowing);
          dot.classList.toggle("is-hit", puff.result === "hit");
          dot.classList.toggle("is-miss", puff.result === "miss");
          setStyle(dot, "left", `${x + (index - (view.puffs.length - 1) / 2) * PUFF_SPACING}px`);
          setStyle(dot, "top", `${y - height / 2 - PUFF_GAP}px`);
        });
        const puffTotal = view.puffs.length;
        syncProgress(
          puffDots, held, Math.max(1, puffTotal),
          `Wind balance progress: ${held} of ${puffTotal}`, `${held} of ${puffTotal} gusts held`,
        );
        // The puff blowing now: three swooshes, four when it pushes harder,
        // each drifting its length in toward Fae and fading as it goes.
        const blowing = view.puffs.find((puff) => puff.blowing);
        const rows = blowing === undefined ? 0 : blowing.force >= 0.5 ? 4 : 3;
        swooshes.forEach((swoosh, row) => {
          const rowY = view.wind.rows[row];
          hide(swoosh, blowing === undefined || row >= rows || rowY === undefined);
          if (blowing === undefined || rowY === undefined) return;
          const phase = (blowing.progress * SWOOSH_CYCLES + row * 0.29) % 1;
          setAttribute(swoosh, "width", String(view.wind.length));
          setAttribute(swoosh, "height", String(view.wind.length / 3));
          setStyle(swoosh, "left", `${view.wind.x - phase * view.wind.length}px`);
          setStyle(swoosh, "top", `${rowY}px`);
          setStyle(swoosh, "opacity", String(Math.sin(Math.PI * phase)));
        });
        // Over Fae's head: above the track it would run into the HUD.
        onGrade(view.grade, x, y + 3 * height);
      } else {
        setStyle(chain, "left", "0px");
        setStyle(chain, "top", "0px");
        setStyle(chainTarget, "left", `${view.to.x}px`);
        setStyle(chainTarget, "top", `${view.to.y}px`);
        setStyle(chainTarget, "width", `${view.radius * 2}px`);
        setStyle(chainTarget, "height", `${view.radius * 2}px`);
        // A new chain may bring a different look, or fewer beats.
        if (iconLook !== view.look) {
          for (const icon of icons) icon.remove();
          icons.length = 0;
          iconLook = view.look;
        }
        while (icons.length < view.beats.length) {
          const icon = element("span", "battle-chain-beat");
          icon.setAttribute("aria-hidden", "true");
          icon.append(chainIcon(view.look));
          beats.append(icon);
          icons.push(icon);
        }
        let hits = 0;
        icons.forEach((icon, index) => {
          const beat = view.beats[index];
          icon.hidden = beat === undefined || !beat.appeared;
          if (beat === undefined) return;
          if (beat.result === "hit") hits += 1;
          icon.classList.toggle("is-hit", beat.result === "hit");
          icon.classList.toggle("is-miss", beat.result === "miss");
          const p = clamp01(beat.progress);
          setStyle(icon, "left", `${view.from.x + (view.to.x - view.from.x) * p}px`);
          setStyle(icon, "top", `${view.from.y + (view.to.y - view.from.y) * p}px`);
        });
        const beatTotal = view.beats.length;
        syncProgress(
          beats, hits, Math.max(1, beatTotal),
          `Beat chain progress: ${hits} of ${beatTotal}`, `${hits} of ${beatTotal} beats hit`,
        );
        onGrade(view.grade, view.to.x, view.to.y - view.radius - GRADE_GAP);
      }
    },
  };
}
