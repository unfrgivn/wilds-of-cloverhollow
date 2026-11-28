import { describe, expect, it } from "vitest";
import {
  loadContent,
  parseBattleContent,
  parseCritter,
  parsePartyMember,
  partyErrors,
  feelingErrors,
} from "../../src/content/load";

const content = loadContent();

function clone(value: unknown): Record<string, unknown> {
  const copy: unknown = JSON.parse(JSON.stringify(value));
  if (!record(copy)) throw new Error("fixture is not an object");
  return copy;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function nested(root: Record<string, unknown>, ...names: string[]): Record<string, unknown> {
  let current = root;
  for (const name of names) {
    const next = current[name];
    if (!record(next)) throw new Error(`missing fixture field ${name}`);
    current = next;
  }
  return current;
}

function critter(): Record<string, unknown> {
  const value = content.world.critters["fountain-frog"];
  if (value === undefined) throw new Error("fountain frog missing");
  return clone(value);
}

function ringCritter(): Record<string, unknown> {
  const value = content.world.critters.owl;
  if (value === undefined) throw new Error("owl missing");
  return clone(value);
}

function leanCritter(): Record<string, unknown> {
  const value = content.world.critters.bluebird;
  if (value === undefined) throw new Error("bluebird missing");
  return clone(value);
}

function catchCritter(): Record<string, unknown> {
  const value = content.world.critters.pup;
  if (value === undefined) throw new Error("pup missing");
  return clone(value);
}

function trace(): Record<string, unknown> {
  return {
    kind: "trace", dryTicks: 50, brushSpeed: 10, reachRadius: 1,
    paths: [{ id: "path", points: [
      { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 },
    ] }],
  };
}

function partyMember(): Record<string, unknown> {
  const value = content.world.party.maddie;
  if (value === undefined) throw new Error("Maddie missing");
  return clone(value);
}

describe("battle check content validation", () => {
  it("rejects an unknown check kind with its file and field", () => {
    const value = critter();
    nested(value, "burst", "check").kind = "wrong";
    expect(() => parseCritter(value, "critters/frog.json"))
      .toThrow(/critters\/frog\.json.*burst\.check\.kind/);
  });

  it("rejects a non-integer tick with its file and field", () => {
    const value = critter();
    nested(value, "burst", "check").travelTicks = 1.5;
    expect(() => parseCritter(value, "critters/frog.json"))
      .toThrow(/critters\/frog\.json.*burst\.check\.travelTicks/);
  });

  it.each([
    ["greatWindow", 12, /greatWindow/],
    ["targetTick", 2, /targetTick/],
    ["targetTick", 59, /targetTick/],
  ])("rejects an invalid ring %s with its field", (field, value, fieldPattern) => {
    const valueCopy = ringCritter();
    const check = nested(valueCopy, "burst", "check");
    if (field === "greatWindow") {
      check.greatWindow = value;
      check.goodWindow = 11;
    } else {
      check.targetTick = value;
    }
    expect(() => parseCritter(valueCopy, "critters/owl.json"))
      .toThrow(new RegExp(`critters/owl\\.json.*${fieldPattern.source}`));
  });

  it("rejects a charge target past maxTicks and waitTicks below one", () => {
    const raw = content.world.party.sue;
    if (raw === undefined) throw new Error("Sue missing");
    const first = clone(raw);
    nested(first, "command", "check").targetTick = 55;
    expect(() => parsePartyMember(first, "party/sue.json"))
      .toThrow(/party\/sue\.json.*command\.check\.targetTick/);
    const second = clone(raw);
    nested(second, "command", "check").waitTicks = 0;
    expect(() => parsePartyMember(second, "party/sue.json"))
      .toThrow(/party\/sue\.json.*command\.check\.waitTicks/);
  });

  it("rejects invalid chain windows, order, travel, gaps, and look", () => {
    const invalidCases: Array<[string, (check: Record<string, unknown>) => void, RegExp]> = [
      ["hitWindow", (check) => { check.hitWindow = 0; }, /burst\.check/],
      ["arrivals", (check) => { check.arrivals = [44, 44, 96]; }, /burst\.check\.arrivals/],
      ["arrivals", (check) => { check.arrivals = [20, 70, 96]; }, /burst\.check\.arrivals/],
      ["arrivals", (check) => { check.arrivals = [44, 50, 96]; }, /burst\.check\.arrivals/],
      ["look", (check) => { check.look = "unknown"; }, /burst\.check\.look/],
    ];
    for (const [, change, field] of invalidCases) {
      const value = critter();
      change(nested(value, "burst", "check"));
      expect(() => parseCritter(value, "critters/fountain-frog.json"))
        .toThrow(new RegExp(`critters/fountain-frog\\.json.*${field.source}`));
    }
    const accepted = critter();
    nested(accepted, "burst", "check").arrivals = [44, 62, 96];
    expect(() => parseCritter(accepted, "critters/fountain-frog.json")).not.toThrow();
  });

  it("rejects a big burst of a different kind", () => {
    const value = catchCritter();
    const big = nested(value, "burst", "big");
    big.kind = "ring";
    big.ticks = 60;
    big.targetTick = 45;
    big.greatWindow = 5;
    big.goodWindow = 11;
    expect(() => parseCritter(value, "critters/fountain-frog.json"))
      .toThrow(/critters\/fountain-frog\.json.*burst\.big\.kind/);
  });

  it.each([
    ["garbled arrivals", (check: Record<string, unknown>) => {
      check.arrivals = [54, "bad"];
    }, /burst\.check\.arrivals/],
    ["arrival before travel", (check: Record<string, unknown>) => {
      check.arrivals = [49, 58];
    }, /burst\.check\.arrivals/],
    ["seven tick gap", (check: Record<string, unknown>) => {
      check.arrivals = [54, 61];
    }, /burst\.check\.arrivals/],
    ["empty toys", (check: Record<string, unknown>) => { check.toys = []; },
      /burst\.check\.toys/],
  ])("rejects a catch with %s and names its field", (_name, change, field) => {
    const value = critter();
    const check = nested(value, "burst", "check");
    check.kind = "catch";
    check.travelTicks = 50;
    check.arrivals = [54, 62];
    check.toys = ["toy"];
    change(check);
    expect(() => parseCritter(value, "critters/pup.json"))
      .toThrow(new RegExp(`critters/pup\\.json.*${field.source}`));
  });

  it("accepts a catch gap of exactly eight ticks", () => {
    const value = catchCritter();
    const check = nested(value, "burst", "check");
    check.kind = "catch";
    check.travelTicks = 50;
    check.arrivals = [54, 62];
    check.toys = ["toy"];
    expect(() => parseCritter(value, "critters/pup.json")).not.toThrow();
  });

  it("rejects a catch as Soothe's check", () => {
    const value = clone(content.world.battle);
    const check = nested(nested(value, "commands"), "soothe", "check");
    check.kind = "catch";
    check.travelTicks = 50;
    check.arrivals = [54];
    check.toys = ["toy"];
    expect(() => parseBattleContent(value, "battle.json"))
      .toThrow(/battle\.json.*commands\.soothe\.check\.kind/);
  });

  it("rejects a catch as a party command's check", () => {
    const value = partyMember();
    const check = nested(value, "command", "check");
    check.kind = "catch";
    check.travelTicks = 50;
    check.arrivals = [54];
    check.toys = ["toy"];
    expect(() => parsePartyMember(value, "party/maddie.json"))
      .toThrow(/party\/maddie\.json.*command\.check\.kind/);
  });

  it.each([
    ["no puff time", (check: Record<string, unknown>) => { check.puffTicks = 0; },
      /burst\.check\.puffTicks/],
    ["no settling", (check: Record<string, unknown>) => { check.spring = 0; },
      /burst\.check\.spring/],
    ["a puff on the first tick", (check: Record<string, unknown>) => {
      check.starts = [0, 116];
    }, /burst\.check\.starts/],
    ["overlapping puffs", (check: Record<string, unknown>) => {
      check.starts = [44, 99];
    }, /burst\.check\.starts/],
    ["garbled starts", (check: Record<string, unknown>) => { check.starts = [44, "bad"]; },
      /burst\.check\.starts/],
    ["no forces", (check: Record<string, unknown>) => { check.forces = []; },
      /burst\.check\.forces/],
    ["a still puff", (check: Record<string, unknown>) => { check.forces = [0, 3]; },
      /burst\.check\.forces/],
    ["a puff too strong to lean against", (check: Record<string, unknown>) => {
      check.forces = [2, 5];
    }, /burst\.check\.forces/],
  ])("rejects a lean with %s and names its field", (_name, change, field) => {
    const value = leanCritter();
    change(nested(value, "burst", "check"));
    expect(() => parseCritter(value, "critters/bluebird.json"))
      .toThrow(new RegExp(`critters/bluebird\\.json.*${field.source}`));
  });

  it("accepts lean puffs that blow back to back", () => {
    const value = leanCritter();
    nested(value, "burst", "check").starts = [44, 100];
    expect(() => parseCritter(value, "critters/bluebird.json")).not.toThrow();
  });

  it("rejects a lean as Soothe's or a party command's check", () => {
    const lean = { kind: "lean", puffTicks: 56, starts: [44], forces: [2], steer: 5, spring: 3 };
    const battle = clone(content.world.battle);
    nested(battle, "commands", "soothe").check = lean;
    expect(() => parseBattleContent(battle, "battle.json"))
      .toThrow(/battle\.json.*commands\.soothe\.check\.kind/);
    const member = partyMember();
    nested(member, "command").check = lean;
    expect(() => parsePartyMember(member, "party/maddie.json"))
      .toThrow(/party\/maddie\.json.*command\.check\.kind/);
  });

  it.each([
    ["fewer than four points", (check: Record<string, unknown>) => {
      check.paths = [{ id: "path", points: [{ x: 0, y: 0 }] }];
    }, /burst\.check\.paths\[0\]\.points/],
    ["a point outside the square", (check: Record<string, unknown>) => {
      check.paths = [{ id: "path", points: [
        { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 1001, y: 0 },
      ] }];
    }, /burst\.check\.paths\[0\]\.points\[3\]/],
    ["a fractional point", (check: Record<string, unknown>) => {
      check.paths = [{ id: "path", points: [
        { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30.5, y: 0 },
      ] }];
    }, /burst\.check\.paths\[0\]\.points\[3\]/],
    ["consecutive points too close", (check: Record<string, unknown>) => {
      check.reachRadius = 6;
    }, /burst\.check\.paths\[0\]\.points/],
    ["zero radius", (check: Record<string, unknown>) => {
      check.reachRadius = 0;
    }, /burst\.check\.reachRadius/],
    ["zero speed", (check: Record<string, unknown>) => {
      check.brushSpeed = 0;
    }, /burst\.check\.brushSpeed/],
    ["dry ticks below one", (check: Record<string, unknown>) => {
      check.dryTicks = 0;
    }, /burst\.check\.dryTicks/],
    ["dry ticks above 180", (check: Record<string, unknown>) => {
      check.dryTicks = 181;
    }, /burst\.check\.dryTicks/],
    ["path too long", (check: Record<string, unknown>) => {
      check.dryTicks = 1;
    }, /burst\.check\.paths\[0\]/],
    ["no paths", (check: Record<string, unknown>) => { check.paths = []; }, /burst\.check\.paths/],
  ])("rejects Trace with %s", (_name, change, field) => {
    const value = critter();
    const check = nested(value, "burst", "check");
    Object.assign(check, trace());
    change(check);
    expect(() => parseCritter(value, "critters/frog.json"))
      .toThrow(new RegExp(`critters/frog\\.json.*${field.source}`));
  });

  it("rejects Trace as Soothe's or a party command's check", () => {
    const soothe = clone(content.world.battle);
    nested(soothe, "commands", "soothe").check = trace();
    expect(() => parseBattleContent(soothe, "battle.json"))
      .toThrow(/battle\.json.*commands\.soothe\.check\.kind/);
    const member = partyMember();
    nested(member, "command").check = trace();
    expect(() => parsePartyMember(member, "party/maddie.json"))
      .toThrow(/party\/maddie\.json.*command\.check\.kind/);
  });

  it("rejects a party command without a check", () => {
    const value = partyMember();
    delete nested(value, "command").check;
    expect(() => parsePartyMember(value, "party/maddie.json"))
      .toThrow(/party\/maddie\.json.*command\.check/);
  });

  it("rejects battle content without hints or Soothe's check", () => {
    const raw = content.world.battle;
    const noHints = clone(raw);
    delete noHints.hints;
    expect(() => parseBattleContent(noHints, "battle.json")).toThrow(/battle\.json.*hints/);

    const noCheck = clone(raw);
    delete nested(noCheck, "commands", "soothe").check;
    expect(() => parseBattleContent(noCheck, "battle.json"))
      .toThrow(/battle\.json.*commands\.soothe\.check/);

    const noAtlas = clone(raw);
    delete noAtlas.toyAtlas;
    expect(() => parseBattleContent(noAtlas, "battle.json"))
      .toThrow(/battle\.json.*toyAtlas/);

    const noCatchHint = clone(raw);
    const hints = nested(noCatchHint, "hints");
    delete hints.catch;
    expect(() => parseBattleContent(noCatchHint, "battle.json"))
      .toThrow(/battle\.json.*hints/);
    const noTraceHint = clone(raw);
    delete nested(noTraceHint, "hints").trace;
    expect(() => parseBattleContent(noTraceHint, "battle.json"))
      .toThrow(/battle\.json.*hints/);
  });

  it("validates commands.recover in battle content and rejects shadowing it in partyErrors", () => {
    const raw = content.world.battle;
    const noRecover = clone(raw);
    delete nested(noRecover, "commands").recover;
    expect(() => parseBattleContent(noRecover, "battle.json"))
      .toThrow(/battle\.json.*commands\.recover/);

    for (const label of ["", "   "]) {
      const emptyLabel = clone(raw);
      nested(emptyLabel, "commands", "recover").label = label;
      expect(() => parseBattleContent(emptyLabel, "battle.json"))
        .toThrow(/battle\.json.*commands\.recover\.label/);
    }

    for (const energy of [0, -1, 1.5]) {
      const badEnergy = clone(raw);
      nested(badEnergy, "commands", "recover").energy = energy;
      expect(() => parseBattleContent(badEnergy, "battle.json"))
        .toThrow(/battle\.json.*commands\.recover\.energy/);
    }

    const memberRaw = partyMember();
    nested(memberRaw, "command").id = "recover";
    const parsedMember = parsePartyMember(memberRaw, "party/maddie.json");
    expect(partyErrors({ [parsedMember.id]: parsedMember }, content.world.critters)).toContain(
      `party ${parsedMember.id}: command recover is a shared command`,
    );
  });

  it("rejects missing or unknown feelings and names the field", () => {
    const missing = clone(content.world.battle);
    delete nested(missing, "feelings").zoomy;
    expect(() => parseBattleContent(missing, "battle.json"))
      .toThrow(/battle\.json.*feelings\.zoomy/);

    const unknown = clone(content.world.battle);
    nested(unknown, "feelings").glad = { label: "Glad", answer: "soothe" };
    expect(() => parseBattleContent(unknown, "battle.json"))
      .toThrow(/battle\.json.*feelings/);
  });

  it("rejects empty feeling labels and invalid feeling bonuses", () => {
    const empty = clone(content.world.battle);
    nested(empty, "feelings", "zoomy").label = "";
    expect(() => parseBattleContent(empty, "battle.json"))
      .toThrow(/battle\.json.*feelings\.zoomy/);

    for (const bonus of [-1, 1.5]) {
      const value = clone(content.world.battle);
      value.feelingBonus = bonus;
      expect(() => parseBattleContent(value, "battle.json"))
        .toThrow(/battle\.json.*feelingBonus/);
    }
  });

  it("reports run and unknown feeling answers through feelingErrors", () => {
    for (const answer of ["run", "unknown"]) {
      const value = clone(content.world.battle);
      nested(value, "feelings", "zoomy").answer = answer;
      const battle = parseBattleContent(value, "battle.json");
      expect(feelingErrors(battle, content.world.party)).toEqual([
        expect.stringContaining("feelings.zoomy.answer"),
      ]);
    }
  });

  it.each([
    ["empty", []],
    ["unknown", ["glad"]],
    ["repeated", ["zoomy", "zoomy"]],
  ])("rejects a critter with %s feelings", (_name, feelings) => {
    const value = critter();
    value.feelings = feelings;
    expect(() => parseCritter(value, "critters/frog.json"))
      .toThrow(/critters\/frog\.json.*feelings/);
  });
});
