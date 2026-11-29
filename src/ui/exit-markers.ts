import "./exit-markers.css";
import type { State } from "../core";
import type { ExitMarkerScreen, ScreenInsets } from "../render/exit-markers";
import { element, setAttribute, setStyle, setText, svgElement } from "./dom";

type ExitPillNode = {
  root: HTMLDivElement;
  arrowGroup: SVGGElement;
  lockGroup: SVGGElement;
  label: HTMLSpanElement;
};

function createExitPill(parent: HTMLElement): ExitPillNode {
  const root = element("div", "exit-marker-pill", parent);
  root.setAttribute("aria-hidden", "true");

  const svg = svgElement("svg", "exit-marker-icon", root);
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("aria-hidden", "true");

  const arrowGroup = svgElement("g", "exit-marker-icon-group", svg);
  const arrowPath = svgElement("path", "exit-marker-arrow-stroke", arrowGroup);
  arrowPath.setAttribute("d", "M 2 6 H 9.2 M 6.3 3 L 9.6 6 L 6.3 9");

  const lockGroup = svgElement("g", "exit-marker-icon-group", svg);
  const shackle = svgElement("path", "exit-marker-lock-shackle", lockGroup);
  shackle.setAttribute("d", "M 3.6 5.4 V 3.8 A 2.4 2.4 0 0 1 8.4 3.8 V 5.4");
  const body = svgElement("rect", "exit-marker-lock-body", lockGroup);
  body.setAttribute("x", "2.4");
  body.setAttribute("y", "5.2");
  body.setAttribute("width", "7.2");
  body.setAttribute("height", "5.2");
  body.setAttribute("rx", "1.4");
  const dot = svgElement("circle", "exit-marker-lock-dot", lockGroup);
  dot.setAttribute("cx", "6");
  dot.setAttribute("cy", "7.8");
  dot.setAttribute("r", "1");
  lockGroup.setAttribute("hidden", "");

  const label = element("span", "exit-marker-label", root);
  return { root, arrowGroup, lockGroup, label };
}

/** Mounts diegetic overworld destination signpost pills for all visible screen exits. */
export function createExitMarkers(root: HTMLElement): {
  render: (markers: readonly ExitMarkerScreen[]) => void;
  insets: () => ScreenInsets;
} {
  const layer = element("div", "sticker-ui exit-markers", root);
  layer.setAttribute("aria-hidden", "true");
  layer.hidden = true;

  const probe = element("div", "", root);
  probe.style.cssText =
    "position:fixed;inset:0;visibility:hidden;pointer-events:none;" +
    "padding:var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left);";
  const insets = (): ScreenInsets => {
    const style = getComputedStyle(probe);
    const parse = (value: string): number => Number.parseFloat(value) || 0;
    return {
      top: parse(style.paddingTop),
      right: parse(style.paddingRight),
      bottom: parse(style.paddingBottom),
      left: parse(style.paddingLeft),
    };
  };

  const pool: ExitPillNode[] = [];
  let lastKey = "";

  return {
    insets,
    render: (markers) => {
      if (markers.length === 0) {
        if (lastKey !== "0") {
          lastKey = "0";
          layer.hidden = true;
          for (const pill of pool) pill.root.hidden = true;
        }
        return;
      }

      let key = `${markers.length}`;
      for (const m of markers) {
        const angle = Math.round((Math.atan2(m.dirY, m.dirX) * 180) / Math.PI);
        const near = m.proximity > 0.25 ? 1 : 0;
        const lock = m.unlocked ? 1 : 0;
        key += `|${m.id}:${m.targetArea}:${m.label}:${m.x},${m.y}:${angle}:${lock}:${near}`;
      }
      if (key === lastKey) return;
      lastKey = key;

      layer.hidden = false;
      while (pool.length < markers.length) pool.push(createExitPill(layer));

      for (let i = 0; i < pool.length; i += 1) {
        const pill = pool[i];
        if (pill === undefined) continue;
        const marker = markers[i];
        if (marker === undefined) {
          pill.root.hidden = true;
          continue;
        }
        pill.root.hidden = false;
        setAttribute(pill.root, "data-exit-id", marker.id);
        setAttribute(pill.root, "data-exit-target", marker.targetArea);
        setAttribute(pill.root, "data-exit-locked", marker.unlocked ? "false" : "true");
        setAttribute(pill.root, "data-exit-near", marker.proximity > 0.25 ? "true" : "false");
        setText(pill.label, marker.label);
        setStyle(pill.root, "left", `${marker.x}px`);
        setStyle(pill.root, "top", `${marker.y}px`);
        if (marker.unlocked) {
          const deg = Math.round((Math.atan2(marker.dirY, marker.dirX) * 180) / Math.PI);
          pill.arrowGroup.removeAttribute("hidden");
          pill.lockGroup.setAttribute("hidden", "");
          setAttribute(pill.arrowGroup, "transform", `rotate(${deg} 6 6)`);
        } else {
          pill.arrowGroup.setAttribute("hidden", "");
          pill.lockGroup.removeAttribute("hidden");
        }
      }
    },
  };
}

/** Mounts diegetic overworld exit destination signpost pills and syncs them each frame. */
export function createExitMarkersSync(
  uiRoot: HTMLElement,
  project: (
    state: State,
    width: number,
    height: number,
    insets: ScreenInsets,
  ) => ExitMarkerScreen[],
): (state: State, overworldOpen: boolean, photoMode: boolean) => void {
  const exitMarkers = createExitMarkers(uiRoot);
  return (state, overworldOpen, photoMode) => {
    const visible =
      overworldOpen &&
      !photoMode &&
      state.transition === null &&
      state.finale === null &&
      state.area !== "harness";
    exitMarkers.render(
      visible ? project(state, window.innerWidth, window.innerHeight, exitMarkers.insets()) : [],
    );
  };
}
