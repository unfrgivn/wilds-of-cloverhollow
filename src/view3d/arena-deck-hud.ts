import "./arena-deck.css";
import type { ArenaView } from "../scene/story-arena.js";
import type { Hand } from "./arena-bridge";
import { NO_PRESSES, pickSnack, SNACK_WAIT, type DeckPresses } from "./arena-deck";
import { createLessons } from "./arena-teach";
import { popIcon } from "../ui/touch-icons";
import { createPortraitMedallion } from "../ui/portrait-medallion";
import { EXPRESSION_CAST_SPEAKERS } from "../ui/portraits-catalog";

export type DeckHud = {
  /** The presses since the last tick, and then forgotten. */
  take: () => DeckPresses;
  /** Draws the cards; returns the line to teach, if there is one. */
  render: (hand: Hand | null, fight: ArenaView | null) => string | null;
};

/** How long a friend's badge shows the move they are out making. */
const ACTING = 1.7;
/** The friends take their own turns: these digits do nothing, and must not reach the turn menu. */
const QUIET_KEYS = ["Digit1", "Digit2", "Digit3"];

function pressFor(code: string): Partial<DeckPresses> | null {
  if (QUIET_KEYS.includes(code)) return {};
  switch (code) {
    case "Digit4": return { snack: true };
    case "Tab": return { nextSnack: true };
    case "KeyL": return { song: true };
    case "KeyF": return { flute: true };
    case "KeyR": return { lasso: true };
    default: return null;
  }
}

type Badge = {
  root: HTMLElement; face: HTMLElement; portrait: HTMLElement; title: HTMLElement;
  detail: HTMLElement;
};
type Card = {
  root: HTMLElement; button: HTMLButtonElement; title: HTMLElement; detail: HTMLElement;
  key: HTMLElement;
};
type Face = {
  title: string; detail: string; key: string; ready: number; glow?: boolean; off?: boolean;
  heart?: boolean; hidden?: boolean; stars?: number;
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
 * Snacks, helpers and the song chip are small paper cards with their own keys and taps; friends
 * are badges that only show what they are up to. Mount before the shared controls, so Tab and
 * the digits are heard first during a fight.
 */
export function mountArenaDeck(host: HTMLElement): DeckHud {
  let queued: DeckPresses = NO_PRESSES; let shown = false;
  const lessons = createLessons();
  const press = (more: Partial<DeckPresses>): void => {
    queued = { ...queued, ...more };
    if (more.snack === true) lessons.learned("snack");
    if (more.song === true) lessons.learned("song");
    if (more.flute === true) lessons.learned("flute");
    if (more.lasso === true) lessons.learned("lasso");
  };
  window.addEventListener("keydown", (event) => {
    if (!shown || event.ctrlKey || event.metaKey || event.altKey) return;
    // Typing in a form is typing, not playing.
    if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
    const pressed = pressFor(event.code);
    if (pressed === null) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!event.repeat) press(pressed);
  }, { capture: true });

  // On touch the flute and lasso are the shared round buttons; here is where they are heard.
  const tool = (target: EventTarget | null): Partial<DeckPresses> | null => {
    if (!shown || !(target instanceof Element)) return null;
    if (target.closest(".touch-flute") !== null) return { flute: true };
    return target.closest(".touch-lasso") !== null ? { lasso: true } : null;
  };
  document.addEventListener("pointerdown", (event) => {
    const pressed = tool(event.target);
    if (pressed !== null) press(pressed);
  }, { capture: true });
  document.addEventListener("click", (event) => {
    const pressed = event.detail === 0 ? tool(event.target) : null;
    if (pressed !== null) press(pressed);
  }, { capture: true });
  const mark = (name: string, ready: boolean, spent: boolean): void => {
    const button = document.querySelector(`.touch-${name}`);
    button?.classList.toggle("deck-ready", ready);
    button?.classList.toggle("deck-spent", spent);
  };

  const deck = element("section", "arena-deck", host);
  deck.hidden = true; deck.setAttribute("aria-label", "Friends and snacks");
  const onTap = (button: HTMLButtonElement, more: () => Partial<DeckPresses>): void => {
    // Act as the finger lands: the other thumb may still be holding Attack.
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault(); event.stopPropagation(); press(more());
    });
    button.addEventListener("click", (event) => { if (event.detail === 0) press(more()); });
  };
  const card = (kind: string, more: () => Partial<DeckPresses>): Card => {
    const root = element("div", `deck-card deck-${kind}`, deck);
    const button = element("button", "deck-face", root);
    button.type = "button"; onTap(button, more);
    const title = element("span", "deck-title", button);
    const detail = element("span", "deck-detail", button);
    const key = element("span", "deck-key", button);
    return { root, button, title, detail, key };
  };
  const chip = card("song", () => ({ song: true }));
  const badge = (): Badge => {
    const root = element("div", "deck-badge deck-friend", deck);
    const face = element("div", "deck-face", root); face.setAttribute("role", "img");
    const portrait = element("span", "deck-portrait", face);
    const text = element("span", "deck-text", face);
    const title = element("span", "deck-title", text);
    const detail = element("span", "deck-detail", text);
    return { root, face, portrait, title, detail };
  };
  const friends: Badge[] = [];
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
    into.face.setAttribute("aria-label", `${friend.name}: ${move?.label ?? "help"}, ` +
      (acting ? "now" : ready >= 1 ? "next" : "getting ready"));
  };
  const snack = card("snack", () => ({ snack: true }));
  const swap = element("button", "deck-swap", deck);
  swap.type = "button";
  swap.append(popIcon("swap")); swap.setAttribute("aria-label", "Choose another snack");
  onTap(swap, () => ({ nextSnack: true }));
  const flute = card("flute", () => ({ flute: true }));
  const lasso = card("lasso", () => ({ lasso: true }));
  const stars = element("div", "deck-sparkles", deck);
  element("span", "deck-together", stars).textContent = "Together";
  const pips = [0, 1, 2].map(() => element("span", "deck-sparkle", stars));
  const feeling = element("div", "deck-feeling", host); feeling.hidden = true;

  const show = (into: Card, face: Face): void => {
    into.root.hidden = face.hidden === true;
    if (into.root.hidden) return;
    say(into.title, face.title); say(into.detail, face.detail); say(into.key, face.key);
    into.detail.style.setProperty("--stars", String(face.stars ?? 0));
    into.button.style.setProperty("--ready", String(Math.round(face.ready * 100)));
    into.root.classList.toggle("is-ready", face.ready >= 1 && face.off !== true);
    into.root.classList.toggle("is-glow", face.glow === true);
    into.root.classList.toggle("is-off", face.off === true);
    into.root.classList.toggle("is-favourite", face.heart === true);
    into.button.setAttribute("aria-label", `${face.title}: ${face.detail}` +
      (face.stars ? `, ${face.stars} stars` : "") +
      (face.glow === true ? ", suits how it feels" : ""));
  };
  const hide = (): null => {
    shown = false; deck.hidden = true; feeling.hidden = true; queued = NO_PRESSES;
    stars.remove();
    delete document.documentElement.dataset.deck;
    delete document.documentElement.dataset.deckTools;
    mark("flute", false, false); mark("lasso", false, false);
    return null;
  };

  return {
    take: () => { const taken = queued; queued = NO_PRESSES; return taken; },
    render: (hand, fight) => {
      if (hand === null || fight === null) return hide();
      const { kit, deck: state, snacks } = hand;
      shown = true; deck.hidden = false; document.documentElement.dataset.deck = "on";
      const touch = document.documentElement.dataset.touch === "on";
      const wants = state.feeling?.answer;
      const together = kit.together !== null && fight.sparkle >= 3;
      const sung = kit.songs[state.song];
      show(chip, {
        hidden: sung === undefined || (kit.songs.length < 2 && !together),
        title: together ? "Together!" : sung?.label ?? "",
        detail: together ? "everyone sings" : sung?.line ?? "",
        stars: together ? 0 : sung?.cost ?? 1,
        key: touch ? "" : together ? "K" : "L", ready: fight.charge >= (sung?.cost ?? 1) ||
          together ? 1 : fight.charge / (sung?.cost ?? 1),
        glow: together || (wants !== undefined && sung?.answers === wants),
      });
      chip.root.classList.toggle("is-together", together);
      // A badge each, made as the party turns up and kept ahead of the snack.
      while (friends.length < kit.friends.length) {
        const made = badge(); deck.insertBefore(made.root, snack.root); friends.push(made);
      }
      friends.forEach((into, index) => showFriend(into, hand, index));
      const treat = pickSnack(snacks, state.snack);
      show(snack, {
        hidden: treat === null, title: treat?.name ?? "", detail: `×${treat?.count ?? 0}`,
        key: touch ? "" : "4", ready: 1 - state.snackWait / SNACK_WAIT,
        glow: wants === "snack", heart: treat?.favourite === true,
      });
      swap.hidden = snacks.length < 2;
      const fluteSpent = state.fluteUses >= (kit.flute?.uses ?? 0);
      if (touch) {
        document.documentElement.dataset.deckTools = [
          kit.flute === null ? "" : "flute", kit.lasso === null ? "" : "lasso",
        ].join(" ").trim();
        if (document.documentElement.dataset.deckTools === "") {
          delete document.documentElement.dataset.deckTools;
        }
        mark("flute", kit.flute !== null && !fluteSpent && state.fluteWait === 0, fluteSpent);
        mark("lasso", kit.lasso !== null && !state.lassoUsed, state.lassoUsed);
      }
      show(flute, {
        hidden: touch || kit.flute === null, title: "Flute", detail: kit.flute?.label ?? "",
        key: touch ? "" : "F", ready: state.fluteWait > 0 ? 0 : 1,
        off: fluteSpent,
      });
      show(lasso, {
        hidden: touch || kit.lasso === null, title: "Lasso", detail: "hold it still",
        key: touch ? "" : "R", ready: 1, off: state.lassoUsed,
      });
      // Nothing to count yet means nothing on the screen.
      stars.hidden = kit.together === null || fight.sparkle === 0;
      pips.forEach((pip, index) => pip.classList.toggle("is-lit", index < fight.sparkle));
      stars.setAttribute("aria-label", `${fight.sparkle} of 3 Together sparkles`);
      feeling.hidden = state.feeling === null;
      if (state.feeling !== null) {
        say(feeling, state.feeling.label);
        feeling.style.left = `${Math.round(fight.head.x * 1000) / 10}%`;
        feeling.style.top = `${Math.round(fight.head.y * 1000) / 10}%`;
      }
      // They count toward Fae's own song, so they sit with her hearts.
      const status = host.querySelector(".arena-song");
      if (status !== null && stars.parentElement !== status) status.append(stars);
      const teaching = lessons.next(hand, fight, touch, performance.now() / 1000);
      // The card the hint speaks of is the only one that bobs.
      const taught = teaching === null ? null : {
        snack: snack.root, song: chip.root, together: chip.root,
        flute: touch ? document.querySelector(".touch-flute") : flute.root,
        lasso: touch ? document.querySelector(".touch-lasso") : lasso.root, feeling: null,
      }[teaching.lesson] ?? null;
      for (const one of document.querySelectorAll(".deck-card, .touch-flute, .touch-lasso"))
        one.classList.toggle("is-taught", one === taught);
      deck.classList.toggle("is-teaching", taught !== null);
      return teaching?.line ?? null;
    },
  };
}
