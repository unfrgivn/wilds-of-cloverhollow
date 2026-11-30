import type { DiscoveryCardStepView, DiscoveryCardView } from "../ui/discovery-card";
import {
  CONTROL_COPY, DISCOVERY_CATALOG, DISCOVERY_IDS, DISCOVERY_PREFS_KEY,
  type DiscoveryControlCopy, type DiscoveryEntry, type DiscoveryId,
} from "./discovery-data";
import {
  resolveDiscoveryMode, resolveDiscoverySteps, resolveWalkthroughHint,
  type DiscoveryInputContext, type DiscoveryInputMode, type DiscoveryStep,
} from "./discovery-steps";

export {
  DISCOVERY_CATALOG, DISCOVERY_IDS, DISCOVERY_PREFS_KEY,
  type DiscoveryControlCopy, type DiscoveryEntry, type DiscoveryId,
};
export {
  resolveDiscoverySteps,
  type DiscoveryInputContext, type DiscoveryInputMode, type DiscoveryStep,
};

const DISCOVERY_ID_SET: ReadonlySet<string> = new Set<string>(DISCOVERY_IDS);

export function isDiscoveryId(value: unknown): value is DiscoveryId {
  return typeof value === "string" && DISCOVERY_ID_SET.has(value);
}

/** Parses persisted seen discovery IDs safely, rejecting invalid or duplicate items. */
export function parseSeenDiscoveries(raw: string | null): DiscoveryId[] {
  if (raw === null || raw.trim().length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<DiscoveryId>();
  for (const item of parsed) {
    if (isDiscoveryId(item)) seen.add(item);
  }
  return DISCOVERY_IDS.filter((id) => seen.has(id));
}

/** Serializes seen discovery IDs in deterministic catalog order. */
export function serializeSeenDiscoveries(seen: ReadonlySet<DiscoveryId>): string {
  return JSON.stringify(DISCOVERY_IDS.filter((id) => seen.has(id)));
}

/** Resolves adaptive Keyboard / Gamepad / iOS Touch control copy for a discovery card. */
export function resolveDiscoveryControl(
  id: DiscoveryId,
  ctx: DiscoveryInputContext,
): DiscoveryControlCopy {
  const mode = resolveDiscoveryMode(ctx);
  const pair = CONTROL_COPY[id][mode];
  const dismissHint =
    mode === "touch"
      ? "Tap Got it! or outside the card to continue"
      : mode === "gamepad"
        ? "Press A or B to continue"
        : "Press Z, Enter, or Esc to continue";
  return {
    mode,
    badge: pair.badge,
    instruction: pair.instruction,
    dismissLabel: "Got it!",
    dismissHint,
  };
}

/** Builds a complete presentation view-model for a single-step or multi-step Discovery Card. */
export function buildDiscoveryCardView(
  id: DiscoveryId,
  ctx: DiscoveryInputContext,
  stepIndex = 0,
): DiscoveryCardView {
  const entry = DISCOVERY_CATALOG[id];
  const control = resolveDiscoveryControl(id, ctx);
  const steps = resolveDiscoverySteps(id, ctx);
  let step: DiscoveryCardStepView | null = null;
  let dismissLabel = control.dismissLabel;
  let dismissHint = control.dismissHint;
  let showBack = false;

  if (steps.length > 1) {
    const clamped = Math.max(0, Math.min(steps.length - 1, Math.trunc(stepIndex)));
    const active = steps[clamped];
    if (active !== undefined) {
      step = {
        index: clamped,
        total: steps.length,
        badge: active.badge,
        heading: active.heading,
        body: active.body,
        counter: `${clamped + 1} / ${steps.length}`,
        headings: steps.map((item) => item.heading),
      };
      showBack = clamped > 0;
      dismissLabel = clamped < steps.length - 1 ? "Next →" : "Got it!";
      dismissHint = resolveWalkthroughHint(control.mode, clamped, steps.length);
    }
  }

  return {
    open: true, id: entry.icon, title: entry.title, subtitle: entry.subtitle,
    description: entry.description, accent: entry.accent, tint: entry.tint,
    inputMode: control.mode, controlBadge: control.badge,
    controlInstruction: control.instruction, dismissLabel, dismissHint, step, showBack,
  };
}
