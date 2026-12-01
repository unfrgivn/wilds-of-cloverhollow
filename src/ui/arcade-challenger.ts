import "./arcade-challenger.css";
import type { ArcadeView, ClawView, CometView, MoleView, SkeeView, TacoView } from "../core";
import { evaluateMinigameTrophy, type ValleyGameStars } from "../platform/minigame-ledger";
import { element, setAttribute, setStyle, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";

export type ArcadeChallengerGame = "skee" | "mole" | "comet" | "claw" | "taco";

export type ArcadeChallengerView = {
  game: ArcadeChallengerGame; title: string; score: number; targetMax: number;
  stars: 0 | 1 | 2 | 3; starPips: string; goalText: string; percent: number;
  expression: PortraitExpression; champion: boolean; ariaLabel: string;
};

type ActiveCabinetView = SkeeView | MoleView | CometView | ClawView | TacoView;

const UNIT: Record<ArcadeChallengerGame, string> = {
  skee: "pts", mole: "boops", comet: "stars", claw: "prizes", taco: "pts",
};
const unitForGame = (g: ArcadeChallengerGame, n: number): string =>
  g === "claw" && n === 1 ? "prize" : UNIT[g];
const starsForScore = (s: number, t1: number, t2: number, t3: number): ValleyGameStars =>
  s >= t3 ? 3 : s >= t2 ? 2 : s >= t1 ? 1 : 0;

function challengerExpression(view: ActiveCabinetView, stars: ValleyGameStars): PortraitExpression {
  if (stars >= 3) return "happy";
  if (view.game === "taco") {
    if (view.phase === "ready") return "neutral";
    const lowTimer = stars === 0 && view.timeLeft <= Math.ceil(view.timeMax * 0.25);
    if (view.oopsTicks > 0 || lowTimer) return "worried";
    return view.phase === "order-clear" ? "happy" : "determined";
  }
  if (view.game === "claw" && view.plushes.some((item) => item.held)) return "happy";
  if (view.phase === "ready") return "neutral";
  const lowLeft = view.game === "skee" ? view.ballsLeft <= 1
    : view.game === "mole" ? view.molesLeft <= 2
      : view.game === "comet" ? view.left <= 2 : view.triesLeft <= 1;
  if (stars === 0 && lowLeft) return "worried";
  if (stars >= 1) {
    const busy =
      (view.game === "skee" && (view.phase === "powering" || view.phase === "rolling")) ||
      (view.game === "claw" && (view.phase === "sliding" || view.phase === "pushing"));
    return busy ? "determined" : "happy";
  }
  return "determined";
}

/** Projects live star-rank pace & Fae expression for Arcade cabinets & Taco Truck, else null. */
export function projectArcadeChallenger(
  view: ArcadeView | null, prizesOwned?: number, prizesTotal?: number,
): ArcadeChallengerView | null {
  if (view === null || view.phase === "result") return null;
  if (view.game !== "skee" && view.game !== "mole" &&
    view.game !== "comet" && view.game !== "claw" && view.game !== "taco") return null;
  const spec = evaluateMinigameTrophy(view.game, 1, prizesTotal);
  if (spec === null) return null;
  const [t1, t2, t3] = spec.thresholds;
  const rawScore = view.game === "skee" || view.game === "taco" ? view.score
    : view.game === "mole" ? view.booped : view.game === "comet" ? view.caught : (prizesOwned ?? 0);
  const score = Number.isFinite(rawScore) && rawScore > 0 ? Math.floor(rawScore) : 0;
  const stars = starsForScore(score, t1, t2, t3);
  const targetMax = Math.max(1, t3), champion = stars >= 3;
  const percent = Math.min(100, Math.max(0, Math.round((score / targetMax) * 100)));
  const starPips = `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`;
  const nextTarget = stars === 0 ? t1 : stars === 1 ? t2 : t3;
  const goalText = champion ? "★ 3-Star Pace!"
    : `Next ${"★".repeat(stars + 1)}: ${nextTarget} ${unitForGame(view.game, nextTarget)}`;
  const expression = challengerExpression(view, stars);
  const ariaLabel = `${spec.title} star pace: ${score} of ${targetMax} ` +
    `${unitForGame(view.game, targetMax)} (${stars} of 3 stars)`;
  return {
    game: view.game, title: view.game === "taco" ? "Taco Truck" : spec.title,
    score, targetMax, stars, starPips, goalText, percent, expression, champion, ariaLabel,
  };
}

/** Upper-right live Valley Games Challenger Pace Pill with Fae medallion & ARIA progressbars. */
export function createArcadeChallengerPill(container: HTMLElement): {
  root: HTMLDivElement;
  render: (view: ArcadeView | null, prizesOwned?: number, prizesTotal?: number) => void;
} {
  const root = element("div", "arcade-challenger-pill", container);
  setAttribute(root, "role", "status"); setAttribute(root, "aria-live", "polite");
  setAttribute(root, "aria-atomic", "true"); root.hidden = true;
  const avatarSlot = element("span", "arcade-challenger-avatar", root);
  setAttribute(avatarSlot, "aria-hidden", "true");
  const body = element("div", "arcade-challenger-body", root);
  const top = element("div", "arcade-challenger-top", body);
  const title = element("span", "arcade-challenger-title", top);
  const starsNode = element("span", "arcade-challenger-stars", top);
  const goal = element("span", "arcade-challenger-goal", top);
  const track = element("div", "arcade-challenger-track", body);
  const fill = element("span", "arcade-challenger-fill", track);
  setAttribute(starsNode, "role", "progressbar"); setAttribute(starsNode, "aria-valuemin", "0");
  setAttribute(starsNode, "aria-valuemax", "3"); setAttribute(starsNode, "aria-valuenow", "0");
  setAttribute(starsNode, "aria-valuetext", "0/3 stars"); setAttribute(fill, "aria-hidden", "true");
  setAttribute(track, "role", "progressbar"); setAttribute(track, "aria-valuemin", "0");
  let lastSig = "", lastExpr: PortraitExpression | "" = "", preloaded = false;
  const hide = (): void => {
    root.hidden = true;
    if (lastSig === "") return;
    lastSig = ""; lastExpr = ""; root.classList.remove("is-champion");
    root.removeAttribute("title"); track.removeAttribute("title"); avatarSlot.replaceChildren();
    for (const attr of ["data-game", "data-stars", "data-expression"]) root.removeAttribute(attr);
  };
  return {
    root,
    render: (view, prizesOwned, prizesTotal) => {
      const data = projectArcadeChallenger(view, prizesOwned, prizesTotal);
      if (data === null) { hide(); return; }
      root.hidden = false;
      const sig = `${data.game}|${data.score}|${data.targetMax}|${data.stars}|${data.expression}`;
      if (sig === lastSig) return;
      lastSig = sig;
      if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
      root.classList.toggle("is-champion", data.champion);
      setAttribute(root, "data-game", data.game); setAttribute(root, "data-stars", `${data.stars}`);
      setAttribute(root, "data-expression", data.expression);
      if (data.expression !== lastExpr) {
        lastExpr = data.expression;
        avatarSlot.replaceChildren(createPortraitMedallion("fae", data.expression, {
          size: 28, className: "arcade-challenger-fae",
        }));
      }
      setText(title, data.title); setAttribute(starsNode, "aria-valuenow", `${data.stars}`);
      setAttribute(starsNode, "aria-valuetext", `${data.stars}/3 stars`);
      setAttribute(starsNode, "aria-label", `${data.stars} of 3 stars`);
      starsNode.replaceChildren(...[0, 1, 2].map((i) => {
        const pip = element("span", i < data.stars ? "is-filled" : "is-empty");
        setAttribute(pip, "aria-hidden", "true"); pip.textContent = i < data.stars ? "★" : "☆";
        return pip;
      }));
      const summary = `${data.title}: ${data.starPips} · ${data.goalText} (${data.percent}%)`;
      setAttribute(root, "title", summary); setAttribute(track, "title", summary);
      setAttribute(track, "aria-valuemax", `${data.targetMax}`);
      setAttribute(track, "aria-valuenow", `${data.score}`);
      setAttribute(track, "aria-valuetext", `${data.score}/${data.targetMax} (${data.percent}%)`);
      setAttribute(track, "aria-label", data.ariaLabel);
      setStyle(fill, "width", `${data.percent}%`);
      goal.classList.toggle("is-champion", data.champion); setText(goal, data.goalText);
    },
  };
}
