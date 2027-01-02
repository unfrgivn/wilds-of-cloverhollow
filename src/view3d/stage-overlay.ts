/** What hides the stage while Fae is between two places. */
export type Cover = {
  /** 0 shows the stage, 1 hides it. */
  alpha: number;
  /** Waking up after a lost fight: the lights go down instead of paper sliding across. */
  dark: boolean;
  /** The next place is ready, so the paper slides on and away. */
  leaving: boolean;
  /** Nothing is ready to show yet. */
  waiting: boolean;
  /** How much of the dream's gold light is over everything, up to 1. */
  gold: number;
  reducedMotion: boolean;
};

/** Door paper, letterbox bars and the hold-to-skip dot, drawn as DOM over the canvas. */
export type StageOverlay = {
  cover: (cover: Cover) => void;
  cutscene: (barPx: number, skip: number) => void;
  /** Darkness with a pool of light in it, or null for none. */
  pool: (pool: Pool | null) => void;
};
/** Shares of the screen's width and height; the radius is in heights. */
export type Pool = { x: number; y: number; r: number; dark: number };
/** How much wider than the screen the pool is before it starts to close. */
const OPEN = 3;

/** How far along the paper is, in its own widths: -1 waits on the left, 0 covers, 1 has gone. */
export const paperShift = ({ alpha, leaving }: Pick<Cover, "alpha" | "leaving">): number =>
  leaving ? 1 - alpha : alpha - 1;

export function mountStageOverlay(host: HTMLElement): StageOverlay {
  const layer = (name: string): HTMLElement => {
    const element = document.createElement("div");
    element.className = name; element.setAttribute("aria-hidden", "true"); host.append(element);
    return element;
  };
  const veil = layer("stage-veil"); const paper = layer("stage-paper");
  const gold = layer("stage-gold"); const night = layer("stage-night");
  const walk = document.createElement("div");
  walk.className = "stage-walk"; paper.append(walk);
  const top = layer("stage-bar stage-bar-top"); const bottom = layer("stage-bar stage-bar-bottom");
  const skip = layer("stage-skip");
  return {
    cover: (cover) => {
      const { alpha, dark, waiting, reducedMotion } = cover; 
      const slides = !dark && !reducedMotion && cover.gold === 0;
      veil.style.opacity = slides ? "0" : alpha.toFixed(3);
      gold.style.opacity = cover.gold.toFixed(3);
      veil.classList.toggle("is-dark", dark);
      paper.style.visibility = slides && alpha > 0 ? "visible" : "hidden";
      paper.style.transform = `translateX(${(paperShift(cover) * 100).toFixed(2)}%)`;
      paper.classList.toggle("is-waiting", waiting);
    },
    pool: (pool) => {
      night.style.opacity = pool === null ? "0" : "1";
      if (pool === null) return;
      const { x, y, r, dark } = pool; const radius = r * (1 + OPEN * (1 - dark) ** 2);
      night.style.setProperty("--x", `${(x * 100).toFixed(2)}%`);
      night.style.setProperty("--y", `${(y * 100).toFixed(2)}%`);
      night.style.setProperty("--r", `${(radius * 100).toFixed(2)}vh`);
      night.style.setProperty("--dark", Math.min(1, dark * 1.6).toFixed(3));
    },
    cutscene: (barPx, progress) => {
      top.style.height = bottom.style.height = `${barPx}px`;
      skip.style.opacity = progress > 0 ? "1" : "0";
      skip.style.setProperty("--skip", `${Math.round(progress * 360)}deg`);
    },
  };
}
