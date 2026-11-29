import "./battle.css";
import { element, setAttribute, setText, svgElement } from "./dom";
import type {
  BattleAmbush, BattleMemberVitalsView, BattleTalk, FirstStrikeTool, FluteAssistKind,
} from "../core";
import type { BattleCutinView } from "../shell/battle-cutin";
import type { BattleLoadoutPin, BattleWeatherPillView } from "../shell/battle-loadout";
import type { DialogueView } from "./sticker";
import { createBattleCutinRibbon } from "./battle-cutin-ribbon";
import { createBattlePinsStrip } from "./battle-loadout-strip";
import { createBattleWeatherPill } from "./battle-weather-pill";
import {
  battleLassoIcon, createBattleEnergyMeter, createBattlePortraitStrip,
} from "./battle-meters";
import type { BattlePortraitItem } from "./battle-portraits";
import {
  classifyBattlePopup, createBattlePopupsLayer, type BattlePopupKind, type BattlePopupSide,
  type BattlePopupSnapshot, type BattlePopupSpec,
} from "./battle-popups";
import {
  battlePeekData, checkMechanicLabel, formatPeekOddsNote, formatPeekStatusNote,
  stepMultiFoeTargetIndex, type BattlePeekData, type BattlePeekOptions, type BattlePeekStatus,
  type CheckKind,
} from "./battle-peek";
import {
  createBattlePeekCard, createBossIntentSticker, createFoeFormationHud, createPhase2Banner,
  createStatusPills, type BattleFoePlateItem, type BattleIntentItem, type BattleStatusPillView,
  type BossPhase2BannerView,
} from "./battle-overlays";

export {
  battlePeekData, checkMechanicLabel, classifyBattlePopup, formatPeekOddsNote,
  formatPeekStatusNote, stepMultiFoeTargetIndex, type BattlePeekData, type BattlePeekOptions,
  type BattlePeekStatus, type BattlePopupKind, type BattlePopupSide, type BattlePopupSnapshot,
  type BattlePopupSpec, type CheckKind,
};
export { createBattleCheck, type BattleCheckView, type TimingGrade } from "./battle-checks";
export { skillTrayPreview, type BattleSkillItem, type SkillTrayRenderView } from "./battle-skills";
export {
  battleCommandPreview, createBattlePeekCard, createBossIntentSticker, createCommandMenu,
  createFeelingBubble, createFoeFormationHud, createPhase2Banner, createRewardSticker,
  createStatusPills, createWindUpBubbles, statusIconMarkup, type BattleAllyTargetItem,
  type BattleCommand, type BattleFoePlateItem, type BattleIntentItem, type BattleStatusPillView,
  type BattleTreatItem, type BossPhase2BannerView, type CommandMenuView, type FeelingBubbleView,
  type RewardStickerView, type WindUpView,
} from "./battle-overlays";

export type BattleActionKeys = { together: string; lasso: string; flute: string; peek: string };

export function battleActionKeys(mode: "keyboard" | "gamepad"): BattleActionKeys {
  if (mode === "gamepad") {
    return { together: "B", lasso: "LB", flute: "RB", peek: "View" };
  }
  return { together: "X", lasso: "R", flute: "F", peek: "I" };
}

/** Project battle Talk's core dialogue state onto the shared sticker dialogue. */
export function battleTalkDialogueView(talk: BattleTalk): DialogueView {
  const complete = talk.revealed >= talk.text.length;
  return {
    speaker: talk.speaker,
    text: talk.text,
    revealed: talk.revealed,
    choices: complete ? talk.choices.map((text) => ({ text })) : [],
    selected: talk.selected,
    canAdvance: complete && talk.choices.length === 0,
  };
}

/**
 * While a Talk question's answers are on screen the HUD steps aside (spec
 * 8.1): on a phone the band between it and the dialogue box is too short for
 * three 44 px answers, and the meter only moves once an answer is picked.
 */
export function talkChoicesShown(talk: BattleTalk | null): boolean {
  return talk !== null && talk.choices.length > 0 && talk.revealed >= talk.text.length;
}

export type BattleHudView = {
  visible: boolean;
  energy: number;
  energyMax: number;
  magic?: number;
  magicMax?: number;
  level: number;
  /** 0..1 */
  calm: number;
  critterName: string;
  sparkle: { count: number; max: number; ready: boolean } | null;
  fluteAssist: { available: boolean; label: string; kind: FluteAssistKind } | null;
  burstSoften: number;
  lassoAssist: { available: boolean; windUp: boolean } | null;
  lassoSteady: boolean;
  statuses?: readonly BattleStatusPillView[];
  firstStrike?: FirstStrikeTool | null;
  ambush?: BattleAmbush | null;
  portraits?: readonly BattlePortraitItem[];
  partyVitals?: readonly BattleMemberVitalsView[];
  popupSnapshot?: BattlePopupSnapshot | null;
  canPeek?: boolean;
  peekOpen?: boolean;
  peek?: BattlePeekData | null;
  inputMode?: "keyboard" | "gamepad";
  foes?: readonly BattleFoePlateItem[];
  bossPhase2?: BossPhase2BannerView;
  bossIntent?: BattleIntentItem | null;
  equippedPins?: readonly BattleLoadoutPin[];
  cutin?: BattleCutinView | null;
  weatherResonance?: BattleWeatherPillView | null;
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Remaining fizz fraction (1..0) shown by the countdown battle meter. */
export function battleMeterRemaining(calm: number): number {
  return 1 - clamp01(calm);
}

function battlePathIcon(
  svgClass: string, viewBox: string, pathClass: string, d: string,
): SVGSVGElement {
  const svg = svgElement("svg", svgClass);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  const path = svgElement("path", pathClass);
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}

const SPARKLE_STAR_D =
  "M12 2.2 L14.9 8.7 L22 9.4 L16.6 14 L18.3 21 L12 17.2 L5.7 21 L7.4 14 L2 9.4 L9.1 8.7 Z";
const SOFTEN_SPARKLE_D =
  "M12 2 L14.8 9.2 L22 12 L14.8 14.8 L12 22 L9.2 14.8 L2 12 L9.2 9.2 Z";
const CALM_HEART_D =
  "M10 17.2 C3.6 12.6 1.8 9.6 2.6 6.6 C3.6 3.4 7.6 2.8 10 6 " +
  "C12.4 2.8 16.4 3.4 17.4 6.6 C18.2 9.6 16.4 12.6 10 17.2 Z";

const sparkleStarIcon = (filled = false): SVGSVGElement =>
  battlePathIcon(
    filled ? "battle-sparkle-star is-full" : "battle-sparkle-star",
    "0 0 24 24",
    "battle-sparkle-star-path",
    SPARKLE_STAR_D,
  );

const softenSparkleIcon = (): SVGSVGElement =>
  battlePathIcon("battle-soften-icon", "0 0 24 24", "battle-soften-icon-path", SOFTEN_SPARKLE_D);

const calmHeartIcon = (): SVGSVGElement =>
  battlePathIcon("battle-calm-heart", "0 0 20 20", "battle-calm-heart-path", CALM_HEART_D);

function fluteNoteIcon(): SVGSVGElement {
  const svg = svgElement("svg", "battle-flute-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = svgElement("path", "battle-flute-icon-path");
  path.setAttribute("d", "M9 18 V6 L19 4 V16");
  const headA = svgElement("ellipse", "battle-flute-icon-head");
  const headB = svgElement("ellipse", "battle-flute-icon-head");
  for (const [node, cx, cy] of [[headA, "6.5", "18"], [headB, "16.5", "16"]] as const) {
    node.setAttribute("cx", cx); node.setAttribute("cy", cy);
    node.setAttribute("rx", "3"); node.setAttribute("ry", "2.2");
  }
  svg.append(path, headA, headB);
  return svg;
}

export function createBattleHud(root: HTMLElement): {
  render: (view: BattleHudView) => void;
  onTogether: (callback: () => void) => void;
  onFlute: (callback: () => void) => void;
  onLasso: (callback: () => void) => void;
  onPeekToggle: (callback: () => void) => void;
  onPeekClose: (callback: () => void) => void;
  onPeekStepTarget: (callback: (delta: -1 | 1) => void) => void;
  onSelectTarget: (callback: (index: number) => void) => void;
} {
  let togetherHandler: () => void = () => undefined;
  let fluteHandler: () => void = () => undefined;
  let lassoHandler: () => void = () => undefined;
  let peekToggleHandler: () => void = () => undefined;
  let peekable = false;
  const hud = element("div", "battle-hud");
  const energyMeter = createBattleEnergyMeter();
  const portraitStrip = createBattlePortraitStrip();
  const actionsLeft = element("div", "battle-actions-left");
  actionsLeft.hidden = true;
  const sparklePill = element("div", "battle-sparkle-pill");
  sparklePill.setAttribute("role", "status");
  sparklePill.hidden = true;
  const makeActionBtn = (
    className: string, icon: SVGSVGElement, keyText: string,
    onClick: () => void, labelText?: string,
  ): { btn: HTMLButtonElement; label: HTMLSpanElement; key: HTMLSpanElement } => {
    const btn = element("button", className);
    btn.type = "button";
    btn.hidden = true;
    const label = element("span", "battle-action-label");
    if (labelText !== undefined) label.textContent = labelText;
    const key = element("span", "battle-action-key");
    key.setAttribute("aria-hidden", "true");
    key.textContent = keyText;
    btn.append(icon, label, key);
    btn.addEventListener("click", onClick);
    return { btn, label, key };
  };
  const { btn: togetherBtn, key: togetherKey } = makeActionBtn(
    "battle-together-btn", sparkleStarIcon(true), "X", () => togetherHandler(), "Together!",
  );
  const { btn: fluteBtn, label: fluteLabel, key: fluteKey } = makeActionBtn(
    "battle-flute-btn", fluteNoteIcon(), "F", () => fluteHandler(),
  );
  const softenPill = element("div", "battle-soften-pill");
  softenPill.hidden = true;
  const softenLabel = element("span", "battle-action-label");
  softenLabel.textContent = "Softened";
  softenPill.append(softenSparkleIcon(), softenLabel);
  const { btn: lassoBtn, label: lassoLabel, key: lassoKey } = makeActionBtn(
    "battle-lasso-btn", battleLassoIcon(), "R", () => lassoHandler(),
  );
  const steadyPill = element("div", "battle-steady-pill");
  steadyPill.setAttribute("role", "status");
  steadyPill.hidden = true;
  const steadyLabel = element("span", "battle-action-label");
  steadyLabel.textContent = "✦ Steady";
  steadyPill.append(steadyLabel);
  actionsLeft.append(sparklePill, togetherBtn, lassoBtn, fluteBtn, softenPill, steadyPill);
  const partyStatuses = createStatusPills(actionsLeft, "party");
  const calm = element("section", "battle-meter battle-calm");
  const calmLabel = element("span", "battle-meter-label");
  const calmRow = element("div", "battle-calm-row");
  const calmHeart = calmHeartIcon();
  const track = element("div", "battle-calm-track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-valuemin", "0"); track.setAttribute("aria-valuemax", "100");
  track.setAttribute("aria-valuenow", "100"); track.setAttribute("aria-label", "Critter fizz");
  const fill = element("div", "battle-calm-fill");
  track.append(fill);
  calmRow.append(calmHeart, track);
  calm.append(calmLabel, calmRow);
  calm.addEventListener("click", () => { if (peekable) peekToggleHandler(); });
  calm.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (!peekable || event.repeat) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); event.stopPropagation(); peekToggleHandler();
    }
  });
  hud.append(energyMeter.root, portraitStrip.root, actionsLeft, calm);
  const foeHud = createFoeFormationHud(hud);
  const pinsStrip = createBattlePinsStrip(hud); const weatherPill = createBattleWeatherPill(hud);
  const phase2Banner = createPhase2Banner(hud); const cutinRibbon = createBattleCutinRibbon(hud);
  const bossIntentBadge = createBossIntentSticker(calm);
  const critterStatuses = createStatusPills(hud, "critter");
  hud.hidden = true;
  root.append(hud);
  const peekCard = createBattlePeekCard(root);
  const popups = createBattlePopupsLayer(root);
  return {
    onTogether: (callback) => { togetherHandler = callback; },
    onFlute: (callback) => { fluteHandler = callback; },
    onLasso: (callback) => { lassoHandler = callback; },
    onPeekToggle: (callback) => { peekToggleHandler = callback; },
    onPeekClose: (callback) => { peekCard.onClose(callback); },
    onPeekStepTarget: (callback) => { peekCard.onStepTarget(callback); },
    onSelectTarget: (callback) => { foeHud.onSelectTarget(callback); },
    render: (view) => {
      hud.hidden = !view.visible;
      const keys = battleActionKeys(view.inputMode ?? "keyboard");
      setText(togetherKey, keys.together);
      setText(lassoKey, keys.lasso); setText(fluteKey, keys.flute);
      const activeVitals =
        view.partyVitals?.find((entry) => entry.active) ?? view.partyVitals?.[0];
      energyMeter.render({
        actorName: activeVitals?.name,
        energy: activeVitals?.life ?? view.energy,
        energyMax: activeVitals?.lifeMax ?? view.energyMax,
        stamina: activeVitals?.energy,
        staminaMax: activeVitals?.energyMax,
        level: activeVitals?.level ?? view.level,
        magic: activeVitals?.magic ?? view.magic,
        magicMax: activeVitals?.magicMax ?? view.magicMax,
      });
      portraitStrip.render(view.visible ? (view.portraits ?? []) : [], view.partyVitals);
      const showSparkle = view.visible && view.sparkle !== null &&
        view.sparkle.count > 0 && !view.sparkle.ready;
      sparklePill.hidden = !showSparkle;
      if (view.sparkle !== null) {
        const starMax = Math.max(1, view.sparkle.max);
        while (sparklePill.children.length < starMax) sparklePill.append(sparkleStarIcon());
        while (sparklePill.children.length > starMax) sparklePill.lastElementChild?.remove();
        for (let index = 0; index < sparklePill.children.length; index += 1) {
          sparklePill.children.item(index)?.classList.toggle("is-full", index < view.sparkle.count);
        }
        setAttribute(sparklePill, "aria-label", `Sparkle ${view.sparkle.count} of ${starMax}`);
      }
      const showTogether = view.visible && view.sparkle?.ready === true;
      togetherBtn.hidden = !showTogether;
      const showFlute = view.visible && view.fluteAssist?.available === true;
      fluteBtn.hidden = !showFlute;
      if (view.fluteAssist !== null) {
        setText(fluteLabel, view.fluteAssist.label);
        setAttribute(fluteBtn, "aria-label", `Flute: ${view.fluteAssist.label}`);
      }
      const showSoften = view.visible && view.burstSoften > 0;
      softenPill.hidden = !showSoften;
      const showLasso = view.visible && view.lassoAssist?.available === true;
      lassoBtn.hidden = !showLasso;
      if (view.lassoAssist !== null) {
        setText(lassoLabel, view.lassoAssist.windUp ? "Pop Bubble!" : "Lasso");
        setAttribute(
          lassoBtn, "aria-label", view.lassoAssist.windUp ? "Lasso: Pop Bubble!" : "Lasso",
        );
      }
      const showSteady = view.visible && view.lassoSteady;
      steadyPill.hidden = !showSteady;
      const allStatuses = view.visible ? (view.statuses ?? []) : [];
      const partyList = allStatuses.filter((status) => status.target === "party");
      const critterList = allStatuses.filter((status) => status.target === "critter");
      partyStatuses.render(partyList);
      critterStatuses.render(critterList);
      actionsLeft.hidden =
        !showSparkle && !showTogether && !showFlute && !showSoften &&
        !showLasso && !showSteady && partyList.length === 0;
      const multiFoe = view.visible && (view.foes?.length ?? 0) > 1;
      calm.hidden = multiFoe;
      foeHud.render(multiFoe ? (view.foes ?? []) : []);
      const activePhase2 = view.visible ? (view.bossPhase2 ?? null) : null;
      phase2Banner.render(activePhase2);
      cutinRibbon.render(view.visible ? view.cutin : null);
      bossIntentBadge.render(
        view.visible && !multiFoe && activePhase2 !== null ? (view.bossIntent ?? null) : null,
      );
      setText(calmLabel, view.critterName.toUpperCase());
      const calmFraction = clamp01(view.calm);
      const remainingFraction = battleMeterRemaining(view.calm);
      setAttribute(track, "aria-label", `${view.critterName} fizz`);
      calmHeart.classList.toggle("is-warm", calmFraction >= 0.75);
      setAttribute(track, "aria-valuenow", String(Math.round(remainingFraction * 100)));
      fill.style.width = `${remainingFraction * 100}%`;
      peekable = view.visible && view.canPeek === true;
      calm.classList.toggle("is-peekable", peekable);
      if (peekable) {
        setAttribute(calm, "role", "button");
        setAttribute(calm, "tabindex", "0");
        setAttribute(calm, "aria-expanded", String(view.peekOpen === true));
        setAttribute(calm, "aria-label", `${view.critterName}. Inspect critter field guide`);
        setAttribute(calm, "title", `Inspect critter field guide (${keys.peek})`);
      } else {
        for (const attr of ["role", "tabindex", "aria-expanded", "aria-label", "title"]) {
          if (calm.hasAttribute(attr)) calm.removeAttribute(attr);
        }
      }
      const peek = view.visible && view.peekOpen === true ? (view.peek ?? null) : null;
      pinsStrip.render(view.visible ? view.equippedPins : undefined);
      weatherPill.render(view.visible ? view.weatherResonance : null);
      peekCard.render(peek, view.visible);
      popups.sync(view.popupSnapshot ?? null, view.ambush);
    },
  };
}
