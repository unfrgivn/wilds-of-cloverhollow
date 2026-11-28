import { element, setAttribute, setText } from "./dom";
import { heartMarkup, icon } from "./icons";
import { isLowOverworldLife } from "./overworld-vitals";
import type { CarriedTreat } from "../core/journal";

export type JournalVitalsView = {
  life: number;
  lifeMax: number;
  magic: number;
  magicMax: number;
  recoverHeal: number;
  recoverCost: number;
  snackLife: number;
  snackMagic: number;
};

export type JournalCampHandlers = {
  onCastRecover: (callback: () => string | null) => void;
  onUseSnack: (callback: () => string | null) => void;
  onUseTreat: (callback: (treatId: string) => string | null) => void;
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

const campMagicMarkup =
  '<path d="M10 1.8 L12.4 7.6 L18.2 10 L12.4 12.4 L10 18.2 L7.6 12.4 L1.8 10 L7.6 7.6 Z" ' +
  'fill="#7fa4f5" stroke="#47321f" stroke-width="1.6" stroke-linejoin="round"/>';

/** Builds the interactive Journal Vitals & Camp bar and carried Specialty Treats strip. */
export function createJournalCampSection(): JournalCampSection {
  const campBar = element("section", "journal-camp");
  campBar.setAttribute("aria-label", "Vitals and camp recovery");
  campBar.hidden = true;
  const campRow = element("div", "journal-camp-row");
  const campSummary = element("div", "journal-camp-summary");

  const campLife = element("span", "journal-camp-pill journal-camp-life");
  const campLifeText = element("span", "journal-camp-text");
  campLife.append(icon(campLeafMarkup, "journal-camp-icon"), campLifeText);

  const campMagic = element("span", "journal-camp-pill journal-camp-magic");
  const campMagicText = element("span", "journal-camp-text");
  campMagic.append(icon(campMagicMarkup, "journal-camp-icon"), campMagicText);
  campSummary.append(campLife, campMagic);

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
  campStatus.hidden = true;
  campBar.append(campRow, campStatus);

  const treatsStrip = element("div", "journal-treats-strip");
  treatsStrip.setAttribute("aria-label", "Specialty treats");
  treatsStrip.hidden = true;

  let onCastRecover: () => string | null = () => null;
  let onUseSnack: () => string | null = () => null;
  let onUseTreat: (treatId: string) => string | null = () => null;
  let treatsSignature = "";

  const setCampStatus = (message: string): void => {
    setText(campStatus, message);
    campStatus.hidden = message === "";
  };

  recoverBtn.addEventListener("click", () => {
    if (recoverBtn.disabled) return;
    const message = onCastRecover();
    if (message !== null) setCampStatus(message);
  });
  snackBtn.addEventListener("click", () => {
    if (snackBtn.disabled) return;
    const message = onUseSnack();
    if (message !== null) setCampStatus(message);
  });

  return {
    campBar,
    treatsStrip,
    clearStatus: () => setCampStatus(""),
    onCastRecover: (cb) => { onCastRecover = cb; },
    onUseSnack: (cb) => { onUseSnack = cb; },
    onUseTreat: (cb) => { onUseTreat = cb; },
    render: (vitals, snacks, treats) => {
      campBar.hidden = vitals === undefined;
      const allVitalsFull =
        vitals !== undefined && vitals.life >= vitals.lifeMax && vitals.magic >= vitals.magicMax;
      if (vitals !== undefined) {
        setText(campLifeText, `Life ${vitals.life}/${vitals.lifeMax}`);
        setAttribute(campLife, "data-life", `${vitals.life}/${vitals.lifeMax}`);
        setAttribute(
          campLife,
          "data-low-life",
          isLowOverworldLife(vitals.life, vitals.lifeMax) ? "on" : "off",
        );
        setText(campMagicText, `Magic ${vitals.magic}/${vitals.magicMax}`);
        setAttribute(campMagic, "data-magic", `${vitals.magic}/${vitals.magicMax}`);
        const lifeFull = vitals.life >= vitals.lifeMax;
        const lowMp = vitals.magic < vitals.recoverCost;
        recoverBtn.disabled = lifeFull || lowMp;
        setText(
          recoverDetail,
          lifeFull
            ? "Full"
            : lowMp
              ? "Low MP"
              : `+${vitals.recoverHeal} · ${vitals.recoverCost} MP`,
        );
        const noSnacks = snacks <= 0;
        snackBtn.disabled = noSnacks || allVitalsFull;
        setText(
          snackDetail,
          noSnacks
            ? "None"
            : allVitalsFull
              ? "Full"
              : `+${vitals.snackLife} life · +${vitals.snackMagic} MP`,
        );
      }

      const nextTreatsSignature =
        `${vitals === undefined ? "0" : allVitalsFull ? "full" : "open"}|` +
        treats.map((item) => `${item.id}:${item.count}:${item.energy}:${item.magic}`).join("|");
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
              const leafWord = item.energy === 1 ? "leaf" : "leaves";
              if (vitals !== undefined) {
                pill.disabled = allVitalsFull;
                setAttribute(
                  pill,
                  "aria-label",
                  `Use ${item.name} (+${item.energy} ${leafWord}, +${item.magic} MP)`,
                );
              }
              pill.append(icon(heartMarkup, "journal-treat-heart"), `${item.name} ×${item.count}`);
              pill.addEventListener("click", () => {
                if (pill.disabled) return;
                const message = onUseTreat(item.id);
                if (message !== null) setCampStatus(message);
              });
              return pill;
            }),
          );
        }
      }
    },
  };
}
