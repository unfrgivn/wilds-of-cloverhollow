import { describe, expect, it } from "vitest";
import { createState, stableHash, type State } from "../../src/core";
import { loadContent } from "../../src/content/load";
import { parseSave, serializeSave } from "../../src/core/save";

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

describe("save format", () => {
  const content = loadContent();
  const fixture = content.fixtures["new-game"];
  if (fixture === undefined) throw new Error("fixture missing");
  const fresh: State = createState(content.world, fixture);

  it("round trips a state with an identical hash, undefined keys included", () => {
    // A touch choice leaves `choose: undefined` in the last input; JSON drops
    // the key, and the hash must not care.
    const state: State = { ...fresh, tick: 42,
      previousInput: { ...fresh.previousInput, choose: undefined } };
    const restored = parseSave(serializeSave(state), fresh);
    expect(restored).not.toBeNull();
    expect(stableHash(restored)).toBe(stableHash(state));
  });

  it("loads saves whatever the last input was: keys, a recording, the lantern held", () => {
    // The shell sends `lantern` only while it's pressed, like `choose`, so a
    // new game's last input must have the same shape as a real key frame;
    // otherwise every real save is thrown away (Milestone 23 shipped that).
    const keys: State["previousInput"] = {
      move: { x: 1, y: 0 }, confirm: false, cancel: false, menu: false,
    };
    for (const previousInput of [keys, { ...keys, lantern: true }]) {
      const state: State = { ...fresh, tick: 7, previousInput };
      expect(parseSave(serializeSave(state), fresh)).toEqual(state);
    }
  });

  it("rejects other versions, broken JSON, and states of another shape", () => {
    // Version 1 saves kept Maddie in `maddie` and `trail`, version 2 saves had
    // no lantern, version 3 no coins, and version 4 a critter of each kind
    // (no recurring critters); all start fresh, as does a version from the
    // future.
    for (const version of [1, 2, 3, 4, 12])
      expect(parseSave(JSON.stringify({ version, state: fresh }), fresh)).toBeNull();
    expect(parseSave("not json", fresh)).toBeNull();
    expect(parseSave(JSON.stringify({ version: 5, state: { tick: 1 } }), fresh)).toBeNull();
    const wrongType = { ...fresh, tick: "1" };
    expect(parseSave(JSON.stringify({ version: 5, state: wrongType }), fresh)).toBeNull();
    const missingNested = { ...fresh, motion: { distance: 0 } };
    expect(parseSave(JSON.stringify({ version: 5, state: missingNested }), fresh)).toBeNull();
    // Array elements are checked against the template's first element.
    const partyWithoutMotion = {
      ...fresh,
      party: fresh.party.map(({ motion: _motion, ...member }) => member),
    };
    expect(parseSave(JSON.stringify({ version: 5, state: partyWithoutMotion }), fresh))
      .toBeNull();
    const emptyParty = { ...fresh, party: [] };
    expect(parseSave(JSON.stringify({ version: 5, state: emptyParty }), fresh)).not.toBeNull();
  });

  it("upgrades a version-5 save without arcade fields", () => {
    const oldStateValue: unknown = JSON.parse(JSON.stringify(fresh));
    if (!record(oldStateValue))
      throw new Error("state is not an object");
    const oldState = oldStateValue;
    delete oldState.arcade;
    delete oldState.prizes;
    delete oldState.tickets;
    const restored = parseSave(JSON.stringify({ version: 5, state: oldState }), fresh);
    expect(restored?.arcade).toBeNull();
    expect(restored?.prizes).toEqual([]);
    expect(restored?.tickets).toBe(0);
  });

  it("upgrades a version-6 save, from before tickets, keeping its prizes", () => {
    const oldStateValue: unknown = JSON.parse(JSON.stringify({ ...fresh, prizes: ["pup-plush"] }));
    if (!record(oldStateValue))
      throw new Error("state is not an object");
    delete oldStateValue.tickets;
    const restored = parseSave(JSON.stringify({ version: 6, state: oldStateValue }), fresh);
    expect(restored?.prizes).toEqual(["pup-plush"]);
    expect(restored?.tickets).toBe(0);
  });

  it("upgrades a version-7 save: calms counted from now, and no critter noticing Fae", () => {
    const out: State["wild"][number] = { kind: "pup", den: 1, mood: "chaos", x: 900, y: 600,
      target: { x: 880, y: 600 }, pauseTicks: 3, cooldownTicks: 0, facing: "left",
      moving: false, notice: 12 };
    const { notice: _notice, ...unaware } = out;
    const { calms: _calms, ...older } = { ...fresh, area: "park", wild: [unaware] };
    const restored = parseSave(JSON.stringify({ version: 7, state: older }), fresh);
    expect(restored?.calms).toEqual({});
    expect(restored?.wild).toEqual([{ ...out, notice: 0 }]);
  });

  it("round trips version 11, upgrades v10, and refuses an active arcade game", () => {
    expect(parseSave(serializeSave(fresh), fresh)).toEqual(fresh);
    const v10 = JSON.stringify({ version: 10, state: fresh });
    expect(parseSave(v10, fresh)).toEqual(fresh);
    const rich: State = {
      ...fresh,
      tickets: 12,
      prizes: ["pinwheel"],
      badges: ["steady-star", "swift-sneakers"],
      equippedBadges: ["steady-star"],
    };
    expect(parseSave(serializeSave(rich), fresh)).toEqual(rich);
    expect(parseSave(JSON.stringify({
      version: 11,
      state: { ...fresh, equippedBadges: ["steady-star"] },
    }), fresh)).toBeNull();
    expect(parseSave(JSON.stringify({
      version: 11,
      state: { ...fresh, badges: ["steady-star", "steady-star"] },
    }), fresh)).toBeNull();
    expect(parseSave(JSON.stringify({
      version: 11,
      state: { ...fresh, badges: ["BAD_ID!"] },
    }), fresh)).toBeNull();
    const active: State = { ...fresh, arcade: {
      game: "claw", phase: "sliding", phaseTicks: 1, triesLeft: 3, x: 64, z: 40,
      target: null, outcome: null, message: "", revealed: 0,
    } };
    expect(parseSave(serializeSave(active), fresh)).toBeNull();
  });

  it("checks recurring critters, which a new game's template has none of", () => {
    const out: State["wild"][number] = { kind: "pup", den: 1, mood: "calm", x: 900, y: 600,
      target: { x: 880, y: 600 }, pauseTicks: 3, cooldownTicks: 0, facing: "left",
      moving: false, notice: 0 };
    const visiting = { ...fresh, area: "park", wild: [out] };
    expect(parseSave(serializeSave(visiting), fresh)).toEqual(visiting);
    const { mood: _mood, ...moodless } = out;
    expect(parseSave(JSON.stringify({ version: 5, state: { ...visiting, wild: [moodless] } }),
      fresh)).toBeNull();
  });

  it("keeps a save made before a set piece existed, with that set piece in chaos", () => {
    const older: State["critters"] = { ...fresh.critters, "fountain-frog": "calm" };
    delete older.gull;
    const restored = parseSave(JSON.stringify({ version: 5, state: { ...fresh, critters: older } }),
      fresh);
    expect(restored?.critters).toEqual({ ...fresh.critters, "fountain-frog": "calm" });
    expect(restored?.critters["gull"]).toBe("chaos");
  });

  it("round trips wild critters with home, accepts legacy saves without it, rejects bad home",
    () => {
      const legacy: State["wild"][number] = {
        kind: "pup", den: 0, mood: "chaos", x: 700, y: 540,
        target: { x: 700, y: 540 }, pauseTicks: 8, cooldownTicks: 0,
        facing: "right", moving: false, notice: 0,
      };
      const withHome: State["wild"][number] = { ...legacy, home: { x: 700, y: 540 } };
      const savedWithHome = { ...fresh, area: "park", wild: [withHome] };
      expect(parseSave(serializeSave(savedWithHome), fresh)).toEqual(savedWithHome);
      const savedLegacy = { ...fresh, area: "park", wild: [legacy] };
      expect(parseSave(serializeSave(savedLegacy), fresh)).toEqual(savedLegacy);
      for (const badHome of [null, [], { x: "700", y: 540 }, { x: 700 }]) {
        const broken = JSON.stringify({
          version: 10,
          state: { ...fresh, area: "park", wild: [{ ...legacy, home: badHome }] },
        });
        expect(parseSave(broken, fresh)).toBeNull();
      }
    },
  );

  it("rejects a save taken mid-battle but accepts one after battle ends", () => {
    const busy = { ...fresh, dialogue: { knot: "window", speaker: "Fae", text: "Hi", revealed: 1,
      choices: [], selected: 0, ended: false } };
    expect(parseSave(serializeSave({ ...busy, battle: null }), fresh)).toEqual({
      ...busy, battle: null,
    });
    const inBattle = serializeSave(busy).replace('"battle":null', '"battle":{"phase":"command"}');
    expect(parseSave(inBattle, fresh)).toBeNull();
  });
});
