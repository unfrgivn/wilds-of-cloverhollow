import "./playground-plaque.css";
import type { InteractivePlaygroundKind, PlaygroundActivity } from "../core";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";

export const PLAYGROUND_MOMENTUM_TARGET = 3;

export type PlaygroundMomentum = { value: number; max: number; label: string; soaring: boolean };

export type PlaygroundPlaqueInfo = {
  kind: InteractivePlaygroundKind; title: string; badge: string; hint: string; touchHint: string;
  momentum: PlaygroundMomentum | null;
  castIds: readonly ("fae" | "maddie" | "sue" | "jordan")[];
};

export type PlaygroundPlaqueControl = {
  render: (activity: PlaygroundActivity | null) => void; hide: () => void;
};

/** Returns honest touch-screen hint copy for every Cloverhollow Playground activity. */
export function formatPlaygroundTouchHint(kind: InteractivePlaygroundKind): string {
  switch (kind) {
    case "swing": return "Tap Pump · Tap Off";
    case "seesaw": return "Tap Bounce · Tap Off";
    case "binoculars": return "Tap Step Back";
    case "slide": return "Enjoy the ride!";
    case "sandbox": return "Checking the sand…";
  }
}

function isPlaygroundPartner(id: string): id is "maddie" | "sue" | "jordan" {
  return id === "maddie" || id === "sue" || id === "jordan";
}

/** Projects any active Cloverhollow Playground activity into storybook plaque copy & cast. */
export function describePlaygroundActivity(activity: PlaygroundActivity): PlaygroundPlaqueInfo {
  const touchHint = formatPlaygroundTouchHint(activity.kind);
  switch (activity.kind) {
    case "swing": {
      const value = Math.min(PLAYGROUND_MOMENTUM_TARGET, Math.max(0, activity.pumps));
      const soaring = activity.pumps >= PLAYGROUND_MOMENTUM_TARGET;
      const unit = activity.pumps === 1 ? "pump" : "pumps";
      const badge = activity.pumps > 0
        ? (soaring ? `★ Soaring High! (${activity.pumps} pumps)`
          : `♥ Swinging · ${activity.pumps} ${unit}`)
        : "Ready to Pump!";
      return {
        kind: "swing", title: "Meadow Swings", badge, hint: "Z Pump · X Hop Off", touchHint,
        momentum: {
          value, max: PLAYGROUND_MOMENTUM_TARGET, soaring,
          label: `Swing momentum: ${value} of ${PLAYGROUND_MOMENTUM_TARGET} pumps`,
        },
        castIds: ["fae"],
      };
    }
    case "seesaw": {
      const value = Math.min(PLAYGROUND_MOMENTUM_TARGET, Math.max(0, activity.bounces));
      const soaring = activity.bounces >= PLAYGROUND_MOMENTUM_TARGET;
      const castIds: readonly ("fae" | "maddie" | "sue" | "jordan")[] =
        isPlaygroundPartner(activity.partnerId) ? ["fae", activity.partnerId] : ["fae"];
      const badge = activity.bounces > 0
        ? `♥ Bouncing Together · ${activity.bounces}`
        : "Up & Down!";
      return {
        kind: "seesaw", title: "Clover Seesaw", badge, hint: "Z Bounce · X Hop Off", touchHint,
        momentum: {
          value, max: PLAYGROUND_MOMENTUM_TARGET, soaring,
          label: `Seesaw rhythm: ${value} of ${PLAYGROUND_MOMENTUM_TARGET} bounces`,
        },
        castIds,
      };
    }
    case "slide":
      return {
        kind: "slide", title: "Twist Slide", badge: "★ Wheee! Sliding Down!",
        hint: "Enjoy the ride!", touchHint, momentum: null, castIds: ["fae"],
      };
    case "sandbox": {
      const badge = activity.awarded
        ? `★ Found +${activity.coinsAwarded} Coins!`
        : "Digging for Treasure…";
      return {
        kind: "sandbox", title: "Sunny Sandbox", badge,
        hint: "Checking the sand…", touchHint, momentum: null, castIds: ["fae"],
      };
    }
    case "binoculars":
      return {
        kind: "binoculars", title: activity.vistaLabel || "Scenic Lookout",
        badge: "✦ Taking in the View", hint: "X Step Back", touchHint, momentum: null,
        castIds: ["fae"],
      };
  }
}

/** Mounts the bottom-center Storybook Playground Activity Plaque (hidden at rest & Photo Mode). */
export function createPlaygroundPlaque(root: HTMLElement): PlaygroundPlaqueControl {
  const plaque = element("aside", "sticker-ui playground-plaque", root);
  setAttribute(plaque, "role", "status");
  setAttribute(plaque, "aria-live", "polite");
  setAttribute(plaque, "aria-atomic", "true");
  plaque.hidden = true;

  const portraitSlot = element("span", "playground-plaque-portrait", plaque);
  setAttribute(portraitSlot, "aria-hidden", "true");

  const copy = element("div", "playground-plaque-copy", plaque);
  const titleNode = element("span", "playground-plaque-title", copy);
  const chipNode = element("span", "playground-plaque-chip", copy);
  const meterNode = element("div", "playground-plaque-meter", copy);
  setAttribute(meterNode, "role", "progressbar");
  setAttribute(meterNode, "aria-valuemin", "0");
  setAttribute(meterNode, "aria-valuemax", String(PLAYGROUND_MOMENTUM_TARGET));
  setAttribute(meterNode, "aria-valuenow", "0");
  meterNode.hidden = true;
  const meterFill = element("span", "playground-plaque-meter-fill", meterNode);
  setAttribute(meterFill, "aria-hidden", "true");

  const hintNode = element("span", "playground-plaque-hint", plaque);
  const kbdHintNode = element("span", "playground-plaque-hint-kbd", hintNode);
  const touchHintNode = element("span", "playground-plaque-hint-touch", hintNode);

  let lastKey = "0";
  let lastCastKey = "";

  const hide = (): void => {
    if (lastKey === "0" && plaque.hidden) return;
    lastKey = "0"; plaque.classList.remove("is-soaring");
    if (plaque.hasAttribute("aria-label")) plaque.removeAttribute("aria-label");
    if (meterNode.hasAttribute("title")) meterNode.removeAttribute("title");
    meterNode.hidden = true; plaque.hidden = true;
  };

  return {
    hide,
    render: (activity) => {
      if (activity === null) { hide(); return; }
      const info = describePlaygroundActivity(activity);
      const castKey = info.castIds.join(",");
      const m = info.momentum;
      const mKey = m === null ? "-" : `${m.value}/${m.max}:${m.soaring ? 1 : 0}`;
      const key =
        `1|${info.kind}|${info.title}|${info.badge}|${info.hint}|${info.touchHint}|` +
        `${mKey}|${castKey}`;
      if (key === lastKey && !plaque.hidden) return;
      lastKey = key;

      if (castKey !== lastCastKey) {
        lastCastKey = castKey;
        void preloadPortraitMedallions();
        portraitSlot.replaceChildren(
          createPortraitMedallionStack(info.castIds, "happy", {
            size: 30, className: "playground-plaque-portraits",
          }),
        );
      }
      setAttribute(plaque, "data-kind", info.kind);
      setAttribute(plaque, "aria-label", `${info.title}: ${info.badge}`);
      plaque.classList.toggle("is-soaring", m?.soaring === true);
      setText(titleNode, `PLAYING · ${info.title}`);
      setText(chipNode, info.badge);
      setText(kbdHintNode, info.hint);
      setText(touchHintNode, info.touchHint);
      if (m !== null) {
        const width = `${m.max <= 0 ? 0 : Math.round((m.value / m.max) * 100)}%`;
        setAttribute(meterNode, "aria-valuemax", String(m.max));
        setAttribute(meterNode, "aria-valuenow", String(m.value));
        setAttribute(meterNode, "aria-label", m.label);
        setAttribute(meterNode, "aria-valuetext", `${m.value}/${m.max}`);
        setAttribute(meterNode, "title", m.label);
        if (meterFill.style.width !== width) meterFill.style.width = width;
        meterNode.hidden = false;
      } else {
        if (meterNode.hasAttribute("title")) meterNode.removeAttribute("title");
        meterNode.hidden = true;
      }
      plaque.hidden = false;
    },
  };
}
