import "./battle.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import type { BattleAmbush, BattleMemberVitalsView, FirstStrikeTool, FluteAssistKind }
  from "../core";
import type { BattleCutinView } from "../shell/battle-cutin";
import type { BattleEncorePillView, BattleLoadoutPin, BattleWeatherPillView }
  from "../shell/battle-loadout";
import { createBattleCutinRibbon } from "./battle-cutin-ribbon";
import { createBattleEncorePill } from "./battle-encore-pill";
import { battleActionKeys, battleMeterRemaining, battlePathIcon, battleTalkDialogueView,
  calmHeartIcon, fluteNoteIcon, makeBattleActionButton, softenSparkleIcon, sparkleStarIcon,
  talkChoicesShown, type BattleActionKeys } from "./battle-hud-icons";
import { createBattlePinsStrip } from "./battle-loadout-strip";
import { createTogetherButtonPolish, formatTogetherComboTooltip } from "./battle-together-polish";
import { createBattleWeatherPill } from "./battle-weather-pill";
import { battleLassoIcon, createBattleEnergyMeter, createBattlePortraitStrip }
  from "./battle-meters";
import type { BattlePortraitItem } from "./battle-portraits";
import { classifyBattlePopup, createBattlePopupsLayer, type BattlePopupKind, type BattlePopupSide,
  type BattlePopupSnapshot, type BattlePopupSpec } from "./battle-popups";
import { battlePeekData, checkMechanicLabel, formatPeekOddsNote, formatPeekStatusNote,
  stepMultiFoeTargetIndex, type BattlePeekData, type BattlePeekOptions, type BattlePeekStatus,
  type CheckKind } from "./battle-peek";
import { createBattlePeekCard, createBossIntentSticker, createFoeFormationHud, createPhase2Banner,
  createStatusPills, type BattleFoePlateItem, type BattleIntentItem, type BattleStatusPillView,
  type BossPhase2BannerView } from "./battle-overlays";
export { battleActionKeys, battleMeterRemaining, battlePathIcon, battlePeekData,
  battleTalkDialogueView, checkMechanicLabel, classifyBattlePopup, fluteNoteIcon,
  formatPeekOddsNote, formatPeekStatusNote, stepMultiFoeTargetIndex, talkChoicesShown,
  type BattleActionKeys, type BattlePeekData, type BattlePeekOptions, type BattlePeekStatus,
  type BattlePopupKind, type BattlePopupSide, type BattlePopupSnapshot, type BattlePopupSpec,
  type CheckKind };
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
export type BattleHudView = {
  visible: boolean; energy: number; energyMax: number; magic?: number; magicMax?: number;
  level: number; calm: number; critterName: string;
  sparkle: { count: number; max: number; ready: boolean } | null;
  fluteAssist: { available: boolean; label: string; kind: FluteAssistKind } | null;
  burstSoften: number; lassoAssist: { available: boolean; windUp: boolean } | null;
  lassoSteady: boolean; statuses?: readonly BattleStatusPillView[];
  firstStrike?: FirstStrikeTool | null; ambush?: BattleAmbush | null;
  portraits?: readonly BattlePortraitItem[]; partyVitals?: readonly BattleMemberVitalsView[];
  popupSnapshot?: BattlePopupSnapshot | null; canPeek?: boolean; peekOpen?: boolean;
  peek?: BattlePeekData | null; inputMode?: "keyboard" | "gamepad";
  foes?: readonly BattleFoePlateItem[]; bossPhase2?: BossPhase2BannerView;
  bossIntent?: BattleIntentItem | null; equippedPins?: readonly BattleLoadoutPin[];
  cutin?: BattleCutinView | null; weatherResonance?: BattleWeatherPillView | null;
  encoreChallenge?: BattleEncorePillView | null;
};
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
  let togetherHandler: () => void = () => undefined, fluteHandler: () => void = () => undefined,
    lassoHandler: () => void = () => undefined, peekToggleHandler: () => void = () => undefined,
    peekable = false;
  const hud = element("div", "battle-hud"), energyMeter = createBattleEnergyMeter(),
    portraitStrip = createBattlePortraitStrip(),
    actionsLeft = element("div", "battle-actions-left");
  actionsLeft.hidden = true;
  const sparklePill = element("div", "battle-sparkle-pill");
  sparklePill.setAttribute("role", "progressbar");
  sparklePill.setAttribute("aria-valuemin", "0"); sparklePill.setAttribute("aria-valuemax", "3");
  sparklePill.setAttribute("aria-valuenow", "0"); sparklePill.hidden = true;
  sparklePill.setAttribute("aria-label", "Sparkle 0 of 3");
  const { btn: togetherBtn, key: togetherKey } = makeBattleActionButton(
    "battle-together-btn", sparkleStarIcon(true), "X", () => togetherHandler(), "Together!",
  );
  const togetherPolish = createTogetherButtonPolish(togetherBtn);
  const { btn: fluteBtn, label: fluteLabel, key: fluteKey } = makeBattleActionButton(
    "battle-flute-btn", fluteNoteIcon(), "F", () => fluteHandler(),
  );
  const softenPill = element("div", "battle-soften-pill");
  softenPill.setAttribute("role", "status"); softenPill.setAttribute("aria-live", "polite");
  softenPill.setAttribute("aria-atomic", "true");
  softenPill.title = "Harmony Flute softens the next enemy burst";
  softenPill.hidden = true;
  const softenLabel = element("span", "battle-action-label");
  softenLabel.textContent = "Softened"; softenPill.append(softenSparkleIcon(), softenLabel);
  const { btn: lassoBtn, label: lassoLabel, key: lassoKey } = makeBattleActionButton(
    "battle-lasso-btn", battleLassoIcon(), "R", () => lassoHandler(),
  );
  const steadyPill = element("div", "battle-steady-pill");
  steadyPill.setAttribute("role", "status"); steadyPill.setAttribute("aria-live", "polite");
  steadyPill.setAttribute("aria-atomic", "true");
  steadyPill.title = "Rainbow Lasso steadies your next dodge timing";
  steadyPill.hidden = true;
  const steadyLabel = element("span", "battle-action-label");
  steadyLabel.textContent = "✦ Steady"; steadyPill.append(steadyLabel);
  actionsLeft.append(sparklePill, togetherBtn, lassoBtn, fluteBtn, softenPill, steadyPill);
  const partyStatuses = createStatusPills(actionsLeft, "party");
  const calm = element("section", "battle-meter battle-calm");
  const calmLabel = element("span", "battle-meter-label");
  const calmRow = element("div", "battle-calm-row"); const calmHeart = calmHeartIcon();
  const track = element("div", "battle-calm-track");
  track.setAttribute("role", "progressbar"); track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100"); track.setAttribute("aria-valuenow", "100");
  track.setAttribute("aria-valuetext", "100% fizz");
  track.setAttribute("aria-label", "Critter fizz");
  const fill = element("div", "battle-calm-fill"); track.append(fill);
  calmRow.append(calmHeart, track); calm.append(calmLabel, calmRow);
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
  const encorePill = createBattleEncorePill(hud);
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
        setAttribute(sparklePill, "aria-valuemax", String(starMax));
        setAttribute(sparklePill, "aria-valuenow", String(view.sparkle.count));
        setAttribute(
          sparklePill, "aria-valuetext", `${view.sparkle.count} of ${starMax} Sparkle stars`,
        );
        setAttribute(sparklePill, "aria-label", `Sparkle ${view.sparkle.count} of ${starMax}`);
        setAttribute(sparklePill, "title", `Sparkle ${view.sparkle.count} of ${starMax}`);
      }
      const showTogether = view.visible && view.sparkle?.ready === true;
      togetherBtn.hidden = !showTogether;
      const { castIds } = togetherPolish.sync(showTogether, view.portraits, view.partyVitals);
      setAttribute(togetherBtn, "aria-label", formatTogetherComboTooltip(castIds, ""));
      setAttribute(togetherBtn, "title", formatTogetherComboTooltip(castIds, keys.together));
      const showFlute = view.visible && view.fluteAssist?.available === true;
      fluteBtn.hidden = !showFlute;
      if (view.fluteAssist !== null) {
        setText(fluteLabel, view.fluteAssist.label);
        const fluteDesc =
          `Flute: ${view.fluteAssist.label} · Harmony Flute Chime · Bonus Calm & Sparkle`;
        setAttribute(fluteBtn, "aria-label", fluteDesc);
        setAttribute(fluteBtn, "title", `${fluteDesc} (${keys.flute})`);
      }
      const showSoften = view.visible && view.burstSoften > 0;
      softenPill.hidden = !showSoften;
      const showLasso = view.visible && view.lassoAssist?.available === true;
      lassoBtn.hidden = !showLasso;
      if (view.lassoAssist !== null) {
        const lassoText = view.lassoAssist.windUp ? "Lasso: Pop Bubble!" : "Lasso";
        setText(lassoLabel, view.lassoAssist.windUp ? "Pop Bubble!" : "Lasso");
        const lassoDesc = view.lassoAssist.windUp
          ? `${lassoText} · Rainbow Lasso Snag · Pops Wind-Up & Bonus Calm`
          : `${lassoText} · Rainbow Lasso Snag · Bonus Calm & Tangled`;
        setAttribute(lassoBtn, "aria-label", lassoDesc);
        setAttribute(lassoBtn, "title", `${lassoDesc} (${keys.lasso})`);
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
      const calmFraction = Math.min(1, Math.max(0, view.calm));
      const remainingFraction = battleMeterRemaining(view.calm);
      const fizzPct = Math.round(remainingFraction * 100);
      setAttribute(track, "aria-label", `${view.critterName} fizz`);
      calmHeart.classList.toggle("is-warm", calmFraction >= 0.75);
      setAttribute(track, "aria-valuenow", String(fizzPct));
      setAttribute(track, "aria-valuetext", `${fizzPct}% fizz`);
      setStyle(fill, "width", `${remainingFraction * 100}%`);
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
      encorePill.render(view.visible ? view.encoreChallenge : null);
      peekCard.render(peek, view.visible);
      popups.sync(view.popupSnapshot ?? null, view.ambush);
    },
  };
}
