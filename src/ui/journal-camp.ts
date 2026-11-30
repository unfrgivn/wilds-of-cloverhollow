import "./journal-camp-polish.css";
import { element, setAttribute, setText } from "./dom";
import { heartMarkup, icon } from "./icons";
import {
  campEnergyMarkup, campLeafMarkup, campMagicMarkup, campTargetPortraitExpression,
  computeCampSummary, formatCampTargetLabel, formatCampTreatPresentation, isPartyCastId,
  type JournalVitalsView, type PartyCastId, type VitalsTriplet,
} from "./journal-camp-format";
import { isLowOverworldLife } from "./overworld-vitals";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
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
  render: (
    vitals: JournalVitalsView | undefined, snacks: number, treats: readonly CarriedTreat[],
  ) => void;
};

function makeVitalPill(className: string, svgMarkup: string): {
  node: HTMLSpanElement; text: HTMLSpanElement;
} {
  const node = element("span", `journal-camp-pill ${className}`);
  const text = element("span", "journal-camp-text");
  node.append(icon(svgMarkup, "journal-camp-icon"), text);
  return { node, text };
}

function makeCampButton(kind: "recover" | "snack", initialLabel: string): {
  button: HTMLButtonElement; label: HTMLSpanElement; detail: HTMLSpanElement;
} {
  const button = element("button", "journal-camp-btn");
  button.type = "button"; setAttribute(button, "data-camp", kind);
  const label = element("span", "journal-camp-btn-label"); label.textContent = initialLabel;
  const detail = element("span", "journal-camp-btn-detail");
  button.append(label, detail);
  return { button, label, detail };
}

export function stepStripIndex(key: string, currentIdx: number, count: number): number {
  const base = currentIdx >= 0 ? currentIdx : 0;
  if (key === "ArrowRight") return (base + 1) % count;
  if (key === "ArrowLeft") return (base - 1 + count) % count;
  return key === "Home" ? 0 : key === "End" ? count - 1 : -1;
}

/** Builds the interactive Journal Vitals & Camp bar and carried Specialty Treats strip. */
export function createJournalCampSection(): JournalCampSection {
  const campBar = element("section", "journal-camp");
  campBar.setAttribute("aria-label", "Vitals and camp recovery");
  campBar.hidden = true;

  const targetRow = element("div", "journal-camp-targets");
  targetRow.setAttribute("role", "radiogroup");
  targetRow.setAttribute("aria-label", "Party camp target");
  targetRow.hidden = true;

  const campRow = element("div", "journal-camp-row");
  const campSummary = element("div", "journal-camp-summary");

  const campScope = element("span", "journal-camp-scope");
  campScope.textContent = "All Party";
  campScope.hidden = true;

  const lifePill = makeVitalPill("journal-camp-life", campLeafMarkup);
  const energyPill = makeVitalPill("journal-camp-energy", campEnergyMarkup);
  const magicPill = makeVitalPill("journal-camp-magic", campMagicMarkup);
  campSummary.append(campScope, lifePill.node, energyPill.node, magicPill.node);

  const campActions = element("div", "journal-camp-actions");
  const recover = makeCampButton("recover", "Recover");
  const snack = makeCampButton("snack", "Snack");
  campActions.append(recover.button, snack.button);
  campRow.append(campSummary, campActions);

  const campStatus = element("div", "journal-camp-status");
  campStatus.setAttribute("role", "status");
  campStatus.setAttribute("aria-live", "polite");
  campStatus.setAttribute("aria-atomic", "true");
  campStatus.hidden = true;
  campBar.append(targetRow, campRow, campStatus);

  const treatsStrip = element("div", "journal-treats-strip");
  treatsStrip.setAttribute("role", "group");
  treatsStrip.setAttribute("aria-label", "Specialty treats");
  treatsStrip.hidden = true;

  let onCastRecover: (target: VitalTarget) => string | null = () => null;
  let onUseSnack: (target: VitalTarget) => string | null = () => null;
  let onUseTreat: (treatId: string, target: VitalTarget) => string | null = () => null;
  let selectedTarget: VitalTarget = "fae";
  let wasShowingTargets = false;
  let targetsSignature = "";
  let treatsSignature = "";
  let lastVitals: JournalVitalsView | undefined;
  let lastSnacks = 0;
  let lastTreats: readonly CarriedTreat[] = [];

  const setCampStatus = (message: string): void => {
    setText(campStatus, message);
    campStatus.hidden = message === "";
  };

  const setVitalsPills = (v: VitalsTriplet, lowLife: boolean): void => {
    setText(lifePill.text, `Life ${v.life}/${v.lifeMax}`);
    setAttribute(lifePill.node, "data-life", `${v.life}/${v.lifeMax}`);
    setAttribute(lifePill.node, "data-low-life", lowLife ? "on" : "off");
    setText(energyPill.text, `Energy ${v.energy}/${v.energyMax}`);
    setAttribute(energyPill.node, "data-energy", `${v.energy}/${v.energyMax}`);
    setText(magicPill.text, `Magic ${v.magic}/${v.magicMax}`);
    setAttribute(magicPill.node, "data-magic", `${v.magic}/${v.magicMax}`);
  };

  const renderSection = (
    vitals: JournalVitalsView | undefined,
    snacks: number,
    treats: readonly CarriedTreat[],
  ): void => {
    lastVitals = vitals;
    lastSnacks = snacks;
    lastTreats = treats;

    campBar.hidden = vitals === undefined;
    let targetNeedsVital = false;
    let targetHasResting = false;
    let targetLabel = "Fae";

    if (vitals !== undefined) {
      const members = vitals.members;
      const showTargets = members.length > 1;
      if (!showTargets) {
        selectedTarget = members[0]?.id ?? "fae";
      } else if (
        selectedTarget !== "all" &&
        !members.some((member) => member.id === selectedTarget)
      ) {
        selectedTarget = "fae";
      }

      if (showTargets && !wasShowingTargets) void preloadPortraitMedallions();
      wasShowingTargets = showTargets;
      const memberKeys = members.map((m) => `${m.id}:${m.name}:${m.life}/${m.lifeMax}`).join("|");
      const nextTargetsSig = showTargets ? `${selectedTarget}|${memberKeys}` : "";
      if (nextTargetsSig !== targetsSignature) {
        targetsSignature = nextTargetsSig;
        const hadFocusInTargets =
          typeof document !== "undefined" &&
          document.activeElement instanceof Node &&
          targetRow.contains(document.activeElement);
        targetRow.hidden = !showTargets;
        if (!showTargets) {
          targetRow.replaceChildren();
        } else {
          const makeTargetPill = (opts: {
            id: VitalTarget; label: string; ariaLabel: string; hurt: boolean;
            portrait?: { castId: PartyCastId; expr: PortraitExpression };
          }): HTMLButtonElement => {
            const cls = opts.id === "all" ? "journal-camp-target is-all" : "journal-camp-target";
            const btn = element("button", cls);
            btn.type = "button"; btn.setAttribute("role", "radio");
            setAttribute(btn, "data-camp-target", opts.id);
            const selected = selectedTarget === opts.id;
            btn.tabIndex = selected ? 0 : -1;
            setAttribute(btn, "aria-checked", String(selected));
            setAttribute(btn, "aria-label", opts.ariaLabel);
            setAttribute(btn, "data-hurt", opts.hurt ? "on" : "off");
            btn.classList.toggle("is-selected", selected);
            if (opts.portrait !== undefined) {
              btn.append(createPortraitMedallion(opts.portrait.castId, opts.portrait.expr, {
                size: 18, className: "journal-camp-target-portrait",
              }));
            }
            const nameNode = element("span", "journal-camp-target-name");
            nameNode.textContent = opts.label;
            btn.append(nameNode);
            if (opts.hurt) {
              const hurtDot = element("span", "journal-camp-target-hurt");
              hurtDot.setAttribute("aria-hidden", "true");
              btn.append(hurtDot);
            }
            btn.addEventListener("click", () => {
              if (selectedTarget === opts.id) return;
              selectedTarget = opts.id;
              renderSection(lastVitals, lastSnacks, lastTreats);
            });
            return btn;
          };
          const anyPartyHurt = members.some((member) => member.life < member.lifeMax);
          const targetButtons: HTMLButtonElement[] = [
            ...members.map((member) =>
              makeTargetPill({
                id: member.id, label: member.name, ariaLabel: formatCampTargetLabel(member),
                hurt: member.life < member.lifeMax,
                ...(isPartyCastId(member.id)
                  ? {
                      portrait: {
                        castId: member.id,
                        expr: campTargetPortraitExpression(member.life, member.lifeMax),
                      },
                    }
                  : {}),
              }),
            ),
            makeTargetPill({
              id: "all", label: "All", ariaLabel: "All party members", hurt: anyPartyHurt,
            }),
          ];
          targetRow.replaceChildren(...targetButtons);
          if (hadFocusInTargets) {
            targetButtons
              .find((button) => button.getAttribute("data-camp-target") === selectedTarget)
              ?.focus();
          }
        }
      }

      const isAll = selectedTarget === "all" && showTargets;
      campScope.hidden = !isAll;
      const summary = computeCampSummary(vitals, snacks, selectedTarget, isAll);
      targetLabel = summary.targetLabel;
      targetNeedsVital = summary.targetNeedsVital;
      targetHasResting = isAll
        ? members.some((m) => m.life <= 0)
        : summary.pills.life <= 0;
      const lowLife = isAll
        ? members.some((m) => isLowOverworldLife(m.life, m.lifeMax))
        : isLowOverworldLife(summary.pills.life, summary.pills.lifeMax);
      setVitalsPills(summary.pills, lowLife);
      recover.button.disabled = summary.recoverDisabled;
      setText(recover.label, summary.recoverLabel);
      setText(recover.detail, summary.recoverDetail);
      snack.button.disabled = summary.snackDisabled;
      setText(snack.label, summary.snackLabel);
      setText(snack.detail, summary.snackDetail);
    }

    const treatAll = vitals !== undefined && vitals.members.length > 1 && selectedTarget === "all";
    const nextTreatsSignature =
      `${vitals === undefined ? "0" : targetNeedsVital ? "open" : "full"}|` +
      `${targetHasResting ? "rest" : "up"}|${selectedTarget}|${targetLabel}|` +
      treats
        .map((i) =>
          `${i.id}:${i.count}:${i.energy}:${i.stamina}:${i.magic}:${i.revives ? 1 : 0}`,
        )
        .join("|");
    if (nextTreatsSignature !== treatsSignature) {
      treatsSignature = nextTreatsSignature;
      treatsStrip.hidden = treats.length === 0;
      if (treats.length === 0) {
        treatsStrip.replaceChildren();
      } else {
        const stripLabel = element("span", "journal-treats-label");
        stripLabel.textContent = "TREATS";
        treatsStrip.replaceChildren(
          stripLabel,
          ...treats.map((item) => {
            const pill = element("button", "journal-treat-pill");
            pill.type = "button";
            setAttribute(pill, "data-treat", item.id);
            const { ariaLabel, detailText } = formatCampTreatPresentation(item, {
              treatAll,
              targetLabel,
            });
            if (vitals !== undefined) {
              const canUse = item.revives === true
                ? (targetHasResting || targetNeedsVital)
                : targetNeedsVital;
              pill.disabled = item.count <= 0 || !canUse;
              setAttribute(pill, "aria-label", ariaLabel);
            }
            const detailNode = element("span", "journal-treat-detail");
            detailNode.textContent = detailText;
            pill.append(
              icon(heartMarkup, "journal-treat-heart"),
              `${item.name} ×${item.count}`,
              detailNode,
            );
            pill.addEventListener("click", () => {
              if (pill.disabled) return;
              const message = onUseTreat(item.id, selectedTarget);
              if (message !== null) setCampStatus(message);
            });
            return pill;
          }),
        );
      }
    }
  };

  targetRow.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const pills = [...targetRow.querySelectorAll<HTMLButtonElement>(".journal-camp-target")];
    if (pills.length === 0) return;
    const active = event.target instanceof HTMLElement
      ? event.target.closest<HTMLButtonElement>(".journal-camp-target")
      : null;
    const currentIdx = active === null
      ? pills.findIndex((pill) => pill.getAttribute("aria-checked") === "true")
      : pills.indexOf(active);
    const nextIdx = stepStripIndex(event.key, currentIdx, pills.length);
    const nextTarget = nextIdx >= 0 ? pills[nextIdx]?.getAttribute("data-camp-target") : null;
    if (nextTarget === null || nextTarget === undefined) return;
    event.preventDefault(); event.stopPropagation();
    if (selectedTarget !== nextTarget) {
      selectedTarget = nextTarget;
      renderSection(lastVitals, lastSnacks, lastTreats);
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
      ? event.target.closest<HTMLButtonElement>(".journal-treat-pill")
      : null;
    const idx = active === null ? -1 : pills.indexOf(active);
    const nextIdx = stepStripIndex(event.key, idx, pills.length);
    const target = nextIdx >= 0 ? pills[nextIdx] : undefined;
    if (target === undefined) return;
    event.preventDefault(); event.stopPropagation();
    target.focus({ preventScroll: true });
  });

  recover.button.addEventListener("click", () => {
    if (recover.button.disabled) return;
    const message = onCastRecover(selectedTarget);
    if (message !== null) setCampStatus(message);
  });
  snack.button.addEventListener("click", () => {
    if (snack.button.disabled) return;
    const message = onUseSnack(selectedTarget);
    if (message !== null) setCampStatus(message);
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
