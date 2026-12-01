import type { AllyTargetItem, FeelingId, SkillKind, SkillRole, SkillScope } from "../core";
import type { AtlasImage } from "./atlas";
import { feelingMarkup, icon } from "./icons";
import type { PortraitExpression } from "./portraits";

export type BattleSkillItem = {
  id: string; label: string; kind: SkillKind | null; role: SkillRole | null;
  mpCost: number; restTurns: number; targetScope: SkillScope; disabled: boolean;
  disabledReason: string | null; detail: string; feeling: FeelingId | null; description: string;
};

export type SkillTrayRenderView = {
  items: readonly BattleSkillItem[]; selected: number; actorId?: string; actorName?: string;
  actorMp?: number; actorMpMax?: number;
} | null;

/** Crisp zero-`<text>` 20x20 inline SVG spellbook + starburst icon for the `Skills` command. */
export const skillsCommandIconMarkup =
  '<path d="M2.6 15.6 V7.6 C4.8 6.6 7.8 6.8 10 8.2 C12.2 6.8 15.2 6.6 17.4 7.6 ' +
  'V15.6 C15.2 14.6 12.2 14.8 10 16.2 C7.8 14.8 4.8 14.6 2.6 15.6 Z" ' +
  'fill="#9ecaf2" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
  '<path d="M10 8.2 V16.2" fill="none" stroke="#47321f" stroke-width="1.3" ' +
  'stroke-linecap="round"/>' +
  '<path d="M10 1.8 L11.1 4.6 L14 5.7 L11.1 6.8 L10 9.6 L8.9 6.8 L6 5.7 L8.9 4.6 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="1.15" stroke-linejoin="round"/>' +
  '<circle cx="15.6" cy="4.2" r="1.1" fill="#f6cf4f" stroke="#47321f" stroke-width="0.9"/>';

export const commandIconMarkup: Readonly<Record<string, string>> = {
  soothe:
    '<path d="M8.5 14.2 V5.2 L16.2 3.4 V12.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<ellipse cx="6.2" cy="14.4" rx="2.7" ry="2" fill="#8ad8cc" stroke="#47321f" ' +
    'stroke-width="1.3"/>' +
    '<ellipse cx="14" cy="12.6" rx="2.7" ry="2" fill="#8ad8cc" stroke="#47321f" ' +
    'stroke-width="1.3"/>',
  play:
    '<ellipse cx="10" cy="13.2" rx="4.4" ry="3.4" fill="#f4b37c" stroke="#47321f" ' +
    'stroke-width="1.4"/>' +
    '<circle cx="5.2" cy="8.4" r="1.9" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="10" cy="6.2" r="2" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="14.8" cy="8.4" r="1.9" fill="#f4b37c" stroke="#47321f" stroke-width="1.3"/>',
  cast:
    '<path d="M3.2 16.6 L11.4 8.4" fill="none" stroke="#47321f" stroke-width="1.8" ' +
    'stroke-linecap="round"/>' +
    '<path d="M13.6 2.6 L14.9 6 L18.4 7.2 L14.9 8.4 L13.6 11.8 L12.3 8.4 ' +
    'L8.8 7.2 L12.3 6 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1.2" ' +
    'stroke-linejoin="round"/>',
  juggle:
    '<path d="M3.6 14.2 C5.2 6.8 14.8 6.8 16.4 14.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-dasharray="2 2.2" stroke-linecap="round"/>' +
    '<circle cx="4.6" cy="14.2" r="2.6" fill="#f3a5be" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="10" cy="5.6" r="2.6" fill="#f6cf4f" stroke="#47321f" stroke-width="1.3"/>' +
    '<circle cx="15.4" cy="14.2" r="2.6" fill="#9bd5cb" stroke="#47321f" stroke-width="1.3"/>',
  recover:
    '<path d="M4.2 15.2 C4.6 7.8 10.2 3.8 16.4 3.8 C15.8 10.2 11.8 15.4 4.2 15.2 Z" ' +
    'fill="#9bd58c" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M4.8 14.8 C8 11.8 11.4 8.8 14.4 6.2" fill="none" stroke="#47321f" ' +
    'stroke-width="1.3" stroke-linecap="round"/>' +
    '<path d="M14.8 11.2 L15.6 13 L17.4 13.8 L15.6 14.6 L14.8 16.4 L14 14.6 ' +
    'L12.2 13.8 L14 13 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1" ' +
    'stroke-linejoin="round"/>',
  snack:
    '<path d="M10 6.2 C6.4 5.4 3.8 8.2 4.4 12.2 C5 15.8 7.8 17.6 10 16.4 ' +
    'C12.2 17.6 15 15.8 15.6 12.2 C16.2 8.2 13.6 5.4 10 6.2 Z" ' +
    'fill="#ef8fa6" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M10 6.2 C10.2 4.2 11.4 3 13 2.8" fill="none" stroke="#47321f" ' +
    'stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M10.4 5.4 C12.2 3.2 14.6 3.4 15.4 5 C13.6 6.2 11.8 6.2 10.4 5.4 Z" ' +
    'fill="#97c982" stroke="#47321f" stroke-width="1.1" stroke-linejoin="round"/>',
  talk:
    '<path d="M3.2 9.4 C3.2 5.8 6.2 3.6 10 3.6 C13.8 3.6 16.8 5.8 16.8 9.4 ' +
    'C16.8 12.8 13.8 15 10 15 L6.8 17 L7.2 14.4 C4.8 13.6 3.2 11.8 3.2 9.4 Z" ' +
    'fill="#fff3c4" stroke="#47321f" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M10 12.2 C7.8 10.6 7.2 9.4 7.6 8.3 C8.1 7.2 9.2 7.2 10 8.3 ' +
    'C10.8 7.2 11.9 7.2 12.4 8.3 C12.8 9.4 12.2 10.6 10 12.2 Z" fill="#ef8fa6"/>',
  run:
    '<path d="M3.2 8 H12.4 C15.2 8 16.4 5.4 14.4 4.2 C12.8 3.2 11.4 4.4 11.8 5.8" ' +
    'fill="none" stroke="#47321f" stroke-width="1.7" stroke-linecap="round"/>' +
    '<path d="M4.8 12.6 H14.8 C17 12.6 17.6 15.2 15.8 16.2 C14.4 17 13 15.8 13.6 14.6" ' +
    'fill="none" stroke="#47321f" stroke-width="1.7" stroke-linecap="round"/>',
  skills: skillsCommandIconMarkup,
};

const fallbackCommandMarkup =
  '<path d="M10 2.4 L12.2 7.8 L17.6 10 L12.2 12.2 L10 17.6 L7.8 12.2 L2.4 10 L7.8 7.8 Z" ' +
  'fill="#f6cf4f" stroke="#47321f" stroke-width="1.3" stroke-linejoin="round"/>';

export function commandIcon(commandId: string): SVGSVGElement {
  return icon(commandIconMarkup[commandId] ?? fallbackCommandMarkup, "battle-command-icon");
}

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

/** Formats a rich hover tooltip with `(1)`–`(6)` shortcut and tactical detail/effect notes. */
export function formatBattleOptionTooltip(
  label: string,
  index: number,
  detail?: string | null,
  extra?: string | null,
): string {
  const head = index >= 0 && index < 6 ? `${label} (${index + 1})` : label;
  const notes = [detail?.trim() ?? "", extra?.trim() ?? ""].filter((part) => part.length > 0);
  return notes.length > 0 ? `${head} — ${notes.join(" · ")}` : head;
}
