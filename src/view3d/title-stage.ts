import type { PerspectiveCamera, Scene } from "three";
import type { State } from "../core";
import { tickWool } from "../wool/frame.js";
import { isReducedMotionActive } from "../platform/reduced-motion";
import type { StageOverlay } from "./stage-overlay";
import { createTitleView, type Egg, type TitleMarks, type TitleView } from "./title-view";

// The title is its own picture. Paper slides over it on the way into a room.
const PAPER_MS = 300;

export type TitleStage = {
  show: (shown: boolean, friends: readonly string[]) => void;
  poke: (x: number, y: number) => Egg | null;
  marks: () => TitleMarks | null;
  /** How much paper still hides the game, 1 to 0. */
  paper: (now: number) => number;
  /**
   * Resolves once a room can be built without freezing anything on show: at once
   * if the title is staying or gone, else when the paper has closed over it.
   */
  covered: () => Promise<void>;
  /** Draws the title while it is up, or until paper covers it. True while it owns the screen. */
  draw: (state: State, now: number, dt: number, clock: number, paused: boolean) => boolean;
};

export function createTitleStage(deps: {
  camera: PerspectiveCamera;
  overlay: StageOverlay;
  canDraw: () => boolean;
  roomIsUp: (state: State) => boolean;
  present: (scene: Scene, state: State) => void;
  /** Gives the lens back to the room. */
  release: () => void;
}): TitleStage {
  let wanted = false; let friends: readonly string[] = []; let picture: TitleView | null = null;
  let shownBefore = false; let leftAt: number | null = null; let paperAt: number | null = null;
  let waiting: (() => void)[] = [];
  const release = (): void => {
    const list = waiting; waiting = [];
    for (const done of list) done();
  };
  const paper = (now: number): number => {
    const left = paperAt === null ? 0 : Math.max(0, 1 - (now - paperAt) / PAPER_MS);
    if (left === 0) paperAt = null;
    return left;
  };
  return {
    paper,
    covered: () => picture === null ? Promise.resolve() : new Promise<void>((done) => {
      waiting.push(done);
      window.setTimeout(done, 1000); // A hidden tab draws no frames to say so.
    }),
    show: (shown, met) => { wanted = shown; friends = met; },
    poke: (x, y) => (wanted ? picture?.poke(x, y) ?? null : null),
    marks: () => picture?.marks() ?? null,
    draw: (state, now, dt, clock, paused) => {
      if (wanted) {
        if (picture === null && deps.canDraw()) {
          picture = createTitleView(deps.camera);
          // Coming back from play, the paper that hid the game slides away.
          if (shownBefore) paperAt = now;
          shownBefore = true;
        }
        leftAt = null;
      } else if (picture !== null) {
        leftAt ??= now;
        // Stepped by hand there is no frame coming to finish a slide, so cut straight over.
        if (paused || (now - leftAt >= PAPER_MS && deps.roomIsUp(state))) {
          picture.dispose(); picture = null; leftAt = null;
          deps.release();
          paperAt = paused ? null : now;
        }
      }
      if (picture === null) { release(); return false; }
      const reducedMotion = isReducedMotionActive();
      const leaving = leftAt === null ? null : Math.min(1, (now - leftAt) / PAPER_MS);
      const arriving = paper(now);
      deps.overlay.cover({ gold: 0, alpha: leaving ?? arriving, waiting: leaving === 1, dark: false,
        leaving: leaving === null && arriving > 0, reducedMotion });
      deps.overlay.cutscene(0, 0);
      // One frame later the closed paper is on the screen, not just asked for.
      if (wanted) release();
      else if (leaving === 1 && waiting.length > 0) window.requestAnimationFrame(release);
      if (reducedMotion) tickWool(0); // Stars and flowers hold still too.
      picture.draw(clock, dt, reducedMotion, friends);
      deps.present(picture.scene, state);
      return true;
    },
  };
}
