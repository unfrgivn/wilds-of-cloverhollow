import type { CheckSpec } from "./types";

export type BattleStatusId =
  | "sleepy"
  | "tangled"
  | "bubbled"
  | "giddy"
  | "distracted";

export type BattleStatusTarget = "critter" | "party";

export type BattleStatuses = Partial<Record<BattleStatusId, number>>;

export type BattleStatusSpec = {
  id: BattleStatusId;
  label: string;
  target: BattleStatusTarget;
  accent: string;
  description: string;
};

export type BattleStatusEntry = BattleStatusSpec & { turns: number };

export const DISTRACTED_WINDOW_BONUS = 0.2;
export const TANGLED_DEFENSE_WINDOW_BONUS = 0.2;

export const BATTLE_STATUS_ORDER: readonly BattleStatusId[] = [
  "sleepy",
  "tangled",
  "bubbled",
  "giddy",
  "distracted",
];

export const BATTLE_STATUS_SPECS: Record<BattleStatusId, BattleStatusSpec> = {
  sleepy: {
    id: "sleepy",
    label: "Sleepy",
    target: "critter",
    accent: "#b89ce8",
    description: "Critter bursts deal 1 less leaf of damage.",
  },
  tangled: {
    id: "tangled",
    label: "Tangled",
    target: "critter",
    accent: "#f08c7a",
    description: "Skips burst at 2+ turns; softens burst & boosts dodge odds.",
  },
  bubbled: {
    id: "bubbled",
    label: "Bubbled",
    target: "party",
    accent: "#7ecce6",
    description: "Cozy bubble blocks 1 leaf of burst damage, then pops.",
  },
  giddy: {
    id: "giddy",
    label: "Giddy",
    target: "party",
    accent: "#ec84a8",
    description: "Feeling matches give double bonus Calm.",
  },
  distracted: {
    id: "distracted",
    label: "Distracted",
    target: "critter",
    accent: "#f4cd56",
    description: "Boosts Great-hit & dodge odds while lowering miss chance.",
  },
};

export function isBattleStatusId(value: string): value is BattleStatusId {
  return BATTLE_STATUS_ORDER.some((id) => id === value);
}

function normalizeStatuses(
  statuses: BattleStatuses | undefined,
): BattleStatuses | undefined {
  if (statuses === undefined) return undefined;
  const next: BattleStatuses = {};
  let count = 0;
  for (const id of BATTLE_STATUS_ORDER) {
    const raw = statuses[id];
    if (raw === undefined || !Number.isFinite(raw)) continue;
    const turns = Math.floor(raw);
    if (turns > 0) {
      next[id] = turns;
      count += 1;
    }
  }
  return count > 0 ? next : undefined;
}

export function applyBattleStatus(
  statuses: BattleStatuses | undefined,
  id: BattleStatusId,
  turns: number,
): BattleStatuses | undefined {
  if (!Number.isFinite(turns) || Math.floor(turns) <= 0) {
    return normalizeStatuses(statuses);
  }
  const clean = normalizeStatuses(statuses) ?? {};
  const added = Math.floor(turns);
  const existing = clean[id] ?? 0;
  return { ...clean, [id]: Math.max(existing, added) };
}

export function removeBattleStatus(
  statuses: BattleStatuses | undefined,
  id: BattleStatusId,
): BattleStatuses | undefined {
  if (statuses === undefined) return undefined;
  const next: BattleStatuses = {};
  let count = 0;
  for (const key of BATTLE_STATUS_ORDER) {
    if (key === id) continue;
    const raw = statuses[key];
    if (raw === undefined || !Number.isFinite(raw)) continue;
    const turns = Math.floor(raw);
    if (turns > 0) {
      next[key] = turns;
      count += 1;
    }
  }
  return count > 0 ? next : undefined;
}

export function decayBattleStatuses(
  statuses: BattleStatuses | undefined,
): BattleStatuses | undefined {
  if (statuses === undefined) return undefined;
  const next: BattleStatuses = {};
  let count = 0;
  for (const id of BATTLE_STATUS_ORDER) {
    const raw = statuses[id];
    if (raw === undefined || !Number.isFinite(raw)) continue;
    const remaining = Math.floor(raw) - 1;
    if (remaining > 0) {
      next[id] = remaining;
      count += 1;
    }
  }
  return count > 0 ? next : undefined;
}

export function hasBattleStatus(
  statuses: BattleStatuses | undefined,
  id: BattleStatusId,
): boolean {
  return statusTurns(statuses, id) > 0;
}

export function statusTurns(
  statuses: BattleStatuses | undefined,
  id: BattleStatusId,
): number {
  const raw = statuses?.[id];
  if (raw === undefined || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.floor(raw));
}

export function activeBattleStatuses(
  statuses: BattleStatuses | undefined,
): BattleStatusEntry[] {
  if (statuses === undefined) return [];
  const entries: BattleStatusEntry[] = [];
  for (const id of BATTLE_STATUS_ORDER) {
    const turns = statusTurns(statuses, id);
    if (turns > 0) entries.push({ ...BATTLE_STATUS_SPECS[id], turns });
  }
  return entries;
}

/** Keeps only statuses targeting `target` (`"party"` or `"critter"`), or `undefined` if empty. */
export function filterStatusesByTarget(
  statuses: BattleStatuses | undefined,
  target: BattleStatusTarget,
): BattleStatuses | undefined {
  if (statuses === undefined) return undefined;
  const next: BattleStatuses = {};
  let count = 0;
  for (const id of BATTLE_STATUS_ORDER) {
    if (BATTLE_STATUS_SPECS[id].target !== target) continue;
    const turns = statusTurns(statuses, id);
    if (turns > 0) {
      next[id] = turns;
      count += 1;
    }
  }
  return count > 0 ? next : undefined;
}

/** Merges party-targeted and critter-targeted status maps into one canonical status map. */
export function mergeBattleStatuses(
  party: BattleStatuses | undefined,
  critter: BattleStatuses | undefined,
): BattleStatuses | undefined {
  if (party === undefined && critter === undefined) return undefined;
  const next: BattleStatuses = {};
  let count = 0;
  for (const id of BATTLE_STATUS_ORDER) {
    const source = BATTLE_STATUS_SPECS[id].target === "party" ? party : critter;
    const turns = statusTurns(source, id);
    if (turns > 0) {
      next[id] = turns;
      count += 1;
    }
  }
  return count > 0 ? next : undefined;
}

/**
 * Widens any battle check spec by fractional great/good bonuses while keeping
 * every timing invariant valid. Returns `spec` unchanged when both bonuses are
 * zero or less.
 */
export function widenCheckSpec(
  spec: CheckSpec,
  greatBonus: number,
  goodBonus: number,
): CheckSpec {
  if (greatBonus <= 0 && goodBonus <= 0) return spec;
  const greatScale = Math.max(0, greatBonus);
  const goodScale = Math.max(0, goodBonus);
  const scale = Math.max(greatScale, goodScale);

  if (spec.kind === "ring") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.ticks - 1 - spec.targetTick),
    );
    const greatWindow = greatScale > 0
      ? Math.min(
          maxWin,
          Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * (1 + greatScale))),
        )
      : spec.greatWindow;
    const goodWindow = goodScale > 0
      ? Math.min(
          maxWin,
          Math.max(
            greatWindow,
            spec.goodWindow + 1,
            Math.round(spec.goodWindow * (1 + goodScale)),
          ),
        )
      : Math.min(maxWin, Math.max(greatWindow, spec.goodWindow));
    return { ...spec, greatWindow, goodWindow };
  }

  if (spec.kind === "charge") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.maxTicks - 1 - spec.targetTick),
    );
    const greatWindow = greatScale > 0
      ? Math.min(
          maxWin,
          Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * (1 + greatScale))),
        )
      : spec.greatWindow;
    const goodWindow = goodScale > 0
      ? Math.min(
          maxWin,
          Math.max(
            greatWindow,
            spec.goodWindow + 1,
            Math.round(spec.goodWindow * (1 + goodScale)),
          ),
        )
      : Math.min(maxWin, Math.max(greatWindow, spec.goodWindow));
    return { ...spec, greatWindow, goodWindow };
  }

  if (spec.kind === "chain") {
    let minGap = Infinity;
    for (let index = 1; index < spec.arrivals.length; index += 1) {
      const previous = spec.arrivals[index - 1];
      const current = spec.arrivals[index];
      if (previous !== undefined && current !== undefined) {
        minGap = Math.min(minGap, current - previous);
      }
    }
    const maxHit = minGap === Infinity
      ? Math.max(spec.hitWindow + 1, Math.round(spec.hitWindow * (1 + scale)) + 1)
      : Math.max(spec.hitWindow, Math.floor((minGap - 2) / 2));
    const hitWindow = Math.min(
      maxHit,
      Math.max(spec.hitWindow + 1, Math.round(spec.hitWindow * (1 + scale))),
    );
    return { ...spec, arrivals: [...spec.arrivals], hitWindow };
  }

  if (spec.kind === "catch") {
    const factor = Math.min(0.4, scale * 0.5);
    const travelTicks = Math.max(
      spec.travelTicks + 1,
      Math.round(spec.travelTicks * (1 + factor)),
    );
    const shift = travelTicks - spec.travelTicks;
    const extraGap = Math.max(1, Math.round(scale * 6));
    const arrivals: number[] = [];
    spec.arrivals.forEach((arrival, index) => {
      if (index === 0) {
        arrivals.push(Math.max(travelTicks, arrival + shift));
      } else {
        const prevOrig = spec.arrivals[index - 1] ?? arrival;
        const prevNew = arrivals[index - 1] ?? travelTicks;
        arrivals.push(prevNew + (arrival - prevOrig) + extraGap);
      }
    });
    return { ...spec, travelTicks, arrivals, toys: [...spec.toys] };
  }

  if (spec.kind === "lean") {
    const steerBoost = Math.max(1, Math.round(scale * 3));
    const springBoost = Math.max(1, Math.round(scale * 2));
    const forceDrop = scale >= 0.2 ? 1 : 0;
    return {
      ...spec,
      starts: [...spec.starts],
      forces: spec.forces.map((force) => Math.max(1, force - forceDrop)),
      steer: spec.steer + steerBoost,
      spring: spec.spring + springBoost,
    };
  }

  if (spec.kind === "peekaboo") {
    const reduction = Math.min(0.35, scale * 0.45);
    const goal = Math.max(1, Math.min(spec.goal, Math.round(spec.goal * (1 - reduction))));
    const warningTicks = Math.min(28, spec.warningTicks + Math.max(1, Math.round(scale * 8)));
    const graceTicks = Math.min(10, spec.graceTicks + Math.max(1, Math.round(scale * 6)));
    return {
      ...spec,
      goal,
      warningTicks,
      graceTicks,
      peeks: spec.peeks.map((peek) => ({ ...peek })),
    };
  }

  if (spec.kind === "echo") {
    return {
      ...spec,
      demoTicks: spec.demoTicks + Math.max(1, Math.round(scale * 6)),
      inputTicks: spec.inputTicks + Math.max(6, Math.round(spec.inputTicks * scale * 0.5)),
    };
  }

  if (spec.kind === "which-one") {
    return {
      ...spec,
      showTicks: spec.showTicks + Math.max(2, Math.round(scale * 12)),
      swapTicks: spec.swapTicks + Math.max(2, Math.round(scale * 12)),
      pickTicks: spec.pickTicks + Math.max(10, Math.round(spec.pickTicks * scale * 0.5)),
    };
  }

  if (spec.kind === "whack") {
    return {
      ...spec,
      stayTicks: spec.stayTicks + Math.max(2, Math.round(spec.stayTicks * scale * 0.5)),
      gapTicks: spec.gapTicks + Math.max(1, Math.round(scale * 6)),
    };
  }

  if (spec.kind === "spin-snag") {
    const maxWin = Math.max(
      1,
      Math.min(spec.targetTick - 1, spec.snagTicks - 1 - spec.targetTick),
    );
    const greatWindow = greatScale > 0
      ? Math.min(
          maxWin,
          Math.max(spec.greatWindow + 1, Math.round(spec.greatWindow * (1 + greatScale))),
        )
      : spec.greatWindow;
    const goodWindow = goodScale > 0
      ? Math.min(
          maxWin,
          Math.max(
            greatWindow,
            spec.goodWindow + 1,
            Math.round(spec.goodWindow * (1 + goodScale)),
          ),
        )
      : Math.min(maxWin, Math.max(greatWindow, spec.goodWindow));
    return {
      ...spec,
      spinTicks: spec.spinTicks + Math.max(6, Math.round(spec.spinTicks * scale * 0.4)),
      greatWindow,
      goodWindow,
    };
  }

  // Trace: preserve segment >= 2 * reachRadius and dryTicks <= 180.
  let minSegment = Infinity;
  for (const path of spec.paths) {
    for (let index = 1; index < path.points.length; index += 1) {
      const prev = path.points[index - 1];
      const curr = path.points[index];
      if (prev === undefined || curr === undefined) continue;
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      minSegment = Math.min(minSegment, Math.sqrt(dx * dx + dy * dy));
    }
  }
  const maxReach = minSegment === Infinity ? spec.reachRadius * 2 : Math.floor(minSegment / 2);
  const reachRadius = Math.max(
    spec.reachRadius,
    Math.min(maxReach, Math.round(spec.reachRadius * (1 + scale * 0.5))),
  );
  const brushSpeed = Math.max(
    spec.brushSpeed,
    Math.round(spec.brushSpeed * (1 + scale * 0.4)),
  );
  const dryTicks = Math.min(
    180,
    Math.max(spec.dryTicks, Math.round(spec.dryTicks * (1 + scale * 0.5))),
  );
  return {
    ...spec,
    reachRadius,
    brushSpeed,
    dryTicks,
    paths: spec.paths.map((item) => ({ ...item, points: [...item.points] })),
  };
}
