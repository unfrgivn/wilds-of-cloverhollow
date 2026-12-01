import "./journal-camp-polish.css";
import { element, setAttribute, setText } from "./dom";
import { campEnergyMarkup, campLeafMarkup, campMagicMarkup, computeCampSummary,
  type JournalVitalsView } from "./journal-camp-format";
import { makeCampButton, makeVitalPill, syncCampTargetPills, syncSpecialtyTreatPills,
  syncVitalPills } from "./journal-camp-render";
import { isLowOverworldLife } from "./overworld-vitals";
import { preloadPortraitMedallions } from "./portrait-medallion";
import type { CarriedTreat } from "../core/journal";
import type { VitalTarget } from "../core/types";

export {
  campEnergyMarkup, campLeafMarkup, campMagicMarkup, campTargetPortraitExpression,
  computeCampSummary, formatCampTargetLabel, formatCampTreatPresentation, isPartyCastId,
  memberNeedsVital, shareHalf, sumPartyVitals,
  type CampSummaryView, type JournalMemberVitalsView, type JournalVitalsView,
  type PartyCastId, type VitalsTriplet,
} from "./journal-camp-format";

export type JournalCampHandlers = {
  onCastRecover: (callback: (target: VitalTarget) => string | null) => void;
  onUseSnack: (callback: (target: VitalTarget) => string | null) => void;
  onUseTreat: (callback: (treatId: string, target: VitalTarget) => string | null) => void;
};

export type JournalCampSection = JournalCampHandlers & {
  campBar: HTMLElement; treatsStrip: HTMLDivElement; clearStatus: () => void;
  render: (v: JournalVitalsView | undefined, s: number, t: readonly CarriedTreat[]) => void;
};

export function stepStripIndex(key: string, currentIdx: number, count: number): number {
  const base = currentIdx >= 0 ? currentIdx : 0;
  if (key === "ArrowRight") return (base + 1) % count;
  if (key === "ArrowLeft") return (base - 1 + count) % count;
  return key === "Home" ? 0 : key === "End" ? count - 1 : -1;
}

/** Builds the interactive Journal Vitals & Camp bar and carried Specialty Treats strip. */
export function createJournalCampSection(): JournalCampSection {
  const campBar = element("section", "journal-camp");
  campBar.setAttribute("aria-label", "Vitals and camp recovery"); campBar.hidden = true;
  const targetRow = element("div", "journal-camp-targets");
  targetRow.setAttribute("role", "radiogroup");
  targetRow.setAttribute("aria-label", "Party camp target"); targetRow.hidden = true;

  const campRow = element("div", "journal-camp-row");
  const campSummary = element("div", "journal-camp-summary");
  const campScope = element("span", "journal-camp-scope");
  campScope.textContent = "All Party"; campScope.hidden = true;

  const vitalPills = {
    life: makeVitalPill("journal-camp-life", campLeafMarkup),
    energy: makeVitalPill("journal-camp-energy", campEnergyMarkup),
    magic: makeVitalPill("journal-camp-magic", campMagicMarkup),
  };
  campSummary.append(campScope, vitalPills.life.node, vitalPills.energy.node,
    vitalPills.magic.node);

  const campActions = element("div", "journal-camp-actions");
  const recover = makeCampButton("recover", "Recover");
  const snack = makeCampButton("snack", "Snack");
  campActions.append(recover.button, snack.button);
  campRow.append(campSummary, campActions);

  const campStatus = element("div", "journal-camp-status");
  campStatus.setAttribute("role", "status"); campStatus.setAttribute("aria-live", "polite");
  campStatus.setAttribute("aria-atomic", "true"); campStatus.hidden = true;
  campBar.append(targetRow, campRow, campStatus);

  const treatsStrip = element("div", "journal-treats-strip");
  treatsStrip.setAttribute("role", "group");
  treatsStrip.setAttribute("aria-label", "Specialty treats"); treatsStrip.hidden = true;

  let onCastRecover: (target: VitalTarget) => string | null = () => null;
  let onUseSnack: (target: VitalTarget) => string | null = () => null;
  let onUseTreat: (treatId: string, target: VitalTarget) => string | null = () => null;
  let selectedTarget: VitalTarget = "fae"; let wasShowingTargets = false;
  let targetsSignature = ""; let treatsSignature = "";
  let lastVitals: JournalVitalsView | undefined;
  let lastSnacks = 0; let lastTreats: readonly CarriedTreat[] = [];
  const setCampStatus = (message: string): void => {
    setText(campStatus, message); campStatus.hidden = message === "";
  };

  const renderSection = (
    vitals: JournalVitalsView | undefined, snacks: number, treats: readonly CarriedTreat[],
  ): void => {
    lastVitals = vitals; lastSnacks = snacks; lastTreats = treats;
    campBar.hidden = vitals === undefined;
    let targetNeedsVital = false; let targetHasResting = false; let targetLabel = "Fae";

    if (vitals !== undefined) {
      const members = vitals.members;
      const showTargets = members.length > 1;
      if (!showTargets) selectedTarget = members[0]?.id ?? "fae";
      else if (selectedTarget !== "all" && !members.some((m) => m.id === selectedTarget)) {
        selectedTarget = "fae";
      }
      if (showTargets && !wasShowingTargets) void preloadPortraitMedallions();
      wasShowingTargets = showTargets;
      const memberKeys = members.map((m) => `${m.id}:${m.name}:${m.life}/${m.lifeMax}`).join("|");
      const nextTargetsSig = showTargets ? `${selectedTarget}|${memberKeys}` : "";
      if (nextTargetsSig !== targetsSignature) {
        targetsSignature = nextTargetsSig;
        syncCampTargetPills({
          targetRow, showTargets, members, selectedTarget,
          onSelectTarget: (target) => {
            if (selectedTarget === target) return;
            selectedTarget = target; renderSection(lastVitals, lastSnacks, lastTreats);
          },
        });
      }
      const isAll = selectedTarget === "all" && showTargets; campScope.hidden = !isAll;
      const summary = computeCampSummary(vitals, snacks, selectedTarget, isAll);
      targetLabel = summary.targetLabel; targetNeedsVital = summary.targetNeedsVital;
      targetHasResting = isAll ? members.some((m) => m.life <= 0) : summary.pills.life <= 0;
      const lowLife = isAll ? members.some((m) => isLowOverworldLife(m.life, m.lifeMax))
        : isLowOverworldLife(summary.pills.life, summary.pills.lifeMax);
      syncVitalPills(vitalPills, summary.pills, lowLife);
      const recTip = `${summary.recoverLabel} — ${summary.recoverDetail}`;
      recover.button.disabled = summary.recoverDisabled;
      setText(recover.label, summary.recoverLabel); setText(recover.detail, summary.recoverDetail);
      setAttribute(recover.button, "aria-label", recTip);
      setAttribute(recover.button, "title", recTip);
      const snkTip = `${summary.snackLabel} — ${summary.snackDetail}`;
      snack.button.disabled = summary.snackDisabled;
      setText(snack.label, summary.snackLabel); setText(snack.detail, summary.snackDetail);
      setAttribute(snack.button, "aria-label", snkTip);
      setAttribute(snack.button, "title", snkTip);
    }

    const treatAll = vitals !== undefined && vitals.members.length > 1 && selectedTarget === "all";
    const treatSig = treats
      .map((i) => `${i.id}:${i.count}:${i.energy}:${i.stamina}:${i.magic}:${i.revives ? 1 : 0}`)
      .join("|");
    const nextTreatsSignature =
      `${vitals === undefined ? "0" : targetNeedsVital ? "open" : "full"}|` +
      `${targetHasResting ? "rest" : "up"}|${selectedTarget}|${targetLabel}|${treatSig}`;
    if (nextTreatsSignature !== treatsSignature) {
      treatsSignature = nextTreatsSignature;
      syncSpecialtyTreatPills({
        treatsStrip, treats, vitalsPresent: vitals !== undefined, treatAll,
        targetLabel, targetHasResting, targetNeedsVital,
        onPickTreat: (treatId) => {
          const message = onUseTreat(treatId, selectedTarget);
          if (message !== null) setCampStatus(message);
        },
      });
    }
  };

  targetRow.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const pills = [...targetRow.querySelectorAll<HTMLButtonElement>(".journal-camp-target")];
    if (pills.length === 0) return;
    const active = event.target instanceof HTMLElement
      ? event.target.closest<HTMLButtonElement>(".journal-camp-target") : null;
    const currentIdx = active === null
      ? pills.findIndex((pill) => pill.getAttribute("aria-checked") === "true")
      : pills.indexOf(active);
    const nextIdx = stepStripIndex(event.key, currentIdx, pills.length);
    const nextTarget = nextIdx >= 0 ? pills[nextIdx]?.getAttribute("data-camp-target") : null;
    if (nextTarget === null || nextTarget === undefined) return;
    event.preventDefault(); event.stopPropagation();
    if (selectedTarget !== nextTarget) {
      selectedTarget = nextTarget; renderSection(lastVitals, lastSnacks, lastTreats);
    }
    targetRow
      .querySelector<HTMLButtonElement>(`.journal-camp-target[data-camp-target="${nextTarget}"]`)
      ?.focus();
  });

  treatsStrip.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const pills = [...treatsStrip.querySelectorAll<HTMLButtonElement>(".journal-treat-pill")]
      .filter((pill) => !pill.hidden && !pill.disabled);
    if (pills.length === 0) return;
    const active = event.target instanceof HTMLElement
      ? event.target.closest<HTMLButtonElement>(".journal-treat-pill") : null;
    const target = stepStripIndex(event.key, active === null ? -1 : pills.indexOf(active),
      pills.length);
    const nextPill = target >= 0 ? pills[target] : undefined;
    if (nextPill === undefined) return;
    event.preventDefault(); event.stopPropagation(); nextPill.focus({ preventScroll: true });
  });

  recover.button.addEventListener("click", () => {
    if (recover.button.disabled) return;
    const message = onCastRecover(selectedTarget); if (message !== null) setCampStatus(message);
  });
  snack.button.addEventListener("click", () => {
    if (snack.button.disabled) return;
    const message = onUseSnack(selectedTarget); if (message !== null) setCampStatus(message);
  });

  return {
    campBar, treatsStrip,
    clearStatus: () => { selectedTarget = "fae"; setCampStatus(""); },
    onCastRecover: (cb) => { onCastRecover = cb; },
    onUseSnack: (cb) => { onUseSnack = cb; },
    onUseTreat: (cb) => { onUseTreat = cb; },
    render: renderSection,
  };
}
