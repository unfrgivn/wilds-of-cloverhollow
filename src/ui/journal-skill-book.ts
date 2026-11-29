import "./journal-skill-book.css";
import { element, setAttribute, setText } from "./dom";
import { applyModalScrollKey, modalDigitIndex } from "./journal-nav";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type {
  PartySkillBookSummary, SkillBookActor, SkillBookActorId, SkillBookEntry, SkillScope,
} from "../core/skills";

const SVG_NS = "http://www.w3.org/2000/svg";
const ACTOR_ORDER: readonly SkillBookActorId[] = ["fae", "maddie", "sue", "jordan"];
const ACTOR_LABELS: Readonly<Record<SkillBookActorId, string>> = {
  fae: "Fae",
  maddie: "Maddie",
  sue: "Sue",
  jordan: "Jordan",
};

export type JournalSkillBookOptions = {
  onBeforeOpen?: () => void; onVisibilityChange?: (open: boolean) => void;
  onClose?: () => void; onStep?: () => void;
};

export type JournalSkillBookModal = {
  overlay: HTMLDivElement; treasuresBtn: HTMLButtonElement;
  open: (summary: PartySkillBookSummary | undefined, returnTarget?: HTMLElement | null) => void;
  sync: (summary: PartySkillBookSummary | undefined) => void;
  close: () => void; clear: () => void; isOpen: () => boolean;
  stepTab: (delta: -1 | 1) => boolean; handleKeydown: (event: KeyboardEvent) => boolean;
};

/** Pure inner SVG markup for the hand-inked star-spellbook header emblem (no SVG text). */
export const HEADER_SKILL_BOOK_MARKUP =
  '<path d="M 4.4 25.4 V 11.4 C 7.6 9.6 12.2 10 16 12.4 C 19.8 10 24.4 9.6 27.6 11.4 ' +
  'V 25.4 C 24.4 23.6 19.8 24 16 26.4 C 12.2 24 7.6 23.6 4.4 25.4 Z" ' +
  'fill="#9ecaf2" stroke="#47321f" stroke-width="1.65" stroke-linejoin="round"/>' +
  '<path d="M 6.4 23.4 V 12.8 C 9 11.5 12.6 11.8 16 13.8 C 19.4 11.8 23 11.5 25.6 12.8 ' +
  'V 23.4 C 22.8 22.1 19.4 22.4 16 24.4 C 12.6 22.4 9.2 22.1 6.4 23.4 Z" ' +
  'fill="#fffaf0" stroke="#47321f" stroke-width="1.2" stroke-linejoin="round"/>' +
  '<path d="M 16 12.4 V 26.2" stroke="#47321f" stroke-width="1.35" stroke-linecap="round"/>' +
  '<path d="M 9 16.4 H 13.4 M 9 19.6 H 12.8 M 18.6 16.4 H 23 M 18.6 19.6 H 22.4" ' +
  'stroke="#7e6143" stroke-width="1.15" stroke-linecap="round"/>' +
  '<path d="M 16 2.8 L 17.5 6.4 L 21.2 7.8 L 17.5 9.2 L 16 12.8 L 14.5 9.2 L 10.8 7.8 ' +
  'L 14.5 6.4 Z" fill="#f6cf4f" stroke="#47321f" stroke-width="1.25" stroke-linejoin="round"/>' +
  '<circle cx="24.6" cy="6.2" r="1.5" fill="#f6cf4f" stroke="#47321f" stroke-width="1"/>' +
  '<circle cx="7.4" cy="6.6" r="1.2" fill="#f7b779" stroke="#47321f" stroke-width="0.9"/>';

function makeSvg(className: string, markup: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className); svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("aria-hidden", "true"); svg.innerHTML = markup;
  return svg;
}

function makeButton(className: string, ariaLabel: string, text = ""): HTMLButtonElement {
  const btn = element("button", className);
  btn.type = "button"; btn.setAttribute("aria-label", ariaLabel);
  if (text !== "") btn.textContent = text;
  return btn;
}

const isFocusable = (node: HTMLElement | null): node is HTMLElement =>
  node !== null && node.isConnected && node.closest("[hidden]") === null;

const SCOPE_LABELS: Readonly<Record<SkillScope, string>> = {
  all: "All Foes", party: "Party", splash: "Splash", ricochet: "Ricochet", single: "Single",
};

const CHECK_LABELS: Readonly<Record<NonNullable<SkillBookEntry["checkKind"]>, string>> = {
  ring: "Ring", charge: "Charge", chain: "Chain", "spin-snag": "Spin & Snag",
};

function skillBookSignature(actorId: SkillBookActorId, summary: PartySkillBookSummary): string {
  const actors = summary.actors
    .map((a) => `${a.id}:${a.joined ? 1 : 0}:${a.level}:${a.learnedCount}`)
    .join(",");
  return `${actorId}|${summary.learnedTotal}/${summary.totalSkills}|${actors}`;
}

/** Identifies a fighter's 5th Tier-3 Signature skill for full-width showcase styling. */
export function isTier3SignatureSkill(index: number, total: number): boolean {
  return total >= 5 && index === total - 1;
}

function buildSkillCard(
  skill: SkillBookEntry,
  actorJoined: boolean,
  signature: boolean,
): HTMLElement {
  const stateCls = skill.learned ? "is-learned" : "is-locked";
  const cls = `journal-skill-card ${stateCls}${signature ? " is-signature" : ""}`;
  const card = element("article", cls);
  card.tabIndex = 0; setAttribute(card, "role", "listitem");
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
  if (signature) {
    element("span", "journal-skill-pill journal-skill-tier-pill", pills).textContent = "★ Tier-3";
  }
  const kindPill = element("span", "journal-skill-pill is-kind", pills);
  setAttribute(kindPill, "data-kind", skill.kind);
  kindPill.textContent = skill.kind === "spell" ? "Spell" : "Attack";
  element("span", `journal-skill-pill ${skill.mpCost > 0 ? "is-mp" : "is-free"}`, pills)
    .textContent = skill.mpCost > 0 ? `${skill.mpCost} MP` : "Free";
  element("span", "journal-skill-pill is-scope", pills).textContent = SCOPE_LABELS[skill.scope];
  if (skill.checkKind !== undefined) {
    const checkText = skill.checkKind === null ? "Instant" : CHECK_LABELS[skill.checkKind];
    element("span", "journal-skill-pill is-check", pills).textContent = checkText;
  }
  element("p", "journal-skill-summary", card).textContent = skill.summary;
  return card;
}

function actorFooterText(actor: SkillBookActor, summary: PartySkillBookSummary): string {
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

/** Creates the hand-inked Party Skill Book modal inside Fae's Journal. */
export function createJournalSkillBook(options?: JournalSkillBookOptions): JournalSkillBookModal {
  const overlay = element("div", "journal-skill-book-overlay"); overlay.hidden = true;
  const card = element("article", "journal-skill-book-card", overlay); card.tabIndex = -1;
  setAttribute(card, "role", "dialog"); setAttribute(card, "aria-modal", "true");
  setAttribute(card, "aria-label", "Party Skill Book");
  setAttribute(card, "data-skill-actor", "fae");

  const head = element("div", "journal-skill-book-head", card);
  const titleWrap = element("div", "journal-skill-book-title-wrap", head);
  const title = element("h3", "journal-skill-book-title"); title.textContent = "PARTY SKILL BOOK";
  const countPill = element("span", "journal-skill-book-count");
  countPill.setAttribute("aria-live", "polite");
  countPill.setAttribute("aria-atomic", "true");
  titleWrap.append(
    makeSvg("journal-skill-book-emblem", HEADER_SKILL_BOOK_MARKUP), title, countPill,
  );
  const closeBtn = makeButton("journal-skill-book-close", "Close Party Skill Book", "×");
  head.append(closeBtn);

  const tabBar = element("div", "journal-skill-book-tabs", card);
  setAttribute(tabBar, "role", "group"); setAttribute(tabBar, "aria-label", "Party characters");
  type ActorTab = {
    id: SkillBookActorId; btn: HTMLButtonElement; portraitSlot: HTMLSpanElement;
    nameNode: HTMLSpanElement; metaNode: HTMLSpanElement; joinedExpr: boolean | null;
  };
  const tabs: ActorTab[] = ACTOR_ORDER.map((id) => {
    const btn = makeButton("journal-skill-book-tab", `Show ${ACTOR_LABELS[id]}'s skills`);
    setAttribute(btn, "data-actor", id); setAttribute(btn, "aria-pressed", String(id === "fae"));
    const portraitSlot = element("span", "journal-skill-tab-portrait", btn);
    const copy = element("span", "journal-skill-tab-copy", btn);
    const nameNode = element("span", "journal-skill-tab-name", copy);
    const metaNode = element("span", "journal-skill-tab-meta", copy);
    tabBar.append(btn);
    return { id, btn, portraitSlot, nameNode, metaNode, joinedExpr: null };
  });

  const grid = element("div", "journal-skill-book-grid", card);
  setAttribute(grid, "role", "list");
  const footer = element("p", "journal-skill-book-footer", card);
  footer.setAttribute("aria-live", "polite");
  footer.setAttribute("aria-atomic", "true");
  const treasuresBtn = makeButton("journal-skill-book-btn", "Open Party Skill Book", "✨ Skills");
  treasuresBtn.hidden = true;

  let openState = false; let activeActor: SkillBookActorId = "fae"; let lastSig = "";
  let latestSummary: PartySkillBookSummary | undefined;
  let cards: HTMLElement[] = []; let returnFocusEl: HTMLElement | null = null;

  const clear = (): void => {
    returnFocusEl = null;
    if (!openState && overlay.hidden) return;
    openState = false; overlay.hidden = true;
  };
  const close = (): void => {
    if (!openState && overlay.hidden) return;
    const target = returnFocusEl; clear();
    options?.onClose?.(); options?.onVisibilityChange?.(false);
    if (isFocusable(target)) target.focus({ preventScroll: true });
  };

  const renderContent = (summary: PartySkillBookSummary): void => {
    const actor = summary.actors.find((item) => item.id === activeActor) ?? summary.actors[0];
    if (actor === undefined) return;
    activeActor = actor.id; setAttribute(card, "data-skill-actor", actor.id);
    const mastered = summary.totalSkills > 0 && summary.learnedTotal >= summary.totalSkills;
    countPill.classList.toggle("is-complete", mastered);
    setText(countPill, mastered
      ? `★ ${summary.learnedTotal}/${summary.totalSkills} MASTERED!`
      : `${summary.learnedTotal}/${summary.totalSkills} Learned`);
    for (const tab of tabs) {
      const entry = summary.actors.find((item) => item.id === tab.id);
      if (entry === undefined) continue;
      setText(tab.nameNode, entry.name);
      const meta = entry.joined
        ? `Lv ${entry.level} · ${entry.learnedCount}/${entry.totalCount}` : "Not joined";
      setText(tab.metaNode, meta);
      setAttribute(tab.btn, "aria-pressed", String(entry.id === actor.id));
      setAttribute(tab.btn, "data-joined", String(entry.joined));
      setAttribute(tab.btn, "aria-label", `${entry.name}, ${meta}`);
      if (tab.joinedExpr !== entry.joined) {
        tab.joinedExpr = entry.joined;
        tab.portraitSlot.replaceChildren(createPortraitMedallion(
          entry.id, entry.joined ? "happy" : "neutral",
          { size: 26, className: "journal-skill-tab-medallion" },
        ));
      }
    }
    const skillCount = actor.skills.length;
    cards = actor.skills.map((skill, idx) =>
      buildSkillCard(skill, actor.joined, isTier3SignatureSkill(idx, skillCount)),
    );
    grid.replaceChildren(...cards); footer.classList.toggle("is-complete", mastered);
    setText(footer, actorFooterText(actor, summary));
  };

  const sync = (summary: PartySkillBookSummary | undefined): void => {
    latestSummary = summary;
    if (summary === undefined) { treasuresBtn.hidden = true; if (openState) clear(); return; }
    const mastered = summary.totalSkills > 0 && summary.learnedTotal >= summary.totalSkills;
    treasuresBtn.hidden = false; treasuresBtn.classList.toggle("is-complete", mastered);
    setText(treasuresBtn, summary.learnedTotal > 0
      ? `✨ Skills · ${summary.learnedTotal}/${summary.totalSkills}` : "✨ Skills");
    setAttribute(treasuresBtn, "aria-label",
      `Open Party Skill Book, ${summary.learnedTotal} of ${summary.totalSkills} skills learned`);
    if (!openState) { if (!overlay.hidden) clear(); return; }
    overlay.hidden = false;
    const nextSig = skillBookSignature(activeActor, summary);
    if (nextSig === lastSig) return;
    lastSig = nextSig; renderContent(summary);
  };

  const selectActor = (next: SkillBookActorId, notify = true): void => {
    const changed = next !== activeActor; activeActor = next; lastSig = "";
    if (openState && latestSummary !== undefined) sync(latestSummary);
    grid.scrollTop = 0; if (notify && changed) options?.onStep?.();
  };
  const stepTab = (delta: -1 | 1): boolean => {
    if (!openState) return false;
    const cur = tabs.findIndex((item) => item.id === activeActor);
    const target = tabs[(cur + delta + tabs.length) % tabs.length];
    if (target === undefined) return false;
    selectActor(target.id); target.btn.focus({ preventScroll: true }); return true;
  };
  for (const tab of tabs) tab.btn.addEventListener("click", () => selectActor(tab.id));
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });

  const open = (
    summary: PartySkillBookSummary | undefined, returnTarget?: HTMLElement | null,
  ): void => {
    if (summary === undefined) return;
    const wasOpen = openState; options?.onBeforeOpen?.();
    if (!openState) {
      returnFocusEl = returnTarget ??
        (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }
    openState = true; activeActor = "fae"; lastSig = "";
    void preloadPortraitMedallions(); sync(summary);
    if (!overlay.hidden) card.focus({ preventScroll: true });
    if (!wasOpen) options?.onVisibilityChange?.(true);
  };

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (!openState) return false;
    const stop = (): void => { event.preventDefault(); event.stopPropagation(); };
    const key = event.key;
    if (["Escape", "x", "X", "b", "B"].includes(key)) { stop(); close(); return true; }
    if ((key === "Enter" || key === " ") &&
      document.activeElement instanceof HTMLButtonElement && card.contains(document.activeElement)
    ) { stop(); document.activeElement.click(); return true; }
    const tabDelta = key === "[" || event.code === "BracketLeft" ? -1
      : key === "]" || event.code === "BracketRight" ? 1 : 0;
    if (tabDelta !== 0) { stop(); stepTab(tabDelta); return true; }
    const digitIdx = modalDigitIndex(event, latestSummary?.actors.length ?? 0);
    const digitActor = digitIdx === -1 ? undefined : latestSummary?.actors[digitIdx];
    if (digitActor !== undefined) {
      stop(); selectActor(digitActor.id);
      tabs.find((item) => item.id === digitActor.id)?.btn.focus({ preventScroll: true });
      return true;
    }
    if (key === "PageDown" || key === "PageUp") {
      stop(); applyModalScrollKey([grid, card], key); return true;
    }
    const tabIdx = tabs.findIndex((item) => item.btn === document.activeElement);
    if (tabIdx !== -1 && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) {
      stop();
      const len = tabs.length;
      const nextIdx = key === "Home" ? 0 : key === "End" ? len - 1
        : (tabIdx + (key === "ArrowRight" ? 1 : -1) + len) % len;
      const target = tabs[nextIdx];
      if (target !== undefined) {
        selectActor(target.id); target.btn.focus({ preventScroll: true });
      }
      return true;
    }
    const len = cards.length;
    if (len === 0) return true;
    const idx = cards.findIndex((node) => node === document.activeElement);
    const next = key === "Home" ? 0 : key === "End" ? len - 1
      : key === "ArrowRight" ? (idx === -1 ? 0 : (idx + 1) % len)
      : key === "ArrowLeft" ? (idx === -1 ? len - 1 : (idx - 1 + len) % len)
      : key === "ArrowDown" ? (idx === -1 ? 0 : (idx + 2) % len)
      : key === "ArrowUp" ? (idx === -1 ? len - 1 : (idx - 2 + len) % len) : null;
    if (next !== null) {
      stop();
      const target = cards[next];
      target?.focus({ preventScroll: true }); target?.scrollIntoView?.({ block: "nearest" });
      if (key === "Home" || key === "End") applyModalScrollKey([grid, card], key);
    }
    return true;
  };

  const isOpen = (): boolean => openState;
  return { overlay, treasuresBtn, open, sync, close, clear, isOpen, stepTab, handleKeydown };
}
