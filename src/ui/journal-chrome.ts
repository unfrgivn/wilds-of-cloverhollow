import { element, setAttribute, setText } from "./dom";
import { coinMarkup, cookieMarkup, gemMarkup, ticketMarkup } from "./icons";
import { cycleIndex } from "./journal-nav-keys";
import { makeJournalButton, makeSliderButton } from "./journal-options";
import { renderJournalMemberSkills, renderJournalMemberVitals, type JournalMemberVitalsInline }
  from "./journal-skills";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";
import type { LevelStats } from "../core/levels";
import type { MemberSkillsInfo } from "../core/skills";

export type JournalPage = "notes" | "map" | "options";
export type JournalMemberPortraitCast = "fae" | "maddie" | "sue" | "jordan";
export type JournalSupplyPill = { root: HTMLElement; count: HTMLSpanElement };
export type JournalMemberEntry = {
  id: string; name: string; level: number; xp: number; startXp: number; nextXp: number;
  stats: LevelStats; vitals?: JournalMemberVitalsInline; friend: boolean; skills?: MemberSkillsInfo;
};

export type JournalHeaderChrome = {
  book: HTMLElement; label: HTMLElement; close: HTMLButtonElement;
  notesPage: HTMLElement; notesHead: HTMLElement;
  coins: JournalSupplyPill; snacks: JournalSupplyPill; gems: JournalSupplyPill;
  audio: HTMLButtonElement; volume: { button: HTMLButtonElement; value: HTMLSpanElement };
  notes: HTMLElement; empty: HTMLElement; members: HTMLElement;
  tabs: HTMLElement; notesTab: HTMLButtonElement;
  mapTab: HTMLButtonElement; optionsTab: HTMLButtonElement;
};

const journalPages: readonly JournalPage[] = ["notes", "map", "options"];

/** Steps cleanly across Journal tabs with wrap-around in either direction. */
export function stepJournalPage(current: JournalPage, delta: -1 | 1): JournalPage {
  const index = journalPages.indexOf(current);
  return journalPages[cycleIndex(index === -1 ? 0 : index, journalPages.length, delta)] ?? "notes";
}

/** Maps a party member ID to its watercolor portrait cast, or null for non-cast pals. */
export function journalMemberPortraitCast(id: string): JournalMemberPortraitCast | null {
  const key = id.toLowerCase();
  return key === "fae" || key === "maddie" || key === "sue" || key === "jordan" ? key : null;
}

/** Chooses a live portrait expression for a party member from current HP vitals. */
export function journalMemberPortraitExpression(
  vitals?: JournalMemberVitalsInline,
): "happy" | "worried" {
  return vitals !== undefined && vitals.lifeMax > 0 &&
    (vitals.life <= 0 || vitals.life * 2 <= vitals.lifeMax) ? "worried" : "happy";
}

const svgNamespace = "http://www.w3.org/2000/svg";
const supplyMarkup = {
  coins: coinMarkup, snacks: cookieMarkup, gems: gemMarkup, tickets: ticketMarkup,
} as const;
const supplyTitles = {
  coins: "Coins carried — spend at Cloverhollow shops & Workbench",
  snacks: "Plain Snacks — share in battle or rest at Camp",
  gems: "Open Rainbow Star Gem Ledger",
  tickets: "Arcade Tickets — win prizes at Cloverhollow Arcade",
} as const;

export function createSupplyPill(kind: keyof typeof supplyMarkup, label: string):
  JournalSupplyPill {
  const pill = kind === "tickets" ? "journal-tickets" : "journal-supply";
  let root: HTMLElement;
  if (kind === "gems") {
    const btn = element("button", `${pill} journal-gems`); btn.type = "button"; root = btn;
  } else root = element("span", pill);
  setAttribute(root, "data-supply", kind); setAttribute(root, "title", supplyTitles[kind]);
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("viewBox", "0 0 20 20"); svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = supplyMarkup[kind]; const count = element("span", `${pill}-count`);
  root.append(svg, `${label} `, count);
  return { root, count };
}

export function createJournalHeaderChrome(): JournalHeaderChrome {
  const book = element("section", "journal-book");
  book.setAttribute("role", "dialog"); book.setAttribute("aria-modal", "true");
  book.setAttribute("aria-label", "Journal"); book.hidden = true;
  const label = element("div", "journal-label"); label.textContent = "JOURNAL";
  const close = makeJournalButton("journal-close", "Close journal", "×");
  close.title = "Close Journal (Esc / J)";
  const notesPage = element("section", "journal-page journal-notes-page");
  notesPage.setAttribute("tabindex", "0"); notesPage.setAttribute("aria-label", "Journal notes");
  const notesHead = element("div", "journal-notes-head");
  const notesHeading = element("h2", "journal-heading"); notesHeading.textContent = "NOTES";
  const supplies = element("div", "journal-supplies"), gems = createSupplyPill("gems", "Gems");
  const coins = createSupplyPill("coins", "Coins"), snacks = createSupplyPill("snacks", "Snacks");
  const audio = makeJournalButton("journal-audio", "Toggle sound");
  audio.title = "Toggle sound (M)";
  const volumeLabel = element("label", "journal-volume");
  volumeLabel.setAttribute("aria-label", "Sound volume");
  const volume = makeSliderButton("journal-volume-slider", "Sound volume");
  volumeLabel.append(volume.button); supplies.append(coins.root, snacks.root, audio, volumeLabel);
  notesHead.append(notesHeading, supplies);
  const notes = element("ul", "journal-notes"), members = element("div", "journal-members");
  const empty = element("p", "journal-empty"); empty.textContent = "Nothing yet. Look around!";
  const tabs = element("div", "journal-tabs");
  tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Journal sections");
  const notesTab = makeJournalButton(
    "journal-tab journal-notes-tab", "Notes and stickers", "NOTES");
  notesTab.title = "Notes & Stickers (1)";
  const mapTab = makeJournalButton("journal-tab journal-map-tab", "Map", "MAP");
  mapTab.title = "Valley Map (2)";
  const optionsTab = makeJournalButton("journal-tab journal-options-tab", "Options", "OPTIONS");
  optionsTab.title = "Options & Music Box (3)";
  for (const t of [notesTab, mapTab, optionsTab]) {
    t.setAttribute("role", "tab"); t.setAttribute("aria-selected", String(t === notesTab));
  }
  tabs.append(notesTab, mapTab, optionsTab);
  return { book, label, close, notesPage, notesHead, coins, snacks, gems, audio, volume,
    notes, empty, members, tabs, notesTab, mapTab, optionsTab };
}

export function syncJournalNotes(
  list: HTMLElement, empty: HTMLElement, notes: readonly string[]): void {
  while (list.children.length < notes.length) list.append(element("li", "journal-note"));
  while (list.children.length > notes.length) list.lastElementChild?.remove();
  notes.forEach((n, i) => { const item = list.children.item(i); if (item) setText(item, n); });
  empty.hidden = notes.length > 0;
}

export function syncJournalMembers(
  container: HTMLElement, entries: readonly JournalMemberEntry[]): void {
  while (container.children.length < entries.length) {
    const card = element("article", "journal-member");
    const head = element("div", "journal-member-head");
    const medallionSlot = element("span", "journal-member-medallion-slot");
    medallionSlot.setAttribute("aria-hidden", "true"); medallionSlot.hidden = true;
    head.append(
      medallionSlot, element("h3", "journal-member-name"), element("div", "journal-member-level"),
    );
    const xp = element("div", "journal-xp");
    xp.setAttribute("role", "progressbar");
    xp.setAttribute("aria-valuemin", "0"); xp.setAttribute("aria-valuemax", "100");
    const skillsRow = element("div", "journal-member-skills"); skillsRow.hidden = true;
    card.append(
      head, xp, element("div", "journal-member-vitals"),
      element("div", "journal-member-stats"), skillsRow,
    );
    container.append(card);
  }
  while (container.children.length > entries.length) container.lastElementChild?.remove();
  entries.forEach((member, index) => {
    const card = container.children.item(index);
    if (!(card instanceof HTMLElement)) return;
    const [head, xp, vitals, stats, skillsNode] =
      [0, 1, 2, 3, 4].map((i) => card.children.item(i));
    if (!(head instanceof HTMLElement) || !(xp instanceof HTMLElement) ||
        !(vitals instanceof HTMLElement) || !(stats instanceof HTMLElement) ||
        !(skillsNode instanceof HTMLElement)) return;
    const [medallionSlot, name, level] = [0, 1, 2].map((i) => head.children.item(i));
    if (!(medallionSlot instanceof HTMLElement) || !(name instanceof HTMLElement) ||
        !(level instanceof HTMLElement)) return;
    const cast = journalMemberPortraitCast(member.id);
    const expr = journalMemberPortraitExpression(member.vitals);
    if (cast === null) {
      if (!medallionSlot.hidden) {
        medallionSlot.hidden = true; medallionSlot.replaceChildren();
        delete medallionSlot.dataset.medallionKey;
      }
    } else {
      const key = `${cast}:${expr}`;
      if (medallionSlot.dataset.medallionKey !== key || medallionSlot.hidden) {
        void preloadPortraitMedallions();
        medallionSlot.hidden = false; medallionSlot.dataset.medallionKey = key;
        const med = createPortraitMedallion(cast, expr, {
          size: 28, className: "journal-member-portrait",
        });
        med.dataset.expression = expr; medallionSlot.replaceChildren(med);
      }
    }
    setText(name, member.name); setText(level, `Lv ${member.level}`);
    const span = Math.max(1, member.nextXp - member.startXp);
    const progress = member.nextXp <= member.xp
      ? 1 : Math.max(0, Math.min(1, (member.xp - member.startXp) / span));
    const pct = Math.round(progress * 100);
    const xpLabel = member.nextXp <= member.xp
      ? `${member.name}: ${member.xp} XP (Max level)`
      : `${member.name}: ${member.xp} of ${member.nextXp} XP to Lv ${member.level + 1}`;
    setAttribute(xp, "aria-valuenow", String(pct)); setAttribute(xp, "aria-valuetext", xpLabel);
    setAttribute(xp, "aria-label", xpLabel); setAttribute(xp, "title", xpLabel);
    const xpMarkup = `<div class="journal-xp-fill" style="width:${progress * 100}%"></div>` +
      `<span>${member.xp} XP</span>`;
    if (xp.innerHTML !== xpMarkup) xp.innerHTML = xpMarkup;
    renderJournalMemberVitals(vitals, member.vitals);
    const baseStats = `Power ${member.stats.power} · Magic ${member.stats.magic}`;
    const statsText = member.friend
      ? baseStats : `${baseStats} · Life ${member.stats.life} · Guard ${member.stats.guard}`;
    setText(stats, statsText); setAttribute(stats, "title", `${member.name} stats: ${statsText}`);
    renderJournalMemberSkills(skillsNode, member.skills);
  });
}
