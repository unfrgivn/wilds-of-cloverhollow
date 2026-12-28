import "./friend-badges.css";
import type { ArenaView } from "../scene/story-arena.js";
import type { Hand } from "./arena-bridge";
import { createPortraitMedallion } from "../ui/portrait-medallion";
import { EXPRESSION_CAST_SPEAKERS } from "../ui/portraits-catalog";

export type FriendBadges = { render: (hand: Hand | null, fight: ArenaView | null) => void };

/** How long a friend's badge shows the move they are out making. */
const ACTING = 1.7;

/** The gap under a mood bubble (friend-badges.css), and as much again above it. */
const BUBBLE_AIR = 14;

type Badge = {
  root: HTMLElement; portrait: HTMLElement; title: HTMLElement; detail: HTMLElement;
};

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K, name: string, parent: HTMLElement,
): HTMLElementTagNameMap[K] => {
  const made = document.createElement(tag); made.className = name; parent.append(made);
  return made;
};
const say = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};

/**
 * What the friends are up to, how the critter feels, and the sparkles toward Together!. All of it
 * is only to look at: friends choose for themselves, and Fae's commands are in the menu.
 */
export function mountFriendBadges(host: HTMLElement): FriendBadges {
  const row = element("section", "friend-badges", host);
  row.hidden = true; row.setAttribute("aria-label", "Friends");
  const badges: Badge[] = [];
  const badge = (): Badge => {
    const root = element("div", "friend-badge", row); root.setAttribute("role", "img");
    const portrait = element("span", "friend-portrait", root);
    const text = element("span", "friend-text", root);
    const title = element("span", "friend-name", text);
    const detail = element("span", "friend-move", text);
    return { root, portrait, title, detail };
  };
  const showFriend = (into: Badge, hand: Hand, index: number): void => {
    const friend = hand.kit.friends[index]; const own = hand.deck.friends[index];
    into.root.hidden = friend === undefined || own === undefined;
    if (friend === undefined || own === undefined) return;
    const cast = EXPRESSION_CAST_SPEAKERS[friend.id];
    if (into.portrait.dataset.friend !== friend.id) {
      into.portrait.dataset.friend = friend.id;
      into.portrait.replaceChildren(
        ...(cast === undefined ? [] : [createPortraitMedallion(cast, "happy")]));
    }
    const acting = own.last !== null && own.total - own.wait < ACTING;
    const shownId = acting ? own.last : own.offer;
    const move = friend.moves.find((item) => item.id === shownId);
    const ready = own.wait === 0 ? 1 : 1 - own.wait / own.total;
    say(into.title, friend.name); say(into.detail, move?.label ?? "");
    into.portrait.style.setProperty("--ready", String(Math.round(ready * 100)));
    into.root.classList.toggle("is-ready", ready >= 1);
    into.root.classList.toggle("is-acting", acting);
    const wants = hand.deck.feeling?.answer;
    into.root.classList.toggle("is-glow", !acting && wants !== undefined &&
      move?.answers === wants);
    into.root.setAttribute("aria-label", `${friend.name}: ${move?.label ?? "help"}, ` +
      (acting ? "now" : ready >= 1 ? "next" : "getting ready"));
  };
  const sparkles = document.createElement("div");
  sparkles.className = "fight-sparkles"; sparkles.setAttribute("role", "img");
  element("span", "fight-together", sparkles).textContent = "Together";
  const pips = [0, 1, 2].map(() => element("span", "fight-sparkle", sparkles));
  const feeling = element("div", "fight-feeling", host); feeling.hidden = true;

  return {
    render: (hand, fight) => {
      row.hidden = hand === null || fight === null;
      if (hand === null || fight === null) {
        feeling.hidden = true; sparkles.remove();
        return;
      }
      const { kit, deck } = hand;
      while (badges.length < kit.friends.length) badges.push(badge());
      badges.forEach((into, index) => showFriend(into, hand, index));
      // Nothing to count yet means nothing on the screen.
      sparkles.hidden = kit.together === null || fight.sparkle === 0;
      pips.forEach((pip, index) => pip.classList.toggle("is-lit", index < fight.sparkle));
      sparkles.setAttribute("aria-label", `${fight.sparkle} of 3 Together sparkles`);
      feeling.hidden = deck.feeling === null;
      if (deck.feeling !== null) {
        say(feeling, deck.feeling.label);
        feeling.style.left = `${Math.round(fight.head.x * 1000) / 10}%`;
        // Over its head, but never over the line that says what is coming.
        const line = host.querySelector(".arena-help")?.getBoundingClientRect().bottom ?? 0;
        const top = Math.max(fight.head.y * innerHeight, line + feeling.offsetHeight + BUBBLE_AIR);
        feeling.style.top = `${Math.round(top)}px`;
      }
      // They count toward Fae's own song, so they sit with her hearts.
      const status = host.querySelector(".arena-song");
      if (status !== null && sparkles.parentElement !== status) status.append(sparkles);
    },
  };
}
