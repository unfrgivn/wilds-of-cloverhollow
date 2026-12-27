import { inArenaGame } from "./arena-words";
import { element, setAttribute } from "./dom";
import type {
  PartySkillBookSummary, SkillBookActor, SkillBookActorId, SkillBookEntry, SkillScope,
} from "../core/skills";

const SCOPE_LABELS: Readonly<Record<SkillScope, string>> = {
  all: "All Foes", party: "Party", splash: "Splash", ricochet: "Ricochet", single: "Single",
};

const CHECK_LABELS: Readonly<Record<NonNullable<SkillBookEntry["checkKind"]>, string>> =
  { ring: "Ring", charge: "Charge", chain: "Chain", "spin-snag": "Spin & Snag" };

export function skillBookSignature(
  actorId: SkillBookActorId,
  summary: PartySkillBookSummary,
): string {
  const actors = summary.actors
    .map((a) => `${a.id}:${a.joined ? 1 : 0}:${a.level}:${a.xpProgress?.xp ?? -1}:` +
      `${a.learnedCount}`)
    .join(",");
  return `${actorId}|${summary.learnedTotal}/${summary.totalSkills}|${actors}`;
}

/** Identifies a fighter's 5th Tier-3 Signature skill for full-width showcase styling. */
export function isTier3SignatureSkill(index: number, total: number): boolean {
  return total >= 5 && index === total - 1;
}

/** Formats an accessible, hover-ready summary for a Party Skill Book card. */
export function formatSkillCardSummary(skill: SkillBookEntry, actorJoined: boolean): string {
  const kind = skill.kind === "spell" ? "Spell" : "Attack";
  const arena = inArenaGame() ? skill.arenaCost : undefined;
  const cost = arena ?? (skill.mpCost > 0 ? `${skill.mpCost} MP` : "Free");
  const scope = arena === undefined ? `, ${SCOPE_LABELS[skill.scope]}` : "";
  const unlock = skill.learned
    ? `Learned at Lv ${skill.unlockLevel}`
    : actorJoined
      ? `Unlocks at Lv ${skill.unlockLevel}`
      : "Join party to unlock";
  return `${skill.label} (${kind}, ${cost}${scope}) — ${unlock}: ${skill.summary}`;
}

function addTurnPills(skill: SkillBookEntry, pills: HTMLElement): void {
  element("span", `journal-skill-pill ${skill.mpCost > 0 ? "is-mp" : "is-free"}`, pills)
    .textContent = skill.mpCost > 0 ? `${skill.mpCost} MP` : "Free";
  element("span", "journal-skill-pill is-scope", pills).textContent = SCOPE_LABELS[skill.scope];
  if (skill.checkKind !== undefined) element("span", "journal-skill-pill is-check", pills)
    .textContent = skill.checkKind === null ? "Instant" : CHECK_LABELS[skill.checkKind];
}

export function buildSkillCard(
  skill: SkillBookEntry,
  actorJoined: boolean,
  signature: boolean,
): HTMLElement {
  const stateCls = skill.learned ? "is-learned" : "is-locked";
  const cls = `journal-skill-card ${stateCls}${signature ? " is-signature" : ""}`;
  const card = element("article", cls);
  const summary = formatSkillCardSummary(skill, actorJoined);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
  setAttribute(card, "aria-label", summary); setAttribute(card, "title", summary);
  setAttribute(card, "data-skill", skill.id); setAttribute(card, "data-kind", skill.kind);
  setAttribute(card, "data-learned", String(skill.learned));
  if (signature) setAttribute(card, "data-tier", "3");

  const head = element("div", "journal-skill-card-head", card);
  element("span", "journal-skill-card-title", head).textContent = skill.learned
    ? `${skill.label} ★` : skill.label;
  const lvlCls = `journal-skill-level ${stateCls}`;
  element("span", lvlCls, head).textContent = skill.learned
    ? `Lv ${skill.unlockLevel}`
    : actorJoined ? `Unlocks at Lv ${skill.unlockLevel}` : "Join party to unlock";

  const pills = element("div", "journal-skill-pills", card);
  if (signature) element("span", "journal-skill-pill journal-skill-tier-pill", pills)
    .textContent = "★ Tier-3";
  const kindPill = element("span", "journal-skill-pill is-kind", pills);
  setAttribute(kindPill, "data-kind", skill.kind);
  kindPill.textContent = skill.kind === "spell" ? "Spell" : "Attack";
  const arena = inArenaGame() ? skill.arenaCost : undefined; // No magic points in the arena.
  if (arena === undefined) addTurnPills(skill, pills);
  else element("span", "journal-skill-pill is-mp", pills).textContent = arena;
  element("p", "journal-skill-summary", card).textContent = skill.summary;
  return card;
}

export function actorFooterText(actor: SkillBookActor, summary: PartySkillBookSummary): string {
  if (summary.learnedTotal >= summary.totalSkills && summary.totalSkills > 0) {
    return `★ All ${summary.totalSkills} Party Skills Mastered!` +
      " Fae, Maddie, Sue & Jordan are ready for anything!";
  }
  if (!actor.joined) {
    const spot = actor.id === "sue" ? "Bubblegum Bay" : "Pinecone Pass";
    return `${actor.name} hasn't joined yet — meet them in ${spot}` +
      ` to unlock all ${actor.totalCount} skills!`;
  }
  const next = actor.skills.find((entry) => !entry.learned);
  if (next === undefined) {
    return `★ ${actor.name} (Lv ${actor.level}) has mastered all ${actor.totalCount} moves!`;
  }
  return `${actor.name} · Lv ${actor.level} · ${actor.learnedCount}/${actor.totalCount} learned` +
    ` — next unlock at Lv ${next.unlockLevel}: ${next.label}.`;
}
