import type { MemberSkillsInfo } from "../core/skills";
import { element, setAttribute, setText } from "./dom";

/** Renders learned skill chips and next-unlock teaser inside a journal member card. */
export function renderJournalMemberSkills(
  skillsNode: HTMLElement,
  info: MemberSkillsInfo | undefined,
): void {
  if (info === undefined || (info.learned.length === 0 && info.next === null)) {
    skillsNode.hidden = true;
    if (skillsNode.childElementCount > 0) skillsNode.replaceChildren();
    if (skillsNode.dataset.sig !== "") skillsNode.dataset.sig = "";
    return;
  }
  const next = info.next;
  const sig = `${info.learned.map((s) => `${s.id}:${s.mpCost}`).join(",")}|` +
    `${next === null ? "" : `${next.unlockLevel}:${next.label}`}`;
  skillsNode.hidden = false;
  if (skillsNode.dataset.sig === sig) return;
  skillsNode.dataset.sig = sig;
  const chips: HTMLElement[] = info.learned.map((skill) => {
    const chip = element("span", "journal-skill-chip");
    setAttribute(chip, "data-skill-kind", skill.kind);
    const costText = skill.mpCost > 0 ? ` · ${skill.mpCost} MP` : "";
    setText(chip, `${skill.label}${costText}`);
    setAttribute(chip, "title", skill.summary);
    setAttribute(chip, "aria-label", `${skill.label}${costText}: ${skill.summary}`);
    return chip;
  });
  if (next !== null) {
    const nextChip = element("span", "journal-skill-next");
    setText(nextChip, `Next Lv ${next.unlockLevel}: ${next.label}`);
    setAttribute(nextChip, "data-skill-kind", next.kind);
    chips.push(nextChip);
  }
  skillsNode.replaceChildren(...chips);
}
