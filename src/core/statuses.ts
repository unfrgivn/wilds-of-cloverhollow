export { widenCheckSpec } from "./statuses-checks";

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
