import "./party-toast.css";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";

export const PARTY_TOAST_DURATION_MS = 4000;
export type PartyToastMemberId = "maddie" | "sue" | "jordan";
export type PartyToastMemberSpec = {
  id: PartyToastMemberId; name: string; roleChip: string; accent: string;
};
export type PartyToast = {
  enqueue: (members: readonly PartyToastMemberSpec[], partySize: number) => void;
  clear: () => void; visible: () => boolean; currentId: () => PartyToastMemberId | null;
};
type QueuedPartyMember = { spec: PartyToastMemberSpec; partySize: number };

export const PARTY_TOAST_SPECS: Readonly<Record<PartyToastMemberId, PartyToastMemberSpec>> = {
  maddie: {
    id: "maddie", name: "Maddie", roleChip: "Play · Clever Tabby Co-Captain", accent: "#d9934c",
  },
  sue: {
    id: "sue", name: "Sue", roleChip: "Cast · Bubblegum Bay Swimmer", accent: "#5ca8c9",
  },
  jordan: {
    id: "jordan", name: "Jordan", roleChip: "Juggle · Pinecone Pass Hiker", accent: "#6f9e62",
  },
};

function isPartyToastMemberId(value: string): value is PartyToastMemberId {
  return value === "maddie" || value === "sue" || value === "jordan";
}

/** Formats the live party-size pill (radiant golden star banner once all 4 friends unite). */
export function formatPartyToastCount(partySize: number, maxSize = 4): string {
  return partySize >= maxSize ? "★ FULL PARTY!" : `${partySize}/${maxSize} Party`;
}

/** Returns specs for newly recruited companions (returns [] on null baseline for load safety). */
export function newlyJoinedPartyMembers(
  previousIds: readonly string[] | null, nextIds: readonly string[],
): PartyToastMemberSpec[] {
  if (previousIds === null) return [];
  const before = new Set(previousIds);
  const seen = new Set<PartyToastMemberId>();
  const joined: PartyToastMemberSpec[] = [];
  for (const id of nextIds) {
    if (isPartyToastMemberId(id) && !before.has(id) && !seen.has(id)) {
      seen.add(id);
      joined.push(PARTY_TOAST_SPECS[id]);
    }
  }
  return joined;
}

/** Radiant companion-accented die-cut toast celebrating newly recruited Cloverhollow friends. */
export function createPartyToast(root: HTMLElement): PartyToast {
  const toast = element("div", "sticker-ui party-toast is-interactive", root);
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");
  setAttribute(toast, "tabindex", "0");
  setAttribute(toast, "title", "Click or press Enter to dismiss");
  toast.hidden = true;

  const emblemWrap = element("span", "party-toast-emblem", toast);
  const copy = element("span", "party-toast-copy", toast);
  const head = element("span", "party-toast-head", copy);
  const eyebrow = element("span", "party-toast-eyebrow", head);
  eyebrow.textContent = "★ FRIEND JOINED!";
  const count = element("span", "party-toast-count", head); count.hidden = true;
  const title = element("span", "party-toast-title", copy);
  const role = element("span", "party-toast-role", copy);

  const queue: QueuedPartyMember[] = [];
  let active: PartyToastMemberSpec | null = null;
  let timer: number | null = null;
  let preloaded = false;

  const clearTimer = (): void => {
    if (timer !== null) { window.clearTimeout(timer); timer = null; }
  };
  const isBlocked = (): boolean => {
    const d = toast.ownerDocument.documentElement.dataset;
    return d.discovery === "open" || d.cutscene === "open";
  };
  const scheduleDismiss = (): void => {
    clearTimer();
    if (isBlocked()) {
      timer = window.setTimeout(() => { timer = null; scheduleDismiss(); }, 250); return;
    }
    timer = window.setTimeout(() => {
      timer = null; if (isBlocked()) scheduleDismiss(); else showNext();
    }, PARTY_TOAST_DURATION_MS);
  };
  const hideNow = (): void => {
    active = null; toast.hidden = true; toast.removeAttribute("data-party-id");
    toast.style.removeProperty("--party-accent"); emblemWrap.replaceChildren();
    count.hidden = true; count.classList.remove("is-complete");
    setText(count, ""); setText(title, ""); setText(role, "");
  };
  const showNext = (): void => {
    clearTimer();
    const next = queue.shift();
    if (next === undefined) { hideNow(); return; }
    const { spec, partySize } = next;
    if (!preloaded) { preloaded = true; void preloadPortraitMedallions(); }
    active = spec; setAttribute(toast, "data-party-id", spec.id);
    toast.style.setProperty("--party-accent", spec.accent);
    emblemWrap.replaceChildren(createPortraitMedallion(spec.id, "happy", {
      size: 34, className: "party-toast-medallion", accent: spec.accent,
    }));
    setText(count, formatPartyToastCount(partySize));
    count.classList.toggle("is-complete", partySize >= 4); count.hidden = false;
    setText(title, `${spec.name} Joined the Party!`); setText(role, spec.roleChip);
    toast.hidden = false; scheduleDismiss();
  };
  toast.addEventListener("click", (event) => {
    if (!toast.hidden && active !== null) { event.stopPropagation(); showNext(); }
  });
  toast.addEventListener("keydown", (event) => {
    if (toast.hidden || active === null || event.repeat ||
      event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
      event.preventDefault(); event.stopPropagation(); showNext();
    }
  });
  const enqueue = (members: readonly PartyToastMemberSpec[], partySize: number): void => {
    for (const spec of members) {
      if (active?.id !== spec.id && !queue.some((item) => item.spec.id === spec.id)) {
        queue.push({ spec, partySize });
      }
    }
    if (active === null && queue.length > 0) showNext();
  };
  return {
    enqueue, clear: () => { clearTimer(); queue.length = 0; hideNow(); },
    visible: () => !toast.hidden && active !== null, currentId: () => active?.id ?? null,
  };
}
