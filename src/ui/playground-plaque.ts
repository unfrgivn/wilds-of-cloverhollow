import "./playground-plaque.css";
import type { InteractivePlaygroundKind, PlaygroundActivity } from "../core";
import { element, setAttribute, setText } from "./dom";
import { createPortraitMedallionStack, preloadPortraitMedallions } from "./portrait-medallion";

export type PlaygroundPlaqueInfo = {
  kind: InteractivePlaygroundKind;
  title: string;
  badge: string;
  hint: string;
  castIds: readonly ("fae" | "maddie" | "sue" | "jordan")[];
};

export type PlaygroundPlaqueControl = {
  render: (activity: PlaygroundActivity | null) => void;
  hide: () => void;
};

function isPlaygroundPartner(id: string): id is "maddie" | "sue" | "jordan" {
  return id === "maddie" || id === "sue" || id === "jordan";
}

/** Projects any active Cloverhollow Playground activity into storybook plaque copy & cast. */
export function describePlaygroundActivity(activity: PlaygroundActivity): PlaygroundPlaqueInfo {
  switch (activity.kind) {
    case "swing": {
      const unit = activity.pumps === 1 ? "pump" : "pumps";
      const badge = activity.pumps > 0
        ? (activity.pumps >= 3
          ? `★ Soaring High! (${activity.pumps} pumps)`
          : `♥ Swinging · ${activity.pumps} ${unit}`)
        : "Ready to Pump!";
      return {
        kind: "swing", title: "Meadow Swings", badge, hint: "Z Pump · X Hop Off", castIds: ["fae"],
      };
    }
    case "seesaw": {
      const castIds: readonly ("fae" | "maddie" | "sue" | "jordan")[] =
        isPlaygroundPartner(activity.partnerId) ? ["fae", activity.partnerId] : ["fae"];
      const badge = activity.bounces > 0
        ? `♥ Bouncing Together · ${activity.bounces}`
        : "Up & Down!";
      return {
        kind: "seesaw", title: "Clover Seesaw", badge, hint: "Z Bounce · X Hop Off", castIds,
      };
    }
    case "slide":
      return {
        kind: "slide", title: "Twist Slide", badge: "★ Wheee! Sliding Down!",
        hint: "Enjoy the ride!", castIds: ["fae"],
      };
    case "sandbox": {
      const badge = activity.awarded
        ? `★ Found +${activity.coinsAwarded} Coins!`
        : "Digging for Treasure…";
      return {
        kind: "sandbox", title: "Sunny Sandbox", badge,
        hint: "Checking the sand…", castIds: ["fae"],
      };
    }
    case "binoculars":
      return {
        kind: "binoculars", title: activity.vistaLabel || "Scenic Lookout",
        badge: "✦ Taking in the View", hint: "X Step Back", castIds: ["fae"],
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
  const hintNode = element("span", "playground-plaque-hint", plaque);

  let lastKey = "0";
  let lastCastKey = "";

  const hide = (): void => {
    if (lastKey === "0" && plaque.hidden) return;
    lastKey = "0";
    plaque.hidden = true;
  };

  return {
    hide,
    render: (activity) => {
      if (activity === null) {
        hide();
        return;
      }
      const info = describePlaygroundActivity(activity);
      const castKey = info.castIds.join(",");
      const key = `1|${info.kind}|${info.title}|${info.badge}|${info.hint}|${castKey}`;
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
      setText(titleNode, `PLAYING · ${info.title}`);
      setText(chipNode, info.badge);
      setText(hintNode, info.hint);
      plaque.hidden = false;
    },
  };
}
