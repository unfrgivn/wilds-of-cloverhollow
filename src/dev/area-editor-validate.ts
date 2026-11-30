import {
  orderPartyContent,
  partySlots,
  type Area,
  type Point,
  type World,
} from "../core";
import {
  areaConnectionErrors,
  collectStoryKnots,
  navigationQualityErrors,
  portalGraphErrors,
  portalGraphSummary,
  solidOf,
  type PortalLinkRef,
  type Scenario,
} from "../content/area-checks";

export type SpawnPartySlotStatus = {
  memberId: string;
  name: string;
  slot: Point | undefined;
};

export type AreaValidationReport = {
  areaId: string;
  errors: string[];
  facingWarnings: string[];
  partySlotsBySpawn: Record<string, SpawnPartySlotStatus[]>;
  incomingBySpawn: Record<string, PortalLinkRef[]>;
  storyKnots: readonly string[];
};

function closedScenario(area: Area): Scenario {
  return {
    flags: new Set((area.crossings ?? []).map((crossing) => crossing.opens)),
    open: new Set(),
  };
}

/** Computes live party heel-slot placements for every spawn in `area`. */
export function computeSpawnPartySlots(
  world: Pick<World, "tunables" | "party">,
  area: Area,
): Record<string, SpawnPartySlotStatus[]> {
  const roster = orderPartyContent(Object.values(world.party));
  const scenery: Area = { ...area, blockers: solidOf(area, closedScenario(area)) };
  const result: Record<string, SpawnPartySlotStatus[]> = {};

  for (const [spawnId, spawn] of Object.entries(area.spawns)) {
    const computed = partySlots(scenery, spawn, world.tunables.follow, roster);
    const byId = new Map<string, Point | undefined>(
      computed.map((entry) => [entry.id, entry.slot]),
    );
    result[spawnId] = roster.map((member) => ({
      memberId: member.id,
      name: member.name,
      slot: byId.get(member.id),
    }));
  }
  return result;
}

function incomingTriggerPrefixes(areas: Record<string, Area>, areaId: string): string[] {
  const prefixes: string[] = [];
  for (const other of Object.values(areas)) {
    if (other.id === areaId) continue;
    for (const trigger of other.triggers) {
      if (trigger.target.area !== areaId) continue;
      prefixes.push(`${other.id}: trigger ${trigger.id} `);
      prefixes.push(`${other.id}: trigger "${trigger.id}"`);
    }
  }
  return prefixes;
}

function isRelevantError(error: string, areaId: string, prefixes: readonly string[]): boolean {
  if (error.startsWith(`${areaId}:`)) return true;
  if (error.includes(`-> ${areaId}.`)) return true;
  return prefixes.some((prefix) => error.startsWith(prefix));
}

function customKnotErrors(area: Area, knots: ReadonlySet<string>): string[] {
  const errors: string[] = [];
  for (const trigger of area.triggers) {
    if (trigger.requires !== undefined && !knots.has(trigger.requires.knot)) {
      errors.push(
        `${area.id}: trigger "${trigger.id}" requires missing knot "${trigger.requires.knot}"`,
      );
    }
    if (trigger.requiresAfterBoss !== undefined && !knots.has(trigger.requiresAfterBoss.knot)) {
      errors.push(
        `${area.id}: trigger "${trigger.id}" requiresAfterBoss missing knot ` +
          `"${trigger.requiresAfterBoss.knot}"`,
      );
    }
  }
  for (const item of area.interactables) {
    if (!knots.has(item.knot)) {
      errors.push(`${area.id}: interactable "${item.id}" references missing knot "${item.knot}"`);
    }
  }
  return errors;
}

/**
 * Validates an edited area against the full world using the canonical content checkers,
 * computes live party heel-slot previews for every spawn, and indexes incoming portals.
 */
export function validateEditedArea(
  world: World,
  areaId: string,
  editedArea: Area,
  storyKnots?: ReadonlySet<string>,
): AreaValidationReport {
  const areas: Record<string, Area> = { ...world.areas, [areaId]: editedArea };
  const resolvedKnots = storyKnots ?? collectStoryKnots(world.story);
  const prefixes = incomingTriggerPrefixes(areas, areaId);

  const rawErrors = [
    ...areaConnectionErrors(areas, world.tunables, world.critters, world.party),
    ...navigationQualityErrors({ [areaId]: editedArea }, world.tunables),
    ...portalGraphErrors(areas, world.story),
    ...(storyKnots === undefined ? [] : customKnotErrors(editedArea, storyKnots)),
  ];

  const seen = new Set<string>();
  const errors: string[] = [];
  for (const err of rawErrors) {
    if (!isRelevantError(err, areaId, prefixes) || seen.has(err)) continue;
    seen.add(err);
    errors.push(err);
  }

  const summary = portalGraphSummary(areas);
  const incomingBySpawn: Record<string, PortalLinkRef[]> = {};
  for (const spawnId of Object.keys(editedArea.spawns)) {
    incomingBySpawn[spawnId] = summary.incomingBySpawn[`${areaId}.${spawnId}`] ?? [];
  }
  const facingWarnings = summary.facingWarnings.filter((line) => line.startsWith(`${areaId}.`));

  return {
    areaId,
    errors,
    facingWarnings,
    partySlotsBySpawn: computeSpawnPartySlots(world, editedArea),
    incomingBySpawn,
    storyKnots: [...resolvedKnots].sort(),
  };
}
