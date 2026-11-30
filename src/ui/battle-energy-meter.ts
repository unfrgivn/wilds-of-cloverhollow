import {
  energyBoltIcon, isLowBattleLife, leafIcon, magicStarIcon, syncScaledIcons,
} from "./battle-meter-icons";
import { element, setAttribute, setText } from "./dom";

export type BattleEnergyMeter = {
  root: HTMLElement;
  render: (params: {
    actorName?: string; energy: number; energyMax: number;
    stamina?: number; staminaMax?: number; level: number; magic?: number; magicMax?: number;
  }) => void;
};

/** Builds the top-left battle actor Health + Energy (EN) + Magic (MP) sticker meter. */
export function createBattleEnergyMeter(): BattleEnergyMeter {
  const energy = element("section", "battle-meter battle-energy");
  const energyLabel = element("span", "battle-meter-label"); energyLabel.textContent = "ENERGY";
  const energyRow = element("div", "battle-energy-row");
  energyRow.setAttribute("role", "meter"); energyRow.setAttribute("aria-valuemin", "0");
  const leaves = element("div", "battle-leaves");
  const count = element("span", "battle-leaf-count"); count.hidden = true;
  energyRow.append(leaves, count);
  const staminaRow = element("div", "battle-stamina-row");
  staminaRow.setAttribute("role", "meter"); staminaRow.setAttribute("aria-valuemin", "0");
  staminaRow.hidden = true;
  const staminaLabel = element("span", "battle-stamina-label"); staminaLabel.textContent = "EN";
  const staminaBolts = element("div", "battle-stamina-bolts");
  const staminaCount = element("span", "battle-stamina-count"); staminaCount.hidden = true;
  staminaRow.append(staminaLabel, staminaBolts, staminaCount);
  const magicRow = element("div", "battle-magic-row");
  magicRow.setAttribute("role", "meter"); magicRow.setAttribute("aria-valuemin", "0");
  magicRow.hidden = true;
  const magicLabel = element("span", "battle-magic-label"); magicLabel.textContent = "MP";
  const magicStars = element("div", "battle-magic-stars");
  const magicCount = element("span", "battle-magic-count"); magicCount.hidden = true;
  magicRow.append(magicLabel, magicStars, magicCount);
  energy.append(energyLabel, energyRow, staminaRow, magicRow);

  return {
    root: energy,
    render: (params) => {
      const life = syncScaledIcons(leaves, count, params.energy, params.energyMax, leafIcon);
      const low = isLowBattleLife(life.current, life.max);
      setAttribute(energy, "data-low-life", low ? "on" : "off");
      setAttribute(energyRow, "aria-valuemax", String(life.max));
      setAttribute(energyRow, "aria-valuenow", String(life.current));
      setAttribute(energyRow, "aria-valuetext", `${life.current}/${life.max}`);
      const lowSuffix = low ? ", low life — use Recover or Snack" : "";
      setAttribute(energyRow, "aria-label", `Life ${life.current} of ${life.max}${lowSuffix}`);
      const actor = params.actorName?.trim() ?? "";
      const title = actor !== "" ? actor.toUpperCase() : "ENERGY";
      setText(energyLabel, `${title}  Lv ${params.level}`);

      const staminaMax =
        params.staminaMax === undefined ? 0 : Math.max(0, Math.floor(params.staminaMax));
      const showStamina = params.staminaMax !== undefined && staminaMax > 0;
      staminaRow.hidden = !showStamina;
      let stamina: { current: number; max: number } | null = null;
      if (showStamina) {
        stamina = syncScaledIcons(
          staminaBolts, staminaCount, params.stamina ?? staminaMax, staminaMax, energyBoltIcon);
        setAttribute(staminaRow, "aria-valuemax", String(stamina.max));
        setAttribute(staminaRow, "aria-valuenow", String(stamina.current));
        setAttribute(staminaRow, "aria-valuetext", `${stamina.current}/${stamina.max}`);
        setAttribute(staminaRow, "aria-label", `Energy ${stamina.current} of ${stamina.max}`);
        setAttribute(staminaRow, "data-energy", `${stamina.current}/${stamina.max}`);
      }

      const magicMax =
        params.magicMax === undefined ? 0 : Math.max(0, Math.floor(params.magicMax));
      const showMagic = params.magicMax !== undefined && magicMax > 0;
      magicRow.hidden = !showMagic;
      let magic: { current: number; max: number } | null = null;
      if (showMagic) {
        magic = syncScaledIcons(
          magicStars, magicCount, params.magic ?? magicMax, magicMax, magicStarIcon);
        setAttribute(magicRow, "aria-valuemax", String(magic.max));
        setAttribute(magicRow, "aria-valuenow", String(magic.current));
        setAttribute(magicRow, "aria-valuetext", `${magic.current}/${magic.max}`);
        setAttribute(magicRow, "aria-label", `Magic ${magic.current} of ${magic.max}`);
        setAttribute(magicRow, "data-magic", `${magic.current}/${magic.max}`);
      }

      let summaryLabel = `Energy ${params.energy} of ${life.max}`;
      if (actor !== "") {
        const parts = [`Health ${life.current} of ${life.max}`];
        if (stamina !== null) parts.push(`Energy ${stamina.current} of ${stamina.max}`);
        if (magic !== null) parts.push(`Magic ${magic.current} of ${magic.max}`);
        summaryLabel = `${actor} Lv ${params.level}: ${parts.join(", ")}`;
      }
      setAttribute(energy, "aria-label", summaryLabel);
      setAttribute(energy, "title", summaryLabel);
    },
  };
}
