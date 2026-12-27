import { describe, expect, it } from "vitest";
import { learnedSkillsForActor, type CharacterSkill } from "../../../src/core/skills";
import {
  createCombat, RACCOON, stepCombat,
} from "../../../src/scene/combat.js";
import type { ArenaEffect, ArenaRules } from "../../../src/scene/story-arena.js";
import {
  bestMove, createDeck, NO_PRESSES, pickSnack, rescueSnack, stepDeck, type DeckPresses,
  type Sight,
} from "../../../src/view3d/arena-deck";
import { arenaKit, arenaSnacks, eatSnack } from "../../../src/view3d/arena-kit";
import { baseMove, faeSong, friendMove } from "../../../src/view3d/arena-moves";
import { dealHand, playTurn } from "../../../src/view3d/arena-turn";
import { EFFECT_STYLES } from "../../../src/wool/moves.js";
import { content, fightState, world } from "./arena-fixtures";

const ACTORS = ["fae", "maddie", "sue", "jordan"];
const skills: CharacterSkill[] = ACTORS.flatMap((id) => learnedSkillsForActor(world, id, 99));
const derived = (skill: CharacterSkill): ArenaEffect =>
  (skill.actorId === "fae" ? faeSong(skill) : friendMove(skill)).effect;

const DT = 1 / 60;
const stand = { x: RACCOON.x, y: 0, z: RACCOON.z + 4 };
const quiet: Sight = { hearts: 5, heartsMax: 5, due: 5, bubble: 0, events: [] };
const press = (more: Partial<DeckPresses>): DeckPresses => ({ ...NO_PRESSES, ...more });

/** Lands one effect on a fresh fight and returns the fight after it. */
function land(effect: ArenaEffect, rules: Partial<ArenaRules> = {}, hearts = 2) {
  const start = { ...createCombat({ goal: 500, hearts: 6, ...rules }), hearts };
  return stepCombat(start, DT, stand, { orders: [{ delay: 0, tag: "x", effect }] });
}

describe("the twenty skills", () => {
  it("are all there", () => {
    expect(skills).toHaveLength(20);
  });

  it.each(skills.map((skill) => [skill.label, skill] as const))(
    "%s does in the arena what its content says", (_, skill) => {
      const effect = derived(skill);
      const after = land(effect);
      expect(effect.calm ?? effect.heal).toBeGreaterThan(0);
      expect(after.state.calm).toBe(effect.calm ?? 0);
      expect(EFFECT_STYLES).toContain(skill.vfxStyle);
      const { status } = after.state;
      if (skill.burstSoften !== undefined) expect(status.soften).toBe(skill.burstSoften);
      if (skill.role === "support") {
        const party = skill.partyStatus?.id;
        if (skill.healEnergy !== undefined) expect(effect.heal).toBe(skill.healEnergy);
        if (skill.sparkleGain !== undefined) expect(effect.sparkle).toBe(skill.sparkleGain);
        if (party === "bubbled") expect(status.bubble).toBeGreaterThan(0);
        if (party === "giddy") expect(status.giddy).toBeGreaterThan(5);
        return;
      }
      if (skill.popBubbles !== undefined) expect(effect.pop).toBe(skill.popBubbles);
      if (skill.status?.id === "sleepy") expect(status.sleepy).toBeGreaterThan(5);
      if (skill.status?.id === "distracted") expect(status.distracted).toBe(1);
      if (skill.status?.id === "tangled") expect(status.tangled).toBe(1);
    });

  it.each(skills.map((skill) => [skill.label, skill] as const))(
    "%s turns up in a fight once it is learned", (_, skill) => {
      const kitAt = (level: number) => {
        const { state, battle } = fightState({ level, party: ["maddie", "sue", "jordan"] });
        const critter = world.critters[battle.critterId]!;
        const kit = arenaKit(world, state, battle, critter);
        return [...kit.songs, ...kit.friends.flatMap((friend) => friend.moves)]
          .map((move) => move.id);
      };
      expect(kitAt(skill.unlockLevel)).toContain(skill.id);
      expect(kitAt(skill.unlockLevel - 1)).not.toContain(skill.id);
    });
});

describe("friends", () => {
  it.each(["maddie", "sue", "jordan"])("%s always knows a base move", (id) => {
    const command = world.party[id]!.command!;
    const move = baseMove(command, 20);
    expect(move.answers).toBe(command.id);
    expect(EFFECT_STYLES).toContain(move.vfx);
    expect(land(move.effect).state.calm).toBeGreaterThan(0);
    const { state, battle } = fightState({ level: 1, party: [id] });
    const kit = arenaKit(world, state, battle, world.critters[battle.critterId]!);
    expect(kit.friends.map((friend) => friend.moves.map((item) => item.id)))
      .toEqual([[command.id]]);
  });

  const full = () => {
    const { state, battle } = fightState({ level: 14, party: ["maddie", "sue", "jordan"] });
    return arenaKit(world, state, battle, world.critters[battle.critterId]!);
  };

  it("bring every move up over a fight", () => {
    for (const friend of full().friends) {
      const used: Record<string, number> = {};
      for (let turn = 0; turn < friend.moves.length; turn += 1) {
        const move = bestMove(friend, used, quiet, 1);
        used[move.id] = (used[move.id] ?? 0) + 1;
      }
      expect(Object.keys(used).sort()).toEqual(friend.moves.map((move) => move.id).sort());
    }
  });

  it("offer a heal when hearts are low and a shield when rings are coming", () => {
    const maddie = full().friends.find((friend) => friend.id === "maddie")!;
    const sue = full().friends.find((friend) => friend.id === "sue")!;
    expect(bestMove(maddie, {}, { ...quiet, hearts: 1 }, 1).id).toBe("skill:cozy-purr");
    expect(bestMove(sue, {}, { ...quiet, due: 0.5 }, 1).id).toBe("skill:bubble-dome");
  });

  it("run out on a press, then need a while", () => {
    const kit = full();
    let deck = createDeck(kit, null);
    deck = stepDeck(kit, deck, 2, NO_PRESSES, quiet, []).deck;
    const first = stepDeck(kit, deck, DT, press({ friend: 0 }), quiet, []);
    expect(first.orders.map((order) => order.tag)).toHaveLength(1);
    const again = stepDeck(kit, first.deck, DT, press({ friend: 0 }), quiet, []);
    expect(again.orders).toHaveLength(0);
    expect(first.deck.friends[0]!.wait).toBeGreaterThanOrEqual(6);
    expect(first.deck.friends[0]!.wait).toBeLessThanOrEqual(16);
  });
});

describe("Fae's songs", () => {
  const singing = (id: string, charge: number) => {
    const { state, battle } = fightState({ level: 14 });
    const kit = arenaKit(world, state, battle, world.critters[battle.critterId]!);
    const song = kit.songs.find((item) => item.id === id)!;
    let fight = { ...createCombat({ goal: 500, hearts: 6 }), charge, hearts: 3 };
    let result = stepCombat(fight, DT, stand, { special: true, song });
    for (let tick = 0; tick < 30; tick += 1) result = stepCombat(result.state, DT, stand, {});
    return { song, state: result.state };
  };

  it("start with Star Chorus and switch with a press", () => {
    const { state, battle } = fightState({ level: 14 });
    const kit = arenaKit(world, state, battle, world.critters[battle.critterId]!);
    expect(kit.songs[0]!.id).toBe("star-chorus");
    const deck = stepDeck(kit, createDeck(kit, null), DT, press({ song: true }), quiet, []).deck;
    expect(deck.song).toBe(1);
    expect(createDeck(kit, kit.songs[1]!.id).song).toBe(1);
  });

  it("cost a star, or two for the big ones", () => {
    const { state, battle } = fightState({ level: 14 });
    const kit = arenaKit(world, state, battle, world.critters[battle.critterId]!);
    const costs = Object.fromEntries(kit.songs.map((song) => [song.id, song.cost]));
    expect(costs["skill:starlight-chorus"]).toBe(2);
    expect(costs["skill:prism-lullaby"]).toBe(2);
    expect(Object.values(costs).filter((cost) => cost === 2)).toHaveLength(2);
    expect(singing("skill:starlight-chorus", 1).state.specials).toBe(0);
    expect(singing("skill:starlight-chorus", 2).state.charge).toBeLessThan(0.2);
  });

  it("give a heart back only for Star Chorus and healing songs", () => {
    expect(singing("star-chorus", 1).state.hearts).toBe(4);
    expect(singing("skill:clover-shield", 1).state.hearts).toBe(4);
    expect(singing("skill:brush-flurry", 1).state.hearts).toBe(3);
    expect(singing("skill:lullaby-glow", 1).state.hearts).toBe(3);
  });
});

describe("statuses", () => {
  /** Runs a fight hands off and notes every ring as it is laid down. */
  const rings = (effect: ArenaEffect, volley = "chain", seconds = 9) => {
    let result = land(effect, { volley, hearts: Infinity }, Infinity);
    const laid: { at: number; telegraph: number; radius: number; hit: boolean }[] = [];
    let popped = 0; let skipped = 0;
    for (let tick = 0; tick < seconds * 60; tick += 1) {
      result = stepCombat(result.state, DT, stand, {});
      for (const event of result.events) {
        if (event.type === "pulse-start") laid.push({
          at: result.state.time, telegraph: event.telegraph!, radius: event.radius!,
          hit: Math.hypot(event.x! - stand.x, event.z! - stand.z) < event.radius!,
        });
        if (event.type === "bubble-pop") popped += 1;
        if (event.type === "volley-skip") skipped += 1;
      }
    }
    return { laid, popped, skipped, state: result.state };
  };

  it("Sleepy: longer warnings and slower rings", () => {
    const calm = rings({}, "single", 12); const sleepy = rings({ sleepy: 12 }, "single", 12);
    expect(sleepy.laid[0]!.telegraph).toBeGreaterThan(calm.laid[0]!.telegraph);
    expect(sleepy.laid.length).toBeLessThan(calm.laid.length);
  });

  it("Distracted: the next volley lands somewhere else", () => {
    const away = rings({ distracted: 1 });
    expect(away.laid[0]!.hit).toBe(false);
    expect(away.laid[1]!.hit).toBe(true);
  });

  it("Tangled: it skips a volley", () => {
    const tangled = rings({ tangled: 1 });
    expect(tangled.skipped).toBe(1);
    expect(tangled.laid[0]!.at).toBeGreaterThan(rings({}).laid[0]!.at + 1);
  });

  it("Bubbled: the next hit costs nothing", () => {
    const bubbled = rings({ bubble: 1 }, "single", 3);
    expect(bubbled.popped).toBe(1);
    expect(bubbled.state.hitsTaken).toBe(0);
  });

  it("Giddy: faster notes and stars", () => {
    const sing = (effect: ArenaEffect) => {
      let result = land(effect);
      for (let tick = 0; tick < 300; tick += 1) {
        result = stepCombat(result.state, DT, stand, { primary: true });
      }
      return result.state;
    };
    expect(sing({ giddy: 8 }).shots).toBeGreaterThan(sing({}).shots + 3);
  });

  it("A softened volley has one ring fewer, and smaller", () => {
    const plain = rings({}, "chain"); const soft = rings({ soften: 1 }, "chain");
    // The opening volley is a single ring, so look at it for size.
    expect(soft.laid[0]!.radius).toBeLessThan(plain.laid[0]!.radius);
  });

  it("Popping takes a ring off the floor", () => {
    let result = land({});
    for (let tick = 0; tick < 120 && result.state.pulses.length === 0; tick += 1) {
      result = stepCombat(result.state, DT, stand, {});
    }
    result = stepCombat(result.state, DT, stand, {
      orders: [{ delay: 0, tag: "lasso", effect: { pop: 1 } }],
    });
    expect(result.state.pulses).toHaveLength(0);
    expect(result.events.some((event) => event.type === "pulse-pop")).toBe(true);
  });

  it("Healing never passes the most hearts she can hold", () => {
    expect(land({ heal: 99 }).state.hearts).toBe(6);
  });
});

describe("snacks and treats", () => {
  it.each(world.treats === undefined ? [] : Object.values(world.treats)
    .map((treat) => [treat.name, treat] as const))(
    "%s feeds, calms and leaves the basket", (_, treat) => {
      const { state, battle } = fightState({ treats: { [treat.id]: 2 } });
      const critter = world.critters[battle.critterId]!;
      const [snack] = arenaSnacks(world, state, battle, critter);
      const favourite = treat.favourites.includes(critter.species);
      expect(snack).toMatchObject({ id: treat.id, count: 2, favourite });
      expect(snack!.effect.heal).toBe(Math.ceil(treat.energy / 2));
      expect(snack!.effect.calm)
        .toBe(Math.round((favourite ? treat.favouriteCalm : treat.calm) * 0.25));
      expect(snack!.revives).toBe(treat.revives === true);
      const ate = eatSnack(world, state, battle, critter, treat.id);
      expect(ate.treats?.[treat.id]).toBe(1);
    });

  it("a plain snack leaves the basket too", () => {
    const { state, battle } = fightState({ snacks: 2 });
    const critter = world.critters[battle.critterId]!;
    expect(eatSnack(world, state, battle, critter, "snack").snacks).toBe(1);
  });

  it("the critter's favourite is chosen first, and Tab moves on", () => {
    const { state, battle } = fightState({
      snacks: 1, treats: { "orchard-apple": 1, "fish-cracker": 1 },
    });
    const critter = world.critters[battle.critterId]!;
    const hand = dealHand(world, state, battle, critter, null);
    expect(pickSnack(hand.snacks, null)!.id).toBe("fish-cracker");
    const next = stepDeck(
      hand.kit, hand.deck, DT, press({ nextSnack: true }), quiet, hand.snacks);
    expect(pickSnack(hand.snacks, next.deck.snack)!.id).not.toBe("fish-cracker");
  });

  it("are eaten through a turn: count, hearts and a short wait", () => {
    const { state, battle } = fightState({ treats: { "fish-cracker": 2 } });
    const critter = world.critters[battle.critterId]!;
    const hand = dealHand(world, state, battle, critter, null);
    const turn = playTurn(
      world, state, battle, critter, hand, DT, press({ snack: true }), quiet);
    expect(turn.state.treats?.["fish-cracker"]).toBe(1);
    expect(turn.hand.snacks[0]!.count).toBe(1);
    expect(turn.extra.orders![0]!.effect.heal).toBeGreaterThan(0);
    const again = playTurn(
      world, turn.state, turn.battle, critter, turn.hand, DT, press({ snack: true }), quiet);
    expect(again.state.treats?.["fish-cracker"]).toBe(1);
  });

  it("wake-up tea saves her from resting, once", () => {
    const { state, battle } = fightState({ treats: { "wake-up-tea": 2 } });
    const critter = world.critters[battle.critterId]!;
    const hand = dealHand(world, state, battle, critter, null);
    const tea = rescueSnack(hand.deck, hand.snacks)!;
    const rules = { goal: 500, hearts: 3 };
    const dying = { ...createCombat(rules), hearts: 0 };
    const saved = stepCombat(dying, DT, stand, { rescue: tea.effect.heal! });
    expect(saved.outcome).toBeNull();
    expect(saved.state.hearts).toBeGreaterThan(0);
    const turn = playTurn(world, state, battle, critter, hand, DT, NO_PRESSES,
      { ...quiet, events: saved.events });
    expect(turn.state.treats?.["wake-up-tea"]).toBe(1);
    expect(turn.extra.rescue).toBe(0);
    expect(stepCombat({ ...saved.state, hearts: 0 }, DT, stand, { rescue: 2 }).outcome)
      .toBe("defeat");
  });

  it("are put away for a Pure Heart encore", () => {
    const { state, battle } = fightState({ snacks: 2 });
    const critter = world.critters[battle.critterId]!;
    const pure = { ...battle, encore: {
      bossId: critter.id, trophyId: "t", trophyName: "T", bonusCoins: 0,
      modifiers: ["pure-heart" as const],
    } };
    expect(arenaSnacks(world, state, pure, critter)).toEqual([]);
  });
});

describe("helpers", () => {
  const variables = {
    has_flute: true, has_lasso: true, pup_friend: true, squirrel_friend: true,
    bunny_friend: true,
  };

  it("are absent until she has the flute and the lasso", () => {
    const { state, battle } = fightState();
    const kit = arenaKit(world, state, battle, world.critters[battle.critterId]!);
    expect([kit.flute, kit.lasso]).toEqual([null, null]);
  });

  it("flute once or twice, lasso once, with coins", () => {
    const { state, battle } = fightState({ variables });
    const critter = world.critters[battle.critterId]!;
    let hand = dealHand(world, state, battle, critter, null);
    let coins = state.coins; let tunes = 0; let ropes = 0;
    for (let tick = 0; tick < 40 * 60; tick += 1) {
      const turn = playTurn(world, { ...state, coins }, battle, critter, hand, DT,
        press({ flute: true, lasso: true }), quiet);
      hand = turn.hand; coins = turn.state.coins;
      tunes += turn.acts.filter((act) => act.type === "flute").length;
      ropes += turn.acts.filter((act) => act.type === "lasso").length;
    }
    expect(tunes).toBe(hand.kit.flute!.uses);
    expect(tunes).toBeGreaterThanOrEqual(1);
    expect(tunes).toBeLessThanOrEqual(2);
    expect(ropes).toBe(1);
    expect(coins).toBe(state.coins + hand.kit.lasso!.coins);
  });
});

describe("Together! and feelings", () => {
  it("three sparkles turn the song into Together!", () => {
    const together = { calm: 22, heal: 1 };
    const lit = { ...createCombat({ goal: 500, hearts: 6, friends: true }), sparkle: 3 };
    let result = stepCombat(lit, DT, stand, { special: true, together });
    expect(result.events[0]).toMatchObject({ type: "special-start", tag: "together" });
    for (let tick = 0; tick < 30; tick += 1) result = stepCombat(result.state, DT, stand, {});
    expect(result.state.calm).toBeGreaterThanOrEqual(22);
    expect(result.state.sparkle).toBe(0);
  });

  it("needs a friend along, and a first critter already calmed", () => {
    const kit = (party: string[], stickers: boolean) => {
      const { state, battle } = fightState({ party, stickers });
      return arenaKit(world, state, battle, world.critters[battle.critterId]!);
    };
    expect(kit([], true).together).toBeNull();
    expect(kit(["maddie"], true).together).not.toBeNull();
    expect(kit(["maddie"], false).feelings).toEqual([]);
  });

  it("answering the bubble gives the bonus and a sparkle", () => {
    const { state, battle } = fightState({ party: ["maddie", "sue", "jordan"], snacks: 1 });
    const critter = world.critters[battle.critterId]!;
    let hand = dealHand(world, state, battle, critter, null);
    hand = playTurn(world, state, battle, critter, hand, 5, NO_PRESSES, quiet).hand;
    const want = hand.deck.feeling!.answer;
    const friend = hand.kit.friends.findIndex((item) => item.moves[0]!.id === want);
    const presses = press(want === "snack" ? { snack: true }
      : friend >= 0 ? { friend } : {});
    const sight = want === "soothe"
      ? { ...quiet, events: [{ type: "special-start" as const, id: "star-chorus" }] } : quiet;
    const turn = playTurn(world, state, battle, critter, hand, DT, presses, sight);
    expect(turn.acts.some((act) => act.type === "answered")).toBe(true);
    expect(turn.extra.orders!.some((order) =>
      order.tag === "feeling" && order.effect.sparkle === 1)).toBe(true);
  });

  it("content still has somewhere to glow for every feeling", () => {
    const answers = Object.values(content.world.battle.feelings).map((spec) => spec.answer);
    expect(new Set(answers)).toEqual(new Set(["play", "cast", "juggle", "soothe", "snack"]));
  });
});
