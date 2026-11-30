import { svgElement } from "./dom";

export type NpcChatterTone =
  | "normal"
  | "lantern"
  | "worry"
  | "warm"
  | "banter"
  | "music";

export type NpcChatterView = {
  visible: boolean;
  npcId: string;
  speakerName: string;
  text: string;
  tone: NpcChatterTone;
  x: number;
  y: number;
  alpha: number;
};

export type NpcChatterPlacement = "top" | "left" | "right";

export function buildToneIcon(): {
  svg: SVGSVGElement;
  setTone: (tone: NpcChatterTone) => void;
} {
  const svg = svgElement("svg", "npc-chatter-icon");
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("aria-hidden", "true");

  const lantern = svgElement("g", "npc-chatter-icon-group", svg);
  const star = svgElement("path", "npc-chatter-icon-star", lantern);
  star.setAttribute(
    "d",
    "M 6 1 L 7.4 4.6 L 11 6 L 7.4 7.4 L 6 11 L 4.6 7.4 L 1 6 L 4.6 4.6 Z",
  );

  const warm = svgElement("g", "npc-chatter-icon-group", svg);
  const heart = svgElement("path", "npc-chatter-icon-heart", warm);
  heart.setAttribute(
    "d",
    "M 6 10.4 C 2.2 7.8 1.2 4.8 3.2 2.8 C 4.5 1.6 5.6 2.6 6 3.7 " +
      "C 6.4 2.6 7.5 1.6 8.8 2.8 C 10.8 4.8 9.8 7.8 6 10.4 Z",
  );

  const worry = svgElement("g", "npc-chatter-icon-group", svg);
  const swirl = svgElement("path", "npc-chatter-icon-worry", worry);
  swirl.setAttribute(
    "d",
    "M 6.2 6.2 C 6.2 5.1 7.6 5.1 7.6 6.3 C 7.6 8 4.6 8.2 4.4 6 " +
      "C 4.2 3.4 8.8 2.8 9.4 5.8 C 9.9 8.6 5.8 10.5 3.1 8.8",
  );

  const banter = svgElement("g", "npc-chatter-icon-group", svg);
  const backBubble = svgElement("path", "npc-chatter-icon-banter-back", banter);
  backBubble.setAttribute(
    "d",
    "M 5.4 2.2 H 9.2 C 10.2 2.2 10.8 2.9 10.8 3.9 V 6 C 10.8 7 10.2 7.6 9.2 7.6 " +
      "H 8.4 L 9.1 9.2 L 7 7.6 H 5.4 C 4.4 7.6 3.8 7 3.8 6 V 3.9 C 3.8 2.9 4.4 2.2 5.4 2.2 Z",
  );
  const frontBubble = svgElement("path", "npc-chatter-icon-banter-front", banter);
  frontBubble.setAttribute(
    "d",
    "M 2.6 4.2 H 6.6 C 7.5 4.2 8.1 4.8 8.1 5.8 V 7.5 C 8.1 8.4 7.5 9 6.6 9 " +
      "H 5 L 3.1 10.4 L 3.6 9 H 2.6 C 1.7 9 1.2 8.4 1.2 7.5 V 5.8 C 1.2 4.8 1.7 4.2 2.6 4.2 Z",
  );

  const music = svgElement("g", "npc-chatter-icon-group", svg);
  const noteHead = svgElement("ellipse", "npc-chatter-icon-note-head", music);
  noteHead.setAttribute("cx", "4.3");
  noteHead.setAttribute("cy", "8.6");
  noteHead.setAttribute("rx", "2.1");
  noteHead.setAttribute("ry", "1.55");
  noteHead.setAttribute("transform", "rotate(-20 4.3 8.6)");
  const noteStem = svgElement("path", "npc-chatter-icon-note-stem", music);
  noteStem.setAttribute("d", "M 6.1 8.1 V 2.4 C 8.3 2.7 9.9 4.2 9.4 6.2");

  const normal = svgElement("g", "npc-chatter-icon-group", svg);
  const leaves: readonly [number, number][] = [
    [6, 3.6], [3.8, 6.2], [8.2, 6.2], [6, 8.2],
  ];
  for (const [cx, cy] of leaves) {
    const petal = svgElement("circle", "npc-chatter-icon-clover", normal);
    petal.setAttribute("cx", String(cx));
    petal.setAttribute("cy", String(cy));
    petal.setAttribute("r", "2.1");
  }

  const groups: Record<NpcChatterTone, SVGGElement> = {
    lantern, warm, worry, banter, music, normal,
  };

  let activeTone: NpcChatterTone | null = null;
  const setTone = (tone: NpcChatterTone): void => {
    if (tone === activeTone) return;
    activeTone = tone;
    for (const [key, group] of Object.entries(groups)) {
      if (key === tone) group.removeAttribute("hidden");
      else group.setAttribute("hidden", "");
    }
  };
  setTone("normal");
  return { svg, setTone };
}

export function buildTail(): SVGSVGElement {
  const svg = svgElement("svg", "npc-chatter-tail");
  svg.setAttribute("viewBox", "0 0 14 10");
  svg.setAttribute("aria-hidden", "true");
  const rim = svgElement("path", "npc-chatter-tail-rim", svg);
  rim.setAttribute("d", "M 2 1 C 4.2 5.4, 5.6 8.2, 7.2 9.2 C 8.4 6.2, 10 3.6, 12 1 Z");
  const fill = svgElement("path", "npc-chatter-tail-fill", svg);
  fill.setAttribute("d", "M 2.2 0.8 C 4.2 5.2, 5.6 7.8, 7.2 8.8 C 8.4 6, 10 3.4, 11.8 0.8");
  const cover = svgElement("rect", "npc-chatter-tail-cover", svg);
  cover.setAttribute("x", "1");
  cover.setAttribute("y", "-2.4");
  cover.setAttribute("width", "12");
  cover.setAttribute("height", "3.8");
  return svg;
}
