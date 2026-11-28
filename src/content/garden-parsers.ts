import {
  GARDEN_BED_COUNT,
  SEED_IDS,
  isBloomId,
  isSeedId,
  type CraftedSnackSpec,
  type GardenContent,
  type GardenSeedSpec,
  type ToolUpgradeSpec,
} from "../core/garden";
import { isToolId } from "../core/workbench";
import type { Critter, TreatItem } from "../core/types";
import {
  array,
  field,
  integerIn,
  nonEmptyString,
  record,
  strings,
} from "./parsers";

function parseBloomCosts(
  value: unknown,
  file: string,
  label: string,
): Record<string, number> {
  field(record(value), file, label);
  const out: Record<string, number> = {};
  const entries = Object.entries(value);
  field(entries.length > 0, file, `${label} (must require at least one bloom)`);
  for (const [id, rawCount] of entries) {
    field(isBloomId(id), file, `${label}.${id} (unknown bloom id)`);
    field(
      typeof rawCount === "number" && Number.isInteger(rawCount) && rawCount >= 1 && rawCount <= 99,
      file,
      `${label}.${id}`,
    );
    out[id] = rawCount;
  }
  return out;
}

export function parseGardenContent(
  value: unknown,
  file: string,
  critters: Record<string, Critter>,
  treats: readonly TreatItem[],
): GardenContent {
  field(record(value), file, "object");
  const bedCount = integerIn(value, "bedCount", GARDEN_BED_COUNT, file, "bedCount");
  field(bedCount === GARDEN_BED_COUNT, file, "bedCount (must be 4)");

  const treatIds = new Set(treats.map((item) => item.id));
  const species = new Set(Object.values(critters).map((c) => c.species));

  field(
    array(value.seeds) && value.seeds.length === SEED_IDS.length,
    file,
    "seeds",
  );
  const seenSeeds = new Set<string>();
  const seeds: GardenSeedSpec[] = value.seeds.map((item, index) => {
    const label = `seeds[${index}]`;
    field(record(item), file, label);
    const id = item.id;
    field(isSeedId(id), file, `${label}.id`);
    field(!seenSeeds.has(id), file, `${label}.id (duplicate ${id})`);
    seenSeeds.add(id);
    const bloomId = item.bloomId;
    field(isBloomId(bloomId), file, `${label}.bloomId`);
    const bonusTreatId = item.bonusTreatId;
    field(
      bonusTreatId === null || (typeof bonusTreatId === "string" && treatIds.has(bonusTreatId)),
      file,
      `${label}.bonusTreatId`,
    );
    const accent = nonEmptyString(item, "accent", file, `${label}.accent`);
    field(/^#[0-9a-fA-F]{6}$/.test(accent), file, `${label}.accent`);
    return {
      id,
      name: nonEmptyString(item, "name", file, `${label}.name`),
      biome: nonEmptyString(item, "biome", file, `${label}.biome`),
      price: integerIn(item, "price", 1, file, `${label}.price`),
      calmsToBloom: integerIn(item, "calmsToBloom", 1, file, `${label}.calmsToBloom`),
      bloomId,
      bloomName: nonEmptyString(item, "bloomName", file, `${label}.bloomName`),
      harvestYield: integerIn(item, "harvestYield", 1, file, `${label}.harvestYield`),
      bonusTreatId,
      bonusSnacks: integerIn(item, "bonusSnacks", 0, file, `${label}.bonusSnacks`),
      accent,
      description: nonEmptyString(item, "description", file, `${label}.description`),
    };
  });

  field(array(value.snacks) && value.snacks.length > 0, file, "snacks");
  const seenSnacks = new Set<string>();
  const snacks: CraftedSnackSpec[] = value.snacks.map((item, index) => {
    const label = `snacks[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(
      /^[a-z][a-z0-9-]*$/.test(id) &&
        id !== "snack" &&
        id !== "back" &&
        !treatIds.has(id) &&
        !seenSnacks.has(id),
      file,
      `${label}.id`,
    );
    seenSnacks.add(id);
    const calm = integerIn(item, "calm", 1, file, `${label}.calm`);
    const favouriteCalm = integerIn(item, "favouriteCalm", calm, file, `${label}.favouriteCalm`);
    const rawFavs = item.favourites;
    field(strings(rawFavs) && rawFavs.length > 0, file, `${label}.favourites`);
    const favSeen = new Set<string>();
    for (const entry of rawFavs) {
      field(species.has(entry), file, `${label}.favourites (unknown ${entry})`);
      field(!favSeen.has(entry), file, `${label}.favourites (duplicate ${entry})`);
      favSeen.add(entry);
    }
    return {
      id,
      name: nonEmptyString(item, "name", file, `${label}.name`),
      price: integerIn(item, "price", 1, file, `${label}.price`),
      coins: integerIn(item, "coins", 0, file, `${label}.coins`),
      scraps: integerIn(item, "scraps", 0, file, `${label}.scraps`),
      blooms: parseBloomCosts(item.blooms, file, `${label}.blooms`),
      energy: integerIn(item, "energy", 1, file, `${label}.energy`),
      calm,
      favouriteCalm,
      sparkleBonus: integerIn(item, "sparkleBonus", 0, file, `${label}.sparkleBonus`),
      favourites: [...rawFavs],
      description: nonEmptyString(item, "description", file, `${label}.description`),
      useLine: nonEmptyString(item, "useLine", file, `${label}.useLine`),
      favouriteLine: nonEmptyString(item, "favouriteLine", file, `${label}.favouriteLine`),
    };
  });

  field(array(value.upgrades) && value.upgrades.length === 6, file, "upgrades");
  const seenUpgrades = new Set<string>();
  const upgrades: ToolUpgradeSpec[] = value.upgrades.map((item, index) => {
    const label = `upgrades[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(!seenUpgrades.has(id), file, `${label}.id`);
    seenUpgrades.add(id);
    const tool = item.tool;
    field(isToolId(tool), file, `${label}.tool`);
    const tier = item.tier;
    field(tier === 2 || tier === 3, file, `${label}.tier`);
    return {
      id,
      tool,
      tier,
      name: nonEmptyString(item, "name", file, `${label}.name`),
      coins: integerIn(item, "coins", 0, file, `${label}.coins`),
      scraps: integerIn(item, "scraps", 0, file, `${label}.scraps`),
      blooms: parseBloomCosts(item.blooms, file, `${label}.blooms`),
      summary: nonEmptyString(item, "summary", file, `${label}.summary`),
      flavor: nonEmptyString(item, "flavor", file, `${label}.flavor`),
    };
  });

  return { bedCount, seeds, snacks, upgrades };
}
