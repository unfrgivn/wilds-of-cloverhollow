import { ENCORE_MODIFIER_IDS, isEncoreModifierId } from "../core/encore";
import {
  array, boolean, field, integerIn, isInteger, nonEmptyString, record, strings,
} from "./parsers";
import type {
  Critter, EncoreBossSpec, EncoreContent, EncoreModifierSpec, TreatBasket, TreatItem,
} from "../core";

export function parseTreats(
  value: unknown, file: string, critters: Record<string, Critter>,
): TreatItem[] {
  field(record(value) && array(value.treats) && value.treats.length > 0, file, "treats");
  const species = new Set(Object.values(critters).map((critter) => critter.species));
  const seen = new Set<string>();
  return value.treats.map((item, index): TreatItem => {
    const label = `treats[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(/^[a-z][a-z0-9-]*$/.test(id) && id !== "snack" && id !== "back", file, `${label}.id`);
    field(!seen.has(id), file, `${label}.id (duplicate ${id})`);
    seen.add(id);
    const price = integerIn(item, "price", 1, file, `${label}.price`);
    const energy = integerIn(item, "energy", 1, file, `${label}.energy`);
    const stamina = item.stamina === undefined ? undefined
      : integerIn(item, "stamina", 0, file, `${label}.stamina`);
    const magic = item.magic === undefined ? undefined
      : integerIn(item, "magic", 0, file, `${label}.magic`);
    const calm = integerIn(item, "calm", 1, file, `${label}.calm`);
    const favouriteCalm = integerIn(item, "favouriteCalm", calm, file, `${label}.favouriteCalm`);
    const revives = item.revives;
    field(revives === undefined || typeof revives === "boolean", file, `${label}.revives`);
    const rawFavourites = item.favourites;
    field(strings(rawFavourites) && rawFavourites.length > 0, file, `${label}.favourites`);
    const favSeen = new Set<string>();
    for (const entry of rawFavourites) {
      field(species.has(entry), file, `${label}.favourites (unknown species ${entry})`);
      field(!favSeen.has(entry), file, `${label}.favourites (duplicate species ${entry})`);
      favSeen.add(entry);
    }
    return {
      id, name: nonEmptyString(item, "name", file, `${label}.name`), price, energy,
      ...(stamina === undefined ? {} : { stamina }), ...(magic === undefined ? {} : { magic }),
      calm, favouriteCalm, ...(revives === true ? { revives: true } : {}),
      favourites: [...rawFavourites],
      description: nonEmptyString(item, "description", file, `${label}.description`),
      useLine: nonEmptyString(item, "useLine", file, `${label}.useLine`),
      favouriteLine: nonEmptyString(item, "favouriteLine", file, `${label}.favouriteLine`),
    };
  });
}

export function parseEncoreContent(
  value: unknown, file: string, critters: Record<string, Critter>,
): EncoreContent {
  field(record(value), file, "object");
  const baseCoins = integerIn(value, "baseCoins", 0, file, "baseCoins");
  const coinsPerStar = integerIn(value, "coinsPerStar", 0, file, "coinsPerStar");
  const pureHeartFeelingBonus = integerIn(value, "pureHeartFeelingBonus", 1, file,
    "pureHeartFeelingBonus");
  const rawModifiers = value.modifiers;
  field(array(rawModifiers) && rawModifiers.length === ENCORE_MODIFIER_IDS.length,
    file, "modifiers");
  const seenMod = new Set<string>();
  const modifiers: EncoreModifierSpec[] = rawModifiers.map((item, index) => {
    const label = `modifiers[${index}]`; field(record(item), file, label);
    const id = item.id; field(isEncoreModifierId(id), file, `${label}.id`);
    field(!seenMod.has(id), file, `${label}.id (duplicate ${id})`); seenMod.add(id);
    return {
      id, name: nonEmptyString(item, "name", file, `${label}.name`),
      shortLabel: nonEmptyString(item, "shortLabel", file, `${label}.shortLabel`),
      description: nonEmptyString(item, "description", file, `${label}.description`),
    };
  });
  const rawBosses = value.bosses;
  field(array(rawBosses) && rawBosses.length > 0, file, "bosses");
  const seenBoss = new Set<string>(), seenTrophy = new Set<string>();
  const bosses: EncoreBossSpec[] = rawBosses.map((item, index) => {
    const label = `bosses[${index}]`; field(record(item), file, label);
    const critterId = nonEmptyString(item, "critterId", file, `${label}.critterId`);
    field(critters[critterId] !== undefined, file, `${label}.critterId (unknown ${critterId})`);
    field(!seenBoss.has(critterId), file, `${label}.critterId (duplicate ${critterId})`);
    seenBoss.add(critterId);
    const trophyId = nonEmptyString(item, "trophyId", file, `${label}.trophyId`);
    field(/^[a-z][a-z0-9-]*$/.test(trophyId), file, `${label}.trophyId`);
    field(!seenTrophy.has(trophyId), file, `${label}.trophyId (duplicate ${trophyId})`);
    seenTrophy.add(trophyId);
    return {
      critterId, trophyId, title: nonEmptyString(item, "title", file, `${label}.title`),
      calmTitle: nonEmptyString(item, "calmTitle", file, `${label}.calmTitle`),
      region: nonEmptyString(item, "region", file, `${label}.region`),
      blurb: nonEmptyString(item, "blurb", file, `${label}.blurb`),
      encoreIntro: nonEmptyString(item, "encoreIntro", file, `${label}.encoreIntro`),
      trophyName: nonEmptyString(item, "trophyName", file, `${label}.trophyName`),
      isFinale: boolean(item, "isFinale", file, `${label}.isFinale`),
    };
  });
  return { baseCoins, coinsPerStar, pureHeartFeelingBonus, modifiers, bosses };
}

export function parseTreatBaskets(
  value: unknown, file: string, treats: readonly TreatItem[],
): TreatBasket[] {
  field(record(value), file, "object");
  if (value.baskets === undefined) return [];
  field(array(value.baskets), file, "baskets");
  const knownTreats = new Set(treats.map((item) => item.id)), seen = new Set<string>();
  return value.baskets.map((item, index): TreatBasket => {
    const label = `baskets[${index}]`; field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(/^[a-z][a-z0-9-]*$/.test(id), file, `${label}.id`);
    field(!seen.has(id), file, `${label}.id (duplicate ${id})`); seen.add(id);
    const name = nonEmptyString(item, "name", file, `${label}.name`),
      price = integerIn(item, "price", 1, file, `${label}.price`),
      snacks = integerIn(item, "snacks", 0, file, `${label}.snacks`);
    field(record(item.treats) && !Array.isArray(item.treats), file, `${label}.treats`);
    const bundled: Record<string, number> = {}; let totalTreats = 0;
    for (const [treatId, count] of Object.entries(item.treats)) {
      field(knownTreats.has(treatId), file, `${label}.treats (unknown treat ${treatId})`);
      field(isInteger(count) && count >= 1 && count <= 20, file, `${label}.treats.${treatId}`);
      bundled[treatId] = count; totalTreats += count;
    }
    field(totalTreats > 0, file, `${label}.treats (must include at least one treat)`);
    return { id, name, price, treats: bundled, snacks };
  });
}
