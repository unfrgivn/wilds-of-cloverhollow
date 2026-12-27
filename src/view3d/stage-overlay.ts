/** Door fades, letterbox bars and the hold-to-skip dot, drawn as DOM over the canvas. */
export type StageOverlay = {
  fade: (alpha: number, dark: boolean) => void;
  cutscene: (barPx: number, skip: number) => void;
};

export function mountStageOverlay(host: HTMLElement): StageOverlay {
  const layer = (name: string): HTMLElement => {
    const element = document.createElement("div");
    element.className = name; element.setAttribute("aria-hidden", "true"); host.append(element);
    return element;
  };
  const veil = layer("stage-veil");
  const top = layer("stage-bar stage-bar-top"); const bottom = layer("stage-bar stage-bar-bottom");
  const skip = layer("stage-skip");
  return {
    fade: (alpha, dark) => {
      veil.style.opacity = alpha.toFixed(3);
      veil.style.backgroundColor = dark ? "#1c1622" : "#f8edcf";
    },
    cutscene: (barPx, progress) => {
      top.style.height = bottom.style.height = `${barPx}px`;
      skip.style.opacity = progress > 0 ? "1" : "0";
      skip.style.setProperty("--skip", `${Math.round(progress * 360)}deg`);
    },
  };
}
