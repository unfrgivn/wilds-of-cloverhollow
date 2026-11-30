import type { AllyTargetItem, FeelingId } from "../core";
import type { AtlasImage } from "./atlas";
import type { SkillTrayRenderView } from "./battle-skills";
import { feelingMarkup, icon } from "./icons";
import type { PortraitExpression } from "./portraits";

export type PartyCastId = "fae" | "maddie" | "sue" | "jordan";

export function isPartyCastId(id: string): id is PartyCastId {
  return id === "fae" || id === "maddie" || id === "sue" || id === "jordan";
}

export type BattleCommand = {
  id: string;
  label: string;
  detail: string | null;
  disabled: boolean;
  // The feeling this command answers this turn, shown as a badge.
  feeling: FeelingId | null;
  combo?: boolean;
  comboCost?: number;
  comboEmblem?: string;
  targetScope?: "single" | "splash" | "ricochet" | "all";
  comboArt?: AtlasImage | null;
};

export type BattleTreatItem = {
  id: string;
  label: string;
  count: number;
  favourite: boolean;
  description: string;
  revives?: boolean;
};

export type BattleAllyTargetItem = AllyTargetItem;

export type CommandMenuView = {
  visible: boolean;
  commands: BattleCommand[];
  selected: number;
  activeActor?: { id: string; name: string };
  treatTray?: {
    items: BattleTreatItem[];
    selected: number;
  } | null;
  skillTray?: SkillTrayRenderView;
  allyTargetTray?: BattleAllyTargetItem[] | null;
};

/** Draws a feeling's icon into its slot, or empties and hides the slot. */
export function drawFeeling(slot: HTMLElement, feeling: FeelingId | null): void {
  slot.hidden = feeling === null;
  slot.replaceChildren(...(feeling === null ? [] : [icon(feelingMarkup[feeling], "battle-icon")]));
}

/** Concise purposeful preview line shown under the battle prompt for the highlighted command. */
export function battleCommandPreview(
  command: BattleCommand,
  critterName: string,
  feelingLabel: string | null,
  multiFoe = false,
): string {
  if (command.disabled && command.detail !== null) {
    if (command.id === "snack") return "No snacks or treats left right now.";
    if (/\bMP\b/i.test(command.detail)) {
      return `Not enough Magic (${command.detail}) — use Breathe or a Snack!`;
    }
    return `Catching a breath (${command.detail}).`;
  }
  let base: string;
  if (command.id === "soothe") {
    base = `Hum a gentle tune to calm ${critterName}.`;
  } else if (command.id === "play") {
    base = "Maddie bounces in with a playful pounce!";
  } else if (command.id === "cast") {
    base = multiFoe
      ? "Sue casts a sparkling lure. Splashes adjacent foes!"
      : "Sue casts a sparkling lure to soothe the critter.";
  } else if (command.id === "juggle") {
    base = multiFoe
      ? "Jordan juggles glowing stars. Ricochets across targets!"
      : "Jordan juggles glowing stars to dazzle the critter.";
  } else if (command.id === "recover") {
    if (command.label === "Breathe") {
      base = "Take a slow breath to restore 1 MP and ready your move.";
    } else {
      const mpMatch = /^\+(\d+)\s*·\s*(\d+)\s*MP$/.exec(command.detail ?? "");
      if (mpMatch?.[1] !== undefined && mpMatch[2] !== undefined) {
        const leaves = mpMatch[1];
        const leafWord = leaves === "1" ? "leaf" : "leaves";
        base =
          `Cast Recover (${mpMatch[2]} MP) to restore ${leaves} ${leafWord} ` +
          "and ready your move.";
      } else {
        const amount = command.detail?.replace(/^\+/, "") ?? "energy";
        base = `Take a calm breath to restore ${amount} and ready your move.`;
      }
    }
  } else if (command.id === "snack") {
    base = "Share a snack or favourite treat.";
  } else if (command.id === "skills") {
    base = "Choose a learned attack or spell.";
  } else if (command.id === "talk") {
    base = "Listen closely and speak from the heart.";
  } else if (command.id === "run") {
    base = "Step back calmly to explore more.";
  } else if (command.id === "combo:yarn-ball-lullaby") {
    base = "Fae & Maddie weave a cozy yarn lullaby! +1 leaf & softer bursts!";
  } else if (command.id === "combo:bubblegum-lasso-spin") {
    base = "Fae & Sue spin a bubblegum lasso across every critter!";
  } else if (command.id === "combo:rainbow-splash-juggle") {
    base = "Sue & Jordan unleash a rainbow star volley across all foes!";
  } else if (command.id === "combo:cloverhollow-harmony") {
    base = "All four friends shine in harmony across the whole field! +1 leaf!";
  } else {
    base = `${command.label} helps calm ${critterName}.`;
  }
  if (command.feeling !== null && feelingLabel !== null) {
    return `${base} Matches ${feelingLabel}!`;
  }
  return base;
}

/** Maps an Ally Target Tray row to its health-reactive watercolor portrait expression. */
export function allyTargetPortraitExpression(
  item: Pick<BattleAllyTargetItem, "resting" | "disabled">,
): PortraitExpression {
  if (item.resting === true) return "worried";
  if (item.disabled === true) return "happy";
  return "neutral";
}

/** Accessible VoiceOver label for a Battle Ally Target Tray row without redundant status words. */
export function formatAllyTargetLabel(
  item: Pick<BattleAllyTargetItem, "id" | "label" | "detail" | "resting" | "disabled">,
): string {
  if (item.id === "back") return "Back to battle commands";
  const detail = item.detail.trim();
  const detailLower = detail.toLowerCase();
  const parts: string[] = [item.label.trim()];
  if (item.resting === true && !detailLower.includes("resting")) {
    parts.push("Resting");
  }
  if (detail.length > 0) {
    parts.push(detail);
  }
  if (
    item.disabled === true &&
    !detailLower.includes("full") &&
    !detailLower.includes("unavailable")
  ) {
    parts.push("unavailable");
  }
  return parts.filter((part) => part.length > 0).join(", ");
}
