import { setStyle } from "./dom";

export type PromptView = {
  label: string;
  /** What the action is for, such as "Notice Board". */
  name?: string;
  x: number;
  y: number;
  visible: boolean;
  tone?: "default" | "heart";
};

export type Insets = { top: number; right: number; bottom: number; left: number };

export function clampPromptPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  insets: Insets,
): { x: number; y: number } {
  return {
    x: Math.min(Math.max(insets.left + width / 2, x), viewportWidth - insets.right - width / 2),
    y: Math.min(Math.max(insets.top + height, y), viewportHeight - insets.bottom - 8),
  };
}

export function createPrompt(root: HTMLElement): {
  render: (view: PromptView) => void;
  onActivate: (callback: () => void) => void;
} {
  let activateHandler: () => void = () => undefined;
  const prompt = document.createElement("div");
  prompt.className = "sticker-ui sticker-prompt";
  prompt.setAttribute("role", "button");
  prompt.tabIndex = 0;
  prompt.hidden = true;
  prompt.addEventListener("click", () => {
    if (!prompt.hidden) activateHandler();
  });
  prompt.addEventListener("keydown", (event) => {
    if (prompt.hidden || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== "Enter" && event.key !== " " && event.code !== "Space") return;
    event.preventDefault();
    event.stopPropagation();
    activateHandler();
  });
  const label = document.createElement("span");
  const name = document.createElement("b"); name.className = "sticker-prompt-name";
  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  arrow.classList.add("sticker-prompt-arrow");
  arrow.setAttribute("viewBox", "0 0 44 41");
  arrow.setAttribute("aria-hidden", "true");
  const rim = document.createElementNS("http://www.w3.org/2000/svg", "path");
  rim.classList.add("sticker-prompt-arrow-rim");
  rim.setAttribute("d", "M 8 4 C 10 18, 18 25, 28 31 L 25 27 M 28 31 L 27 25");
  const ink = rim.cloneNode(true);
  if (!(ink instanceof SVGPathElement)) throw new Error("Could not create prompt arrow");
  ink.classList.remove("sticker-prompt-arrow-rim");
  ink.classList.add("sticker-prompt-arrow-ink");
  const tip = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  tip.classList.add("sticker-prompt-arrow-tip");
  tip.setAttribute("cx", "28");
  tip.setAttribute("cy", "31");
  tip.setAttribute("r", "1");
  arrow.append(rim, ink, tip);
  prompt.append(label, name, arrow);
  root.append(prompt);
  const probe = document.createElement("div");
  setStyle(probe, "position", "fixed");
  setStyle(probe, "inset", "0");
  setStyle(probe, "visibility", "hidden");
  setStyle(probe, "pointer-events", "none");
  setStyle(
    probe,
    "padding",
    "var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)",
  );
  root.append(probe);
  const currentInsets = (): Insets => {
    const style = getComputedStyle(probe);
    const parse = (value: string): number => parseFloat(value) || 0;
    return {
      top: parse(style.paddingTop),
      right: parse(style.paddingRight),
      bottom: parse(style.paddingBottom),
      left: parse(style.paddingLeft),
    };
  };
  let lastKey = "";
  let lastView: PromptView | null = null;
  const apply = (view: PromptView): void => {
    label.textContent = view.label;
    name.textContent = view.name ?? "";
    const said = [view.label, view.name ?? ""].filter((part) => part !== "").join(" · ");
    prompt.hidden = !view.visible;
    const isHeart = view.visible && view.tone === "heart";
    prompt.classList.toggle("is-heart", isHeart);
    if (isHeart) prompt.dataset.tone = "heart";
    else delete prompt.dataset.tone;
    if (view.visible) {
      prompt.setAttribute("aria-label", said);
      prompt.setAttribute("title", `${said} — Click or press Enter`);
      const insets = currentInsets();
      const position = clampPromptPosition(
        view.x,
        view.y,
        prompt.offsetWidth,
        prompt.offsetHeight + 44,
        window.innerWidth,
        window.innerHeight,
        insets,
      );
      setStyle(prompt, "left", `${position.x}px`);
      setStyle(prompt, "top", `${position.y}px`);
      setStyle(arrow, "left", "50%");
      setStyle(arrow, "top", "100%");
      setStyle(arrow, "transform", "translateX(-50%)");
      const tipRect = tip.getBoundingClientRect();
      const dx = position.x - (tipRect.left + tipRect.width / 2);
      const dy = position.y - (tipRect.top + tipRect.height / 2);
      setStyle(arrow, "left", `calc(50% + ${dx}px)`);
      setStyle(arrow, "top", `calc(100% + ${dy}px)`);
      prompt.dataset.tipX = String(position.x);
      prompt.dataset.tipY = String(position.y);
    } else {
      prompt.removeAttribute("aria-label");
      prompt.removeAttribute("title");
    }
  };
  const invalidate = (): void => {
    lastKey = "";
    if (lastView !== null && lastView.visible) apply(lastView);
  };
  window.addEventListener("resize", invalidate);
  document.fonts?.addEventListener("loadingdone", invalidate);
  return {
    onActivate: (callback) => {
      activateHandler = callback;
    },
    render: (view) => {
      lastView = view;
      const key = view.visible
        ? `${view.label}|${view.name ?? ""}|${view.tone ?? "default"}|${view.x}|${view.y}|` +
          `${window.innerWidth}x${window.innerHeight}`
        : "hidden";
      if (key === lastKey) return;
      lastKey = key;
      apply(view);
    },
  };
}

// A recurring critter's mark (spec 8.1, Milestone 51): "?" while it hasn't
// noticed Fae in its sight, "!" as it does and gives chase. Each hangs by its
// bottom centre at `x`, `y`, in CSS px.
export type NoticeMarkView = { key: string; mark: "?" | "!"; x: number; y: number };

export function createNoticeMarks(root: HTMLElement): {
  render: (marks: NoticeMarkView[]) => void;
} {
  const layer = document.createElement("div");
  layer.className = "notice-marks";
  layer.setAttribute("aria-hidden", "true");
  root.append(layer);
  // One sticker per critter, kept while its mark shows so "!" pops once.
  const shown = new Map<string, HTMLElement>();
  return {
    render: (marks) => {
      const keys = new Set(marks.map((item) => item.key));
      for (const [key, node] of shown)
        if (!keys.has(key)) {
          node.remove();
          shown.delete(key);
        }
      for (const item of marks) {
        let node = shown.get(item.key);
        if (node === undefined) {
          node = document.createElement("span");
          layer.append(node);
          shown.set(item.key, node);
        }
        const className = `notice-mark ${item.mark === "!" ? "is-alert" : "is-wondering"}`;
        if (node.className !== className) node.className = className;
        if (node.textContent !== item.mark) node.textContent = item.mark;
        setStyle(node, "left", `${item.x}px`);
        setStyle(node, "top", `${item.y}px`);
      }
    },
  };
}
