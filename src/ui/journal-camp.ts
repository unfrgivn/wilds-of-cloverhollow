import "./journal-camp-polish.css";
import { element, setAttribute, setText } from "./dom";
import { heartMarkup, icon } from "./icons";
import { isLowOverworldLife } from "./overworld-vitals";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import type { CarriedTreat } from "../core/journal";
import type { VitalTarget } from "../core/types";

type PartyCastId = "fae" | "maddie" | "sue" | "jordan";

function isPartyCastId(id: string): id is PartyCastId {
  return id === "fae" || id === "maddie" || id === "sue" || id === "jordan";
}

/** Maps a party member's live HP to a gentle health-reactive watercolor portrait expression. */
export function campTargetPortraitExpression(life: number, lifeMax: number): PortraitExpression {
  return life < lifeMax ? "worried" : "happy";
}

/** Accessible VoiceOver label for a Journal Camp party target radio pill. */
export function formatCampTargetLabel(member: {
  name: string;
  life: number;
  lifeMax: number;
  energy: number;
  energyMax: number;
  magic: number;
  magicMax: number;
}): string {
  const safeLife = Math.max(0, member.life);
  const safeMax = Math.max(1, member.lifeMax);
  if (safeLife < safeMax) {
    return `${member.name}, ${safeLife} of ${safeMax} HP, needs healing`;
  }
  return `${member.name}, full health, ${safeLife} of ${safeMax} HP`;
}

export type JournalMemberVitalsView = {
  id: string;
  name: string;
  level: number;
  life: number;
  lifeMax: number;
  energy: number;
  energyMax: number;
  magic: number;
  magicMax: number;
};

export type JournalVitalsView = {
  life: number;
  lifeMax: number;
  energy: number;
  energyMax: number;
  magic: number;
  magicMax: number;
  members: JournalMemberVitalsView[];
  recoverHeal: number;
  recoverCost: number;
  recoverAllHeal: number;
  recoverAllCost: number;
  snackLife: number;
  snackEnergy: number;
  snackMagic: number;
};

export type JournalCampHandlers = {
  onCastRecover: (callback: (target: VitalTarget) => string | null) => void;
  onUseSnack: (callback: (target: VitalTarget) => string | null) => void;
  onUseTreat: (callback: (treatId: string, target: VitalTarget) => string | null) => void;
};

export type JournalCampSection = JournalCampHandlers & {
  campBar: HTMLElement;
  treatsStrip: HTMLDivElement;
  clearStatus: () => void;
  render: (
    vitals: JournalVitalsView | undefined,
    snacks: number,
    treats: readonly CarriedTreat[],
  ) => void;
};

const campLeafMarkup =
  '<path d="M2.5 14.5 C4.8 4.2, 12.6 3, 18 4.5 C16.4 11.8, 10.2 16.8, 2.5 14.5 Z" ' +
  'fill="#a2ce8f" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>' +
  '<path d="M3.4 13.8 L15.4 5.8" fill="none" stroke="#47321f" stroke-width="1.4" ' +
  'stroke-linecap="round"/>';

const campEnergyMarkup =
  '<path d="M11.8 1.6 L4.2 11.2 H9.6 L8.2 18.4 L15.8 8.8 H10.4 Z" ' +
  'fill="#f4b942" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>';

const campMagicMarkup =
  '<path d="M10 1.8 L12.4 7.6 L18.2 10 L12.4 12.4 L10 18.2 L7.6 12.4 L1.8 10 L7.6 7.6 Z" ' +
  'fill="#7fa4f5" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>';

function shareHalf(amount: number): number {
  return amount <= 0 ? 0 : Math.max(1, Math.ceil(amount * 0.5));
}

type VitalsTriplet = Pick<
  JournalMemberVitalsView,
  "life" | "lifeMax" | "energy" | "energyMax" | "magic" | "magicMax"
>;

function memberNeedsVital(member: VitalsTriplet): boolean {
  return (
    member.life < member.lifeMax ||
    member.energy < member.energyMax ||
    member.magic < member.magicMax
  );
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

  const campLife = element("span", "journal-camp-pill journal-camp-life");
  const campLifeText = element("span", "journal-camp-text");
  campLife.append(icon(campLeafMarkup, "journal-camp-icon"), campLifeText);

  const campEnergy = element("span", "journal-camp-pill journal-camp-energy");
  const campEnergyText = element("span", "journal-camp-text");
  campEnergy.append(icon(campEnergyMarkup, "journal-camp-icon"), campEnergyText);

  const campMagic = element("span", "journal-camp-pill journal-camp-magic");
  const campMagicText = element("span", "journal-camp-text");
  campMagic.append(icon(campMagicMarkup, "journal-camp-icon"), campMagicText);
  campSummary.append(campScope, campLife, campEnergy, campMagic);

  const campActions = element("div", "journal-camp-actions");
  const recoverBtn = element("button", "journal-camp-btn");
  recoverBtn.type = "button";
  setAttribute(recoverBtn, "data-camp", "recover");
  const recoverLabel = element("span", "journal-camp-btn-label");
  recoverLabel.textContent = "Recover";
  const recoverDetail = element("span", "journal-camp-btn-detail");
  recoverBtn.append(recoverLabel, recoverDetail);

  const snackBtn = element("button", "journal-camp-btn");
  snackBtn.type = "button";
  setAttribute(snackBtn, "data-camp", "snack");
  const snackLabel = element("span", "journal-camp-btn-label");
  snackLabel.textContent = "Snack";
  const snackDetail = element("span", "journal-camp-btn-detail");
  snackBtn.append(snackLabel, snackDetail);
  campActions.append(recoverBtn, snackBtn);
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
            id: VitalTarget;
            label: string;
            ariaLabel: string;
            hurt: boolean;
            portrait?: { castId: PartyCastId; expr: PortraitExpression };
          }): HTMLButtonElement => {
            const cls = opts.id === "all" ? "journal-camp-target is-all" : "journal-camp-target";
            const btn = element("button", cls);
            btn.type = "button";
            btn.setAttribute("role", "radio");
            setAttribute(btn, "data-camp-target", opts.id);
            const selected = selectedTarget === opts.id;
            btn.tabIndex = selected ? 0 : -1;
            setAttribute(btn, "aria-checked", String(selected));
            setAttribute(btn, "aria-label", opts.ariaLabel);
            setAttribute(btn, "data-hurt", opts.hurt ? "on" : "off");
            btn.classList.toggle("is-selected", selected);
            if (opts.portrait !== undefined) {
              btn.append(
                createPortraitMedallion(opts.portrait.castId, opts.portrait.expr, {
                  size: 18,
                  className: "journal-camp-target-portrait",
                }),
              );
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
                id: member.id,
                label: member.name,
                ariaLabel: formatCampTargetLabel(member),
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
              id: "all",
              label: "All",
              ariaLabel: "All party members",
              hurt: anyPartyHurt,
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
      const setVitalsPills = (v: VitalsTriplet, lowLife: boolean): void => {
        setText(campLifeText, `Life ${v.life}/${v.lifeMax}`);
        setAttribute(campLife, "data-life", `${v.life}/${v.lifeMax}`);
        setAttribute(campLife, "data-low-life", lowLife ? "on" : "off");
        setText(campEnergyText, `Energy ${v.energy}/${v.energyMax}`);
        setAttribute(campEnergy, "data-energy", `${v.energy}/${v.energyMax}`);
        setText(campMagicText, `Magic ${v.magic}/${v.magicMax}`);
        setAttribute(campMagic, "data-magic", `${v.magic}/${v.magicMax}`);
      };
      if (isAll) {
        targetLabel = "everyone";
        setVitalsPills(
          {
            life: members.reduce((sum, m) => sum + m.life, 0),
            lifeMax: members.reduce((sum, m) => sum + m.lifeMax, 0),
            energy: members.reduce((sum, m) => sum + m.energy, 0),
            energyMax: members.reduce((sum, m) => sum + m.energyMax, 0),
            magic: members.reduce((sum, m) => sum + m.magic, 0),
            magicMax: members.reduce((sum, m) => sum + m.magicMax, 0),
          },
          members.some((m) => isLowOverworldLife(m.life, m.lifeMax)),
        );
        const anyHurt = members.some((m) => m.life < m.lifeMax);
        const lowMp = vitals.magic < vitals.recoverAllCost;
        recoverBtn.disabled = !anyHurt || lowMp;
        setText(recoverLabel, "Recover All");
        const allRecText = !anyHurt
          ? "Full"
          : lowMp
            ? "Low MP"
            : `+${vitals.recoverAllHeal} each · ${vitals.recoverAllCost} MP`;
        setText(recoverDetail, allRecText);
        targetNeedsVital = members.some(memberNeedsVital);
        const noSnacks = snacks <= 0;
        snackBtn.disabled = noSnacks || !targetNeedsVital;
        setText(snackLabel, "Share Snack");
        const allSnackText = noSnacks
          ? "None"
          : !targetNeedsVital
            ? "Full"
            : `Shared · +${shareHalf(vitals.snackLife)}/` +
              `+${shareHalf(vitals.snackEnergy)}/+${shareHalf(vitals.snackMagic)}`;
        setText(snackDetail, allSnackText);
      } else {
        const picked =
          members.find((member) => member.id === selectedTarget) ??
          members[0] ?? {
            id: "fae", name: "Fae", level: 1,
            life: vitals.life, lifeMax: vitals.lifeMax,
            energy: vitals.energy, energyMax: vitals.energyMax,
            magic: vitals.magic, magicMax: vitals.magicMax,
          };
        targetLabel = picked.name;
        setVitalsPills(picked, isLowOverworldLife(picked.life, picked.lifeMax));
        const lifeFull = picked.life >= picked.lifeMax;
        const lowMp = vitals.magic < vitals.recoverCost;
        recoverBtn.disabled = lifeFull || lowMp;
        setText(recoverLabel, "Recover");
        const singleRec = lifeFull
          ? "Full"
          : lowMp
            ? "Low MP"
            : `+${vitals.recoverHeal} · ${vitals.recoverCost} MP`;
        setText(recoverDetail, singleRec);
        targetNeedsVital = memberNeedsVital(picked);
        const noSnacks = snacks <= 0;
        snackBtn.disabled = noSnacks || !targetNeedsVital;
        setText(snackLabel, "Snack");
        const snackText = noSnacks
          ? "None"
          : !targetNeedsVital
            ? "Full"
            : `+${vitals.snackLife} HP · +${vitals.snackEnergy} EN · +${vitals.snackMagic} MP`;
        setText(snackDetail, snackText);
      }
    }

    const treatAll = vitals !== undefined && vitals.members.length > 1 && selectedTarget === "all";
    const nextTreatsSignature =
      `${vitals === undefined ? "0" : targetNeedsVital ? "open" : "full"}|` +
      `${selectedTarget}|${targetLabel}|` +
      treats
        .map((item) => `${item.id}:${item.count}:${item.energy}:${item.stamina}:${item.magic}`)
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
            const lifeGain = treatAll ? shareHalf(item.energy) : item.energy;
            const enGain = treatAll ? shareHalf(item.stamina) : item.stamina;
            const mpGain = treatAll ? shareHalf(item.magic) : item.magic;
            const leafWord = lifeGain === 1 ? "leaf" : "leaves";
            if (vitals !== undefined) {
              pill.disabled = item.count <= 0 || !targetNeedsVital;
              setAttribute(
                pill,
                "aria-label",
                treatAll
                  ? `Share ${item.name} with everyone ` +
                      `(+${lifeGain} ${leafWord}, +${enGain} EN, +${mpGain} MP each)`
                  : `Give ${item.name} to ${targetLabel} ` +
                      `(+${lifeGain} ${leafWord}, +${enGain} EN, +${mpGain} MP)`,
              );
            }
            const detailText = treatAll ? "Shared" : `+${lifeGain}/+${enGain}/+${mpGain}`;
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
    const active =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLButtonElement>(".journal-camp-target")
        : null;
    const currentIdx =
      active === null
        ? pills.findIndex((pill) => pill.getAttribute("aria-checked") === "true")
        : pills.indexOf(active);
    const baseIdx = currentIdx >= 0 ? currentIdx : 0;
    let nextIdx = -1;
    if (event.key === "ArrowRight") nextIdx = (baseIdx + 1) % pills.length;
    else if (event.key === "ArrowLeft") nextIdx = (baseIdx - 1 + pills.length) % pills.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = pills.length - 1;
    if (nextIdx < 0) return;
    const nextTarget = pills[nextIdx]?.getAttribute("data-camp-target");
    if (nextTarget === null || nextTarget === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    if (selectedTarget !== nextTarget) {
      selectedTarget = nextTarget;
      renderSection(lastVitals, lastSnacks, lastTreats);
    }
    const nextBtn = targetRow.querySelector<HTMLButtonElement>(
      `.journal-camp-target[data-camp-target="${nextTarget}"]`,
    );
    nextBtn?.focus();
  });

  recoverBtn.addEventListener("click", () => {
    if (recoverBtn.disabled) return;
    const message = onCastRecover(selectedTarget);
    if (message !== null) setCampStatus(message);
  });
  snackBtn.addEventListener("click", () => {
    if (snackBtn.disabled) return;
    const message = onUseSnack(selectedTarget);
    if (message !== null) setCampStatus(message);
  });

  return {
    campBar,
    treatsStrip,
    clearStatus: () => {
      selectedTarget = "fae";
      setCampStatus("");
    },
    onCastRecover: (cb) => { onCastRecover = cb; },
    onUseSnack: (cb) => { onUseSnack = cb; },
    onUseTreat: (cb) => { onUseTreat = cb; },
    render: renderSection,
  };
}
