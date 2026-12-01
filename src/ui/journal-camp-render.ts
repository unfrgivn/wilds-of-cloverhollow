import { element, setAttribute, setText } from "./dom";
import { heartMarkup, icon } from "./icons";
import {
  campTargetPortraitExpression, formatCampTargetLabel, formatCampTreatPresentation,
  isPartyCastId, type JournalMemberVitalsView, type PartyCastId, type VitalsTriplet,
} from "./journal-camp-format";
import { createPortraitMedallion, createPortraitMedallionStack } from "./portrait-medallion";
import type { PortraitExpression } from "./portraits";
import type { CarriedTreat } from "../core/journal";
import type { VitalTarget } from "../core/types";

export type CampVitalPill = { node: HTMLSpanElement; text: HTMLSpanElement };
export type CampVitalPills = {
  life: CampVitalPill; energy: CampVitalPill; magic: CampVitalPill;
};
export type CampActionButton = {
  button: HTMLButtonElement; label: HTMLSpanElement; detail: HTMLSpanElement;
};

const CANONICAL_CAMP_CAST: readonly PartyCastId[] = ["fae", "maddie", "sue", "jordan"];

export function makeVitalPill(className: string, svgMarkup: string): CampVitalPill {
  const node = element("span", `journal-camp-pill ${className}`);
  setAttribute(node, "role", "meter");
  setAttribute(node, "aria-valuemin", "0");
  const text = element("span", "journal-camp-text");
  node.append(icon(svgMarkup, "journal-camp-icon"), text);
  return { node, text };
}

export function makeCampButton(kind: "recover" | "snack", initialLabel: string): CampActionButton {
  const button = element("button", "journal-camp-btn");
  button.type = "button"; setAttribute(button, "data-camp", kind);
  const label = element("span", "journal-camp-btn-label"); label.textContent = initialLabel;
  const detail = element("span", "journal-camp-btn-detail");
  button.append(label, detail); return { button, label, detail };
}

function syncMeter(node: HTMLSpanElement, label: string, current: number, max: number): void {
  setAttribute(node, "aria-valuemax", String(max));
  setAttribute(node, "aria-valuenow", String(current));
  setAttribute(node, "aria-valuetext", `${current} of ${max} ${label}`);
  setAttribute(node, "aria-label", `${label} ${current} of ${max}`);
  setAttribute(node, "title", `${label}: ${current}/${max}`);
}

export function syncVitalPills(pills: CampVitalPills, v: VitalsTriplet, lowLife: boolean): void {
  setText(pills.life.text, `Life ${v.life}/${v.lifeMax}`);
  setAttribute(pills.life.node, "data-life", `${v.life}/${v.lifeMax}`);
  setAttribute(pills.life.node, "data-low-life", lowLife ? "on" : "off");
  syncMeter(pills.life.node, "Life", v.life, v.lifeMax);
  setText(pills.energy.text, `Energy ${v.energy}/${v.energyMax}`);
  setAttribute(pills.energy.node, "data-energy", `${v.energy}/${v.energyMax}`);
  syncMeter(pills.energy.node, "Energy", v.energy, v.energyMax);
  setText(pills.magic.text, `Magic ${v.magic}/${v.magicMax}`);
  setAttribute(pills.magic.node, "data-magic", `${v.magic}/${v.magicMax}`);
  syncMeter(pills.magic.node, "Magic", v.magic, v.magicMax);
}

export function syncCampTargetPills(options: {
  targetRow: HTMLDivElement;
  showTargets: boolean;
  members: readonly JournalMemberVitalsView[];
  selectedTarget: VitalTarget;
  onSelectTarget: (target: VitalTarget) => void;
}): void {
  const { targetRow, showTargets, members, selectedTarget, onSelectTarget } = options;
  const hadFocusInTargets =
    typeof document !== "undefined" &&
    document.activeElement instanceof Node &&
    targetRow.contains(document.activeElement);
  targetRow.hidden = !showTargets;
  if (!showTargets) { targetRow.replaceChildren(); return; }
  const joinedIds = new Set(members.map((member) => member.id));
  const allCastIds = CANONICAL_CAMP_CAST.filter((id) => joinedIds.has(id));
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
    btn.title = opts.ariaLabel;
    setAttribute(btn, "data-hurt", opts.hurt ? "on" : "off");
    btn.classList.toggle("is-selected", selected);
    if (opts.id === "all" && allCastIds.length > 0) {
      btn.append(
        createPortraitMedallionStack(allCastIds, "happy", {
          size: 16, className: "journal-camp-all-stack",
        }),
      );
    } else if (opts.portrait !== undefined) {
      btn.append(createPortraitMedallion(opts.portrait.castId, opts.portrait.expr, {
        size: 18, className: "journal-camp-target-portrait",
      }));
    }
    const nameNode = element("span", "journal-camp-target-name");
    nameNode.textContent = opts.label; btn.append(nameNode);
    if (opts.hurt) {
      const hurtDot = element("span", "journal-camp-target-hurt");
      hurtDot.setAttribute("aria-hidden", "true"); btn.append(hurtDot);
    }
    btn.addEventListener("click", () => onSelectTarget(opts.id));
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

export function syncSpecialtyTreatPills(options: {
  treatsStrip: HTMLDivElement;
  treats: readonly CarriedTreat[];
  vitalsPresent: boolean;
  treatAll: boolean;
  targetLabel: string;
  targetHasResting: boolean;
  targetNeedsVital: boolean;
  onPickTreat: (treatId: string) => void;
}): void {
  const {
    treatsStrip, treats, vitalsPresent, treatAll,
    targetLabel, targetHasResting, targetNeedsVital, onPickTreat,
  } = options;
  treatsStrip.hidden = treats.length === 0;
  if (treats.length === 0) { treatsStrip.replaceChildren(); return; }
  const stripLabel = element("span", "journal-treats-label");
  stripLabel.textContent = "TREATS";
  treatsStrip.replaceChildren(
    stripLabel,
    ...treats.map((item) => {
      const pill = element("button", "journal-treat-pill");
      pill.type = "button"; setAttribute(pill, "data-treat", item.id);
      pill.classList.toggle("is-revive", item.revives === true);
      const { ariaLabel, detailText } = formatCampTreatPresentation(item, {
        treatAll, targetLabel,
      });
      pill.title = ariaLabel;
      if (vitalsPresent) {
        const canUse = item.revives === true
          ? (targetHasResting || targetNeedsVital)
          : targetNeedsVital;
        pill.disabled = item.count <= 0 || !canUse;
        setAttribute(pill, "aria-label", ariaLabel);
      }
      const detailNode = element("span", "journal-treat-detail");
      detailNode.textContent = detailText;
      pill.append(
        icon(heartMarkup, "journal-treat-heart"), `${item.name} ×${item.count}`, detailNode,
      );
      pill.addEventListener("click", () => { if (!pill.disabled) onPickTreat(item.id); });
      return pill;
    }),
  );
}
