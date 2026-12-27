import type { ArcadeView } from "../core";
import { createArcadeChallengerPill } from "./arcade-challenger";
import { createArcadeLeave } from "./arcade-leave";
import type { ArcadeRecordBadge } from "./arcade-popups";
import { createArcadeTrophyPill } from "./arcade-trophy";

/** What frames every open game: its trophy and pace pills, and the 3D pages' way out. */
export function createArcadeChrome(uiRoot: HTMLElement, prizeCount: number, onLeave: () => void): {
  render: (view: ArcadeView | null, record: ArcadeRecordBadge | null, prizesOwned?: number) => void;
} {
  const trophyPill = createArcadeTrophyPill(uiRoot);
  const challengerPill = createArcadeChallengerPill(uiRoot);
  const leave = document.documentElement.dataset.view === "3d"
    ? createArcadeLeave(uiRoot, onLeave) : null;
  return {
    render: (view, record, prizesOwned) => {
      trophyPill.render(view, record, prizesOwned, prizeCount);
      challengerPill.render(view, prizesOwned, prizeCount);
      leave?.render(view);
    },
  };
}
