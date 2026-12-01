import "./battle-checks-mid.css";
import { element, place, setAttribute, setStyle, setText, svgElement } from "./dom";
import {
  clamp01, echoChimeMeta, peekabooEyesIcon, peekabooLabels, peekabooStarIcon, PUFF_SPACING,
  tracePathData, type BattleCheckView, type TimingGrade,
} from "./battle-checks-helpers";
import { bindAccessibleActionButton } from "./battle-checks-v2-meta";
import type { EchoNote } from "../core";

export type MidBattleCheckView = Extract<BattleCheckView, { kind: "trace" | "peekaboo" | "echo" }>;
export function isMidCheckView(view: BattleCheckView): view is MidBattleCheckView {
  return view.kind === "trace" || view.kind === "peekaboo" || view.kind === "echo";
}
const CHECK_KIND_TAGS: Record<BattleCheckView["kind"], string> = {
  ring: "✦ RING", charge: "⚡ CHARGE", chain: "★ CHAIN", catch: "🧤 CATCH", lean: "🍃 BALANCE",
  trace: "🎨 TRACE", peekaboo: "👀 PEEKABOO", echo: "♪ ECHO",
  "which-one": "🎪 WHICH CUP", whack: "🔨 WHACK", "spin-snag": "➰ SPIN-SNAG",
};
/** Returns the high-contrast pill badge label identifying a battle action-check mechanic. */
export function battleCheckKindTag(kind: BattleCheckView["kind"]): string {
  return CHECK_KIND_TAGS[kind];
}
const hide = (node: HTMLElement | SVGSVGElement, hidden: boolean): void => {
  setStyle(node, "display", hidden ? "none" : "");
};
function makeProgress(
  cls: string, parent: HTMLElement, label: string, max = 1, now = 0, text = `${now} of ${max}`,
): HTMLDivElement {
  const node = element("div", cls, parent);
  node.setAttribute("role", "progressbar"); node.setAttribute("aria-valuemin", "0");
  node.setAttribute("aria-valuemax", String(max)); node.setAttribute("aria-valuenow", String(now));
  node.setAttribute("aria-label", label); node.setAttribute("aria-valuetext", text);
  return node;
}
function makeStatus(cls: string, parent: HTMLElement): HTMLSpanElement {
  const node = element("span", cls, parent);
  node.setAttribute("role", "status"); node.setAttribute("aria-live", "polite");
  node.setAttribute("aria-atomic", "true");
  return node;
}
function setDotProgress(
  node: HTMLElement, done: number, total: number, prefix: string, unit: string,
): void {
  setAttribute(node, "aria-valuemax", String(Math.max(1, total)));
  setAttribute(node, "aria-valuenow", String(done));
  setAttribute(node, "aria-label", `${prefix}: ${done} of ${total}`);
  setAttribute(node, "aria-valuetext", `${done} of ${total} ${unit}`);
}
function syncDots(parent: HTMLElement, pool: HTMLElement[], count: number, cls: string): void {
  while (pool.length < count) {
    const dot = element("span", cls, parent);
    dot.setAttribute("aria-hidden", "true"); pool.push(dot);
  }
  while (pool.length > count) pool.pop()?.remove();
}
/** Builds and renders the 3 mid-tier battle check overlays (`trace`, `peekaboo`, `echo`). */
export function createMidBattleChecks(onEchoNote: (note: EchoNote) => void): {
  layers: readonly HTMLElement[];
  render: (
    view: MidBattleCheckView | null,
    onGrade: (value: TimingGrade | null, x: number, y: number) => void,
  ) => void;
} {
  const traceLayer = element("div", "battle-trace");
  const traceSvg = svgElement("svg", "battle-trace-svg", traceLayer);
  traceSvg.setAttribute("aria-hidden", "true");
  const tracePath = svgElement("path", "battle-trace-path", traceSvg);
  const tracePaint = svgElement("path", "battle-trace-paint", traceSvg);
  const traceDots = makeProgress(
    "battle-trace-dots", traceLayer, "Paint trace progress: 0 of 1", 1, 0, "0 of 1 points traced",
  );
  const traceBrush = element("div", "battle-trace-brush", traceLayer);
  const traceDry = element("div", "battle-trace-dry", traceLayer);
  const peekabooLayer = element("div", "battle-peekaboo");
  const peekabooBadge = element("div", "battle-peekaboo-badge", peekabooLayer);
  peekabooBadge.append(peekabooEyesIcon());
  const peekabooStatusLabel = makeStatus("battle-peekaboo-status", peekabooBadge);
  const peekabooTrack = makeProgress(
    "battle-peekaboo-track", peekabooLayer, "Peekaboo sneak progress", 100, 0, "0% sneaked",
  );
  const peekabooFill = element("div", "battle-peekaboo-fill", peekabooTrack);
  const peekabooStar = peekabooStarIcon(); peekabooLayer.append(peekabooStar);
  const peekabooDots = element("div", "battle-peekaboo-dots", peekabooLayer);
  const echoLayer = element("div", "battle-echo");
  const echoHead = element("div", "battle-echo-head", echoLayer);
  const echoDots = makeProgress(
    "battle-echo-dots", echoHead, "Echo melody progress: 0 of 1", 1, 0, "0 of 1 notes matched",
  );
  const echoPhase = makeStatus("battle-echo-phase", echoHead);
  const echoTimer = makeProgress(
    "battle-echo-timer", echoLayer, "Echo chime time remaining", 100, 100, "100% time left",
  );
  const echoTimeFill = element("div", "battle-echo-time-fill", echoTimer);
  const echoPad = element("div", "battle-echo-pad", echoLayer);
  const echoChimeButtons: HTMLButtonElement[] = echoChimeMeta.map((meta) => {
    const button = element("button", `battle-echo-chime battle-echo-chime-${meta.key}`, echoPad);
    button.type = "button"; button.dataset.note = String(meta.note);
    button.setAttribute("aria-label", `${meta.label} chime (${meta.dir})`);
    button.title = `${meta.label} chime (${meta.dir})`;
    const arrow = element("span", "battle-echo-arrow", button);
    arrow.setAttribute("aria-hidden", "true"); arrow.textContent = meta.arrow;
    element("span", "battle-echo-name", button).textContent = meta.label;
    bindAccessibleActionButton(button, () => onEchoNote(meta.note));
    return button;
  });
  const layers: readonly HTMLElement[] = [traceLayer, peekabooLayer, echoLayer];
  for (const node of layers) hide(node, true);
  const traceDotNodes: HTMLElement[] = [], peekDotNodes: HTMLElement[] = [];
  const echoDotNodes: HTMLElement[] = [];
  return {
    layers,
    render: (view, onGrade) => {
      hide(traceLayer, view?.kind !== "trace"); hide(peekabooLayer, view?.kind !== "peekaboo");
      hide(echoLayer, view?.kind !== "echo");
      if (view === null) return;
      if (view.kind === "trace") {
        place(traceLayer, view.rect); traceSvg.setAttribute("viewBox", "0 0 1000 1000");
        tracePath.setAttribute("d", tracePathData(view.points));
        tracePaint.setAttribute("d", tracePathData([
          ...view.points.slice(0, Math.max(1, view.checkpoint)), view.brush,
        ]));
        syncDots(traceDots, traceDotNodes, view.points.length, "battle-trace-dot");
        let painted = 0;
        traceDotNodes.forEach((dot, index) => {
          const point = view.points[index];
          if (point === undefined) return;
          const res = view.results[index];
          if (res === "hit") painted += 1;
          setStyle(dot, "left", `${point.x / 10}%`); setStyle(dot, "top", `${point.y / 10}%`);
          dot.classList.toggle("is-next", index === view.checkpoint);
          dot.classList.toggle("is-hit", res === "hit");
          dot.classList.toggle("is-miss", res === "miss");
        });
        setDotProgress(
          traceDots, painted, view.points.length, "Paint trace progress", "points traced",
        );
        setStyle(traceBrush, "left", `${view.brush.x / 10}%`);
        setStyle(traceBrush, "top", `${view.brush.y / 10}%`);
        setStyle(traceDry, "--dry", String(view.dry));
        onGrade(view.grade, view.rect.x + view.rect.width / 2, view.rect.y + 52);
      } else if (view.kind === "peekaboo") {
        const { x, y, width, height } = view.track;
        setAttribute(peekabooBadge, "data-status", view.status);
        setText(peekabooStatusLabel, peekabooLabels[view.status]);
        setStyle(peekabooBadge, "--peekaboo-x", `${x}px`);
        setStyle(peekabooBadge, "top", `${y - height / 2 - 6}px`);
        place(peekabooTrack, view.track);
        const ratio = clamp01(view.progress);
        const peekPct = Math.round(ratio * 100);
        setStyle(peekabooFill, "width", `${ratio * 100}%`);
        setAttribute(peekabooTrack, "aria-valuenow", String(peekPct));
        setAttribute(peekabooTrack, "aria-valuetext", `${peekPct}% sneaked`);
        const starSize = String(Math.round(Math.max(24, height * 1.7)));
        setAttribute(peekabooStar, "width", starSize);
        setAttribute(peekabooStar, "height", starSize);
        setStyle(peekabooStar, "left", `${x + width / 2}px`);
        setStyle(peekabooStar, "top", `${y}px`);
        syncDots(peekabooDots, peekDotNodes, view.peeks.length, "battle-peekaboo-dot");
        peekDotNodes.forEach((dot, index) => {
          const state = view.peeks[index];
          dot.hidden = state === undefined;
          if (state === undefined) return;
          dot.classList.toggle("is-cleared", state === "cleared");
          dot.classList.toggle("is-spotted", state === "spotted");
          const px = x + (index - (view.peeks.length - 1) / 2) * PUFF_SPACING;
          setStyle(dot, "left", `${px}px`); setStyle(dot, "top", `${y + height / 2 + 8}px`);
        });
        onGrade(view.grade, x, y + height / 2 + 54);
      } else {
        setStyle(echoLayer, "left", `${view.x}px`); setStyle(echoLayer, "--echo-y", `${view.y}px`);
        setAttribute(echoLayer, "data-phase", view.phase);
        setText(echoPhase, view.phase === "demo" ? "LISTEN..." : "YOUR TURN!");
        const timeRatio = view.phase === "input" ? clamp01(view.time) : 1;
        const timePct = Math.round(timeRatio * 100);
        echoTimer.classList.toggle("is-active", view.phase === "input");
        setStyle(echoTimeFill, "width", `${timeRatio * 100}%`);
        setAttribute(echoTimer, "aria-valuenow", String(timePct));
        setAttribute(echoTimer, "aria-valuetext", `${timePct}% time left`);
        syncDots(echoDots, echoDotNodes, view.sequence.length, "battle-echo-dot");
        let hits = 0;
        echoDotNodes.forEach((dot, index) => {
          const res = view.results[index] ?? "pending";
          if (res === "hit") hits += 1;
          const isDemoLit = view.phase === "demo" && index === view.demoIndex;
          const isCur = view.phase === "input" && index === view.entered && res === "pending";
          setAttribute(dot, "data-note", isDemoLit ? String(view.sequence[index] ?? 0) : "");
          dot.classList.toggle("is-demo", isDemoLit); dot.classList.toggle("is-current", isCur);
          dot.classList.toggle("is-hit", res === "hit");
          dot.classList.toggle("is-miss", res === "miss");
          setText(dot, res === "hit" ? "✓" : res === "miss" ? "×" : "");
        });
        setDotProgress(
          echoDots, hits, view.sequence.length, "Echo melody progress", "notes matched",
        );
        echoChimeButtons.forEach((btn, i) => btn.classList.toggle("is-lit", view.litNote === i));
        onGrade(view.grade, view.x, Math.max(132, view.y - 68));
      }
    },
  };
}
