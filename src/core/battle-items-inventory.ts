import type { Battle, FeelingId, MemberVitals, State, VitalTarget, World } from "./types";
import { grantBadge, purchaseBadge } from "./badges";
import { resolveBattlePartyVitals } from "./battle-vitals";
import { applyEconomyItemTag } from "./decor";
import { encoreFeelingBonus } from "./encore";
import { addSeed, isSeedId, purchaseSeed } from "./garden";
import { nextRandom } from "./random";
import { hasBattleStatus } from "./statuses";
import { battleRosterIds, restoreFullVitals, shareAllAmount } from "./vitals";
import type { CozyWeatherMode } from "./weather";
import { battleWeatherResonance } from "./weather-effects";

export function addTreat(state: State, id: string, delta = 1): State {
  if (delta <= 0) return state;
  const nextCount = Math.min(99, (state.treats?.[id] ?? 0) + delta);
  return { ...state, treats: { ...(state.treats ?? {}), [id]: nextCount } };
}

export function consumeTreat(state: State, id: string): State {
  if ((state.treats?.[id] ?? 0) <= 0) return state;
  const remaining: Record<string, number> = {};
  for (const [key, count] of Object.entries(state.treats ?? {})) {
    const updated = key === id ? count - 1 : count;
    if (updated > 0) remaining[key] = updated;
  }
  if (Object.keys(remaining).length === 0) {
    const { treats: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, treats: remaining };
}

export function purchaseTreat(state: State, id: string, price: number): State {
  return price < 0 || state.coins < price
    ? state
    : addTreat({ ...state, coins: state.coins - price }, id, 1);
}

// One snack for `price` coins, if Fae can pay (spec 7, a `buy:` line).
export function purchaseSnack(state: State, price: number): State {
  return price < 0 || state.coins < price
    ? state
    : { ...state, coins: state.coins - price, snacks: state.snacks + 1 };
}

// A line's item tags act as it's shown (spec 7): `buy: snack <price>`, `buy-treat:`,
// `buy-badge:`, `buy-basket:`, `trade-fish:`, `buy-tickets:`, `gift:`, `feed: snack`, `trade:`.
export function applyItemTags(world: World, state: State, tags: string[]): State {
  let next = state;
  for (const raw of tags) {
    const tag = raw.trim();
    const price = /^buy:\s*snack\s+(\d+)$/.exec(tag)?.[1];
    if (price !== undefined) next = purchaseSnack(next, Number(price));
    const treat = /^buy-treat:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (treat?.[1] !== undefined && treat[2] !== undefined) {
      next = purchaseTreat(next, treat[1], Number(treat[2]));
    }
    const seedBuy = /^buy-seed:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (seedBuy?.[1] !== undefined && seedBuy[2] !== undefined && isSeedId(seedBuy[1])) {
      next = purchaseSeed(world.garden, next, seedBuy[1], Number(seedBuy[2]));
    }
    const buyBadge = /^buy-badge:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (buyBadge?.[1] !== undefined && buyBadge[2] !== undefined) {
      const id = buyBadge[1];
      const cost = Number(buyBadge[2]);
      const spec = world.badges.badges.find((item) => item.id === id);
      if (spec?.unlock.kind === "shop" && spec.unlock.price === cost) {
        next = purchaseBadge(world, next, id);
      }
    }
    next = applyEconomyItemTag(world, next, tag);
    const gift = /^gift:\s*(snack|coins)\s+(\d+)$/.exec(tag);
    if (gift?.[1] === "snack") next = { ...next, snacks: next.snacks + Number(gift[2]) };
    if (gift?.[1] === "coins") next = { ...next, coins: next.coins + Number(gift[2]) };
    const giftTreat = /^gift:\s*treat\s+([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (giftTreat?.[1] !== undefined && giftTreat[2] !== undefined) {
      next = addTreat(next, giftTreat[1], Number(giftTreat[2]));
    }
    const giftSeed = /^gift:\s*seed\s+([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    if (giftSeed?.[1] !== undefined && giftSeed[2] !== undefined && isSeedId(giftSeed[1])) {
      next = addSeed(next, giftSeed[1], Number(giftSeed[2]));
    }
    const giftBadge = /^gift:\s*badge\s+([a-z][a-z0-9-]*)$/.exec(tag);
    if (giftBadge?.[1] !== undefined) next = grantBadge(world, next, giftBadge[1]);
    const fed = /^feed:\s*snack\s+(\d+)$/.exec(tag)?.[1];
    if (fed !== undefined) next = { ...next, snacks: Math.max(0, next.snacks - Number(fed)) };
    if (/^heal:\s*full$/.test(tag)) next = restoreFullVitals(next);
    const trade = /^trade:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
    const prize = trade?.[1];
    const tickets = Number(trade?.[2]);
    if (prize !== undefined && next.tickets >= tickets && !next.prizes.includes(prize)) {
      next = { ...next, tickets: next.tickets - tickets, prizes: [...next.prizes, prize] };
    }
  }
  return next;
}

export function battleMessage(battle: Battle, text: string, phase: Battle["phase"]): Battle {
  return { ...battle, phase, message: text, revealed: 0, phaseTicks: 0 };
}

export function moveOn(battle: Battle, text: string, phase: Battle["phase"]): Battle {
  return { ...battleMessage(battle, text, phase), check: null, lastGrade: null };
}

export function restTurn(rest: Battle["rest"]): Battle["rest"] {
  return Object.fromEntries(
    Object.entries(rest).flatMap(([id, turns]) => (turns > 1 ? [[id, turns - 1]] : [])),
  );
}

export function buildVitalRestorePatches(
  world: World, state: State, battle: Battle, target: VitalTarget,
  lifeGain: number, energyGain: number, magicGain: number, allowRevive = false,
): Record<string, Partial<MemberVitals>> {
  const vitals = resolveBattlePartyVitals(world, state, battle);
  const targets = target === "all" ? battleRosterIds(world, state) : [target];
  const dLife = target === "all" ? shareAllAmount(lifeGain) : lifeGain;
  const dEnergy = target === "all" ? shareAllAmount(energyGain) : energyGain;
  const dMagic = target === "all" ? shareAllAmount(magicGain) : magicGain;
  const patches: Record<string, Partial<MemberVitals>> = {};
  for (const id of targets) {
    const cur = vitals[id];
    if (cur !== undefined && (allowRevive || cur.life > 0)) {
      patches[id] = {
        life: cur.life + dLife,
        energy: cur.energy + dEnergy,
        magic: cur.magic + dMagic,
      };
    }
  }
  return patches;
}

export function rollTreatSaver(state: State, chance: number): { state: State; saved: boolean } {
  if (chance <= 0) return { state, saved: false };
  const [roll, rolled] = nextRandom(state);
  return { state: rolled, saved: roll < chance };
}

export function snackFeelingGain(
  world: World, state: State, battle: Battle, answered: boolean,
  feelingId: FeelingId | null, weatherMode: CozyWeatherMode,
): number {
  if (!answered) return 0;
  const base = encoreFeelingBonus(world, battle);
  const weather = battleWeatherResonance(
    state.area, state.tick, weatherMode, feelingId,
  ).feelingBonus;
  return (hasBattleStatus(battle.statuses, "giddy") ? base * 2 : base) + weather;
}
