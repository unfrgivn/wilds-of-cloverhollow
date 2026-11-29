import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { checkSpec } from "../../src/content/parsers";
import {
  BOSS_PHASE2_PROFILES,
  BOSS_PHASE2_TIPS,
  CHECK_STYLE_LABELS,
  CRITTER_REGION_HINTS,
  DUAL_COMBOS,
  allFormations,
  bestiaryRegionHint,
  buildBestiaryEntry,
  buildBestiarySummary,
  blankInput,
  burstDefenseOdds,
  checkDraws,
  checkStyleInfo,
  createState,
  filterBestiaryEntries,
  formationById,
  formationPartnersForArea,
  gentleCheckSpec,
  resolveBiomeFormation,
  resolveBossPhase2Check,
  resolveEnemyIntent,
  startBattle,
  startEncoreBattle,
  startFormationBattle,
  step,
  stepBattle,
  upgradeBossPhase2Check,
  type CheckSpec,
  type State,
  type Wild,
} from "../../src/core";
import {
  BESTIARY_FILTERS,
  stepBestiaryFilter,
} from "../../src/ui/journal-bestiary";
import { importErrors, stripComments, stripStringLiterals } from "../../tools/purity";

const { world, fixtures } = loadContent();

const BANNED_CORE_TOKENS = new RegExp(
  "\\b(?:Date|performance|window|document|setTimeout|setInterval|" +
    "requestAnimationFrame|localeCompare|toLocale[A-Za-z]*)\\b|" +
    "Math\\.(?:random|sin|cos|tan|asin|acos|atan|atan2|pow|exp|log|hypot|cbrt)|" +
    "\\*\\*",
);

function makeWild(kind: string): Wild {
  return {
    kind,
    den: 0,
    mood: "chaos",
    x: 100,
    y: 100,
    target: { x: 100, y: 100 },
    pauseTicks: 0,
    cooldownTicks: 0,
    facing: "down",
    moving: false,
    notice: 0,
  };
}

function triggerPhase2Burst(
  base: State,
  bossId: string,
  options: { bossSignatureChecks: boolean; gentleTiming?: boolean; encore?: boolean },
): State {
  const critter = world.critters[bossId];
  if (critter === undefined) throw new Error(`Unknown boss: ${bossId}`);
  const halfCalm = Math.ceil(critter.calmMax * 0.5);
  let state: State;
  if (options.encore === true) {
    const launched = startEncoreBattle(world, base, bossId, [], "instant");
    if (launched.battle === null) throw new Error(`Encore battle failed for ${bossId}`);
    state = {
      ...launched,
      battle: {
        ...launched.battle,
        phase: "burst",
        calm: halfCalm,
        revealed: launched.battle.message.length,
      },
    };
  } else {
    const battle = startBattle(world, base, critter, undefined, base.player, "instant");
    state = {
      ...base,
      battle: { ...battle, phase: "burst", calm: halfCalm, revealed: battle.message.length },
    };
  }
  return step(
    world,
    state,
    { ...blankInput(), confirm: true },
    {
      textSpeed: "instant",
      gentleTiming: options.gentleTiming === true,
      bossSignatureChecks: options.bossSignatureChecks,
    },
  ).state;
}

describe("Track E23 Core: Full-World Formations, Boss Phase-2 Checks & Strategy Bestiary", () => {
  it("expands multi-critter formations across all remaining wild biomes", () => {
    const original8 = [
      "bay-pair",
      "woods-pair",
      "pass-pair",
      "cavern-pair",
      "bay-trio",
      "woods-trio",
      "pass-trio",
      "arcade-encore",
    ];
    const added17: readonly {
      id: string;
      area: string;
      title: string;
      critterIds: readonly string[];
    }[] = [
      { id: "park-pair", area: "lane", title: "Meadow Bounce Duo", critterIds: ["pup", "lamb"] },
      {
        id: "park-trio",
        area: "lane",
        title: "Meadow Pond Jamboree",
        critterIds: ["pup", "lamb", "fountain-frog"],
      },
      {
        id: "hills-pair",
        area: "hills",
        title: "Clover Hills Duo",
        critterIds: ["lamb", "hedgehog"],
      },
      {
        id: "hills-trio",
        area: "hills",
        title: "Starlight Hills Trio",
        critterIds: ["lamb", "hedgehog", "moon-owl"],
      },
      {
        id: "field-pair",
        area: "field",
        title: "Recess Rally Duo",
        critterIds: ["gym-pup", "oak-squirrel"],
      },
      {
        id: "island-pair",
        area: "island",
        title: "Starlight Shore Duo",
        critterIds: ["crab", "bluebird"],
      },
      {
        id: "island-trio",
        area: "island",
        title: "Starlight Cove Trio",
        critterIds: ["crab", "bluebird", "moon-owl"],
      },
      {
        id: "summit-pair",
        area: "summit",
        title: "Alpine Summit Duo",
        critterIds: ["penguin", "hamster"],
      },
      {
        id: "mist-pair",
        area: "mist",
        title: "Misty Hollow Duo",
        critterIds: ["moon-owl", "raccoon"],
      },
      {
        id: "mist-trio",
        area: "mist",
        title: "Misty Trail Mischief",
        critterIds: ["moon-owl", "raccoon", "cat"],
      },
      {
        id: "enchanted-trio",
        area: "enchanted",
        title: "Enchanted Canopy Trio",
        critterIds: ["moon-owl", "raccoon", "cat"],
      },
      {
        id: "lane-pair",
        area: "lane",
        title: "Sunberry Hop Duo",
        critterIds: ["bunny", "frog"],
      },
      {
        id: "lane-trio",
        area: "lane",
        title: "Sunberry Lane Parade",
        critterIds: ["bunny", "frog", "pup"],
      },
      {
        id: "crossing-pair",
        area: "crossing",
        title: "Willowbrook Dash Duo",
        critterIds: ["frog", "squirrel"],
      },
      {
        id: "crossing-trio",
        area: "crossing",
        title: "Willowbrook Crossing Crew",
        critterIds: ["frog", "squirrel", "bunny"],
      },
      {
        id: "boardwalk-pair",
        area: "boardwalk",
        title: "Salt-Marsh Breeze Duo",
        critterIds: ["bluebird", "crab"],
      },
      {
        id: "boardwalk-trio",
        area: "boardwalk",
        title: "Salt-Marsh Boardwalk Bash",
        critterIds: ["bluebird", "crab", "bunny"],
      },
    ];

    const all = allFormations();
    expect(all).toHaveLength(30);
    expect(all.slice(0, 8).map((f) => f.id)).toEqual(original8);
    expect(new Set(all.map((f) => f.id)).size).toBe(30);

    const base = createState(world, fixtures.festival!);
    for (const expected of added17) {
      const def = formationById(expected.id);
      expect(def, `missing formation ${expected.id}`).not.toBeNull();
      expect(def?.area).toBe(expected.area);
      expect(def?.title).toBe(expected.title);
      expect(def?.critterIds).toEqual(expected.critterIds);
      expect(world.areas[expected.area]).toBeDefined();
      for (const critterId of expected.critterIds) {
        expect(world.critters[critterId], `unknown critter ${critterId}`).toBeDefined();
      }
      expect(formationPartnersForArea(expected.area).some((f) => f.id === expected.id)).toBe(true);

      const battle = startFormationBattle(world, base, expected.id, "instant");
      expect(battle.formationId).toBe(expected.id);
      expect(battle.message).toContain(expected.title);
      expect(battle.foes?.map((f) => f.critterId)).toEqual([...expected.critterIds]);
      expect(battle.targetIndex).toBe(0);
    }

    // Verify repeat-visit gating & first-visit single-foe preservation across new biomes.
    // park-pair / park-trio live on Sunberry Lane (`lane`), which has no `until` gate and
    // keeps respawning wild `pup` roamers after `pup` is calmed (unlike Meadow Park).
    expect(world.areas.lane?.recurring?.until).toBeUndefined();
    expect(world.areas.lane?.recurring?.dens.some((den) => den.kinds.includes("pup"))).toBe(true);
    const laneSpawn = Object.keys(world.areas.lane!.spawns)[0]!;
    const laneState = createState(world, {
      area: "lane",
      spawn: laneSpawn,
      party: ["maddie", "sue", "jordan"],
    });
    const pup = world.critters.pup!;
    // First visit (calms=0): stays single-foe!
    expect(resolveBiomeFormation(world, laneState, pup, makeWild("pup"))).toBeNull();
    // Repeat visit (calms=1 on pup & lamb): resolves Meadow Bounce Duo!
    expect(
      resolveBiomeFormation(
        world,
        { ...laneState, calms: { pup: 1, lamb: 1 } },
        pup,
        makeWild("pup"),
      )?.id,
    ).toBe("park-pair");
    // Trio repeat visit (calms=2 on pup, calms>=1 on lamb & frog, party>=3): Meadow Pond Jamboree!
    expect(
      resolveBiomeFormation(
        world,
        { ...laneState, calms: { pup: 2, lamb: 1, frog: 1 } },
        pup,
        makeWild("pup"),
      )?.id,
    ).toBe("park-trio");
    // Old Friend (calms>=3): returns null so Old Friend instant-calm takes priority.
    expect(
      resolveBiomeFormation(
        world,
        { ...laneState, calms: { pup: 3, lamb: 2, frog: 2 } },
        pup,
        makeWild("pup"),
      ),
    ).toBeNull();

    // East Road repeat-visit checks (lane bunny lead, crossing, boardwalk).
    expect(
      resolveBiomeFormation(
        world,
        { ...laneState, calms: { bunny: 1, frog: 1 } },
        world.critters.bunny!,
        makeWild("bunny"),
      )?.id,
    ).toBe("lane-pair");
    expect(
      resolveBiomeFormation(
        world,
        { ...laneState, calms: { bunny: 2, frog: 1, pup: 1 } },
        world.critters.bunny!,
        makeWild("bunny"),
      )?.id,
    ).toBe("lane-trio");
  });

  it("activates bespoke Phase-2 signatureChecks for all 10 mini-bosses (Standard & Gentle)", () => {
    const expectedBosses: readonly {
      id: string;
      kind: CheckSpec["kind"];
      rhythmLabel: string;
      encoreBoss: boolean;
    }[] = [
      { id: "gull", kind: "spin-snag", rhythmLabel: "Picnic Snag Lasso", encoreBoss: true },
      {
        id: "arcade-keeper",
        kind: "whack",
        rhythmLabel: "Whack-a-Ticket Rush",
        encoreBoss: true,
      },
      {
        id: "taco-chef",
        kind: "which-one",
        rhythmLabel: "Cloche Shell Shuffle",
        encoreBoss: true,
      },
      {
        id: "principal",
        kind: "spin-snag",
        rhythmLabel: "Hall-Pass Lasso Snag",
        encoreBoss: true,
      },
      {
        id: "lodge-keeper",
        kind: "lean",
        rhythmLabel: "Blizzard Swirl Flurry",
        encoreBoss: true,
      },
      {
        id: "lifeguard",
        kind: "catch",
        rhythmLabel: "High-Tide Surf Volley",
        encoreBoss: true,
      },
      {
        id: "art-teacher",
        kind: "trace",
        rhythmLabel: "Quick-Dry Brushstroke",
        encoreBoss: true,
      },
      { id: "gym-pup", kind: "catch", rhythmLabel: "Fastball Flurry", encoreBoss: false },
      { id: "moon-owl", kind: "peekaboo", rhythmLabel: "Quick-Blink Gaze", encoreBoss: true },
      { id: "hooded-kid", kind: "trace", rhythmLabel: "Chaos Sketch Rush", encoreBoss: true },
    ];

    const festival = createState(world, fixtures.festival!);
    const cleanBase = createState(world, {
      area: "sanctuary",
      spawn: "entrance",
      party: ["maddie", "sue", "jordan"],
      seed: 1,
    });

    for (const boss of expectedBosses) {
      const profile = BOSS_PHASE2_PROFILES[boss.id];
      expect(profile, `missing profile for ${boss.id}`).toBeDefined();
      expect(profile?.rhythmLabel).toBe(boss.rhythmLabel);
      expect(profile?.signatureCheck?.kind).toBe(boss.kind);

      // Every bespoke trace spec must satisfy the strict parser invariants.
      if (profile?.signatureCheck?.kind === "trace") {
        const parsed = checkSpec(profile.signatureCheck, "boss-ai.ts", boss.id);
        expect(parsed.kind).toBe("trace");
        if (parsed.kind === "trace") {
          expect(parsed.paths).toHaveLength(2);
          for (const path of parsed.paths) {
            for (const pt of path.points) {
              expect(pt.x).toBeGreaterThanOrEqual(100);
              expect(pt.x).toBeLessThanOrEqual(900);
              expect(pt.y).toBeGreaterThanOrEqual(100);
              expect(pt.y).toBeLessThanOrEqual(900);
            }
          }
        }
      }

      // 1. resolveBossPhase2Check returns the bespoke signatureCheck and Gentle Timing widens it.
      const origBurst = world.critters[boss.id]!.burst.check;
      const standardSpec = resolveBossPhase2Check(origBurst, boss.id, true, false);
      expect(standardSpec.kind).toBe(boss.kind);
      if (boss.id === "art-teacher" && standardSpec.kind === "trace") {
        expect(standardSpec.paths.map((p) => p.id)).toEqual(["marigold-star", "palette-swirl"]);
      }
      if (boss.id === "hooded-kid" && standardSpec.kind === "trace") {
        expect(standardSpec.paths.map((p) => p.id)).toEqual([
          "sketchstorm-star",
          "sketchstorm-spiral",
        ]);
      }

      const gentleSpec = gentleCheckSpec(standardSpec);
      expect(gentleSpec.kind).toBe(boss.kind);

      // 2. Live Phase-2 bursts resolve directly via seeded RNG (Standard, Gentle, and Encore).
      const liveStd = triggerPhase2Burst(cleanBase, boss.id, { bossSignatureChecks: true });
      expect(liveStd.battle?.phase).toBe("burstResult");
      expect(liveStd.battle?.check).toBeNull();
      expect(["great", "good", "miss"]).toContain(liveStd.battle?.lastGrade);

      const liveGentle = triggerPhase2Burst(cleanBase, boss.id, {
        bossSignatureChecks: true,
        gentleTiming: true,
      });
      expect(liveGentle.battle?.phase).toBe("burstResult");
      expect(liveGentle.battle?.check).toBeNull();
      expect(["great", "good", "miss"]).toContain(liveGentle.battle?.lastGrade);

      const critter = world.critters[boss.id]!;
      const stdOdds = burstDefenseOdds(world, cleanBase, liveStd.battle!, critter, false);
      const genOdds = burstDefenseOdds(world, cleanBase, liveStd.battle!, critter, true);
      expect(genOdds.great).toBeGreaterThan(stdOdds.great);
      expect(genOdds.miss).toBeLessThan(stdOdds.miss);

      if (boss.encoreBoss) {
        const liveEncore = triggerPhase2Burst(festival, boss.id, {
          bossSignatureChecks: false,
          encore: true,
        });
        expect(liveEncore.battle?.phase).toBe("burstResult");
        expect(liveEncore.battle?.check).toBeNull();
        expect(["great", "good", "miss"]).toContain(liveEncore.battle?.lastGrade);
      }
    }

    // Verify coach alias shares GYM_PUP_PROFILE signatureCheck.
    expect(BOSS_PHASE2_PROFILES.coach?.signatureCheck?.kind).toBe("catch");

    // Verify direct stepBattle resolves Phase-2 burst via RNG and resolveBossPhase2Check tightens.
    const gull = world.critters.gull!;
    const gullBattle = startBattle(world, cleanBase, gull, undefined, cleanBase.player, "instant");
    const directState: State = {
      ...cleanBase,
      battle: { ...gullBattle, phase: "burst", calm: 80, revealed: gullBattle.message.length },
    };
    const directSig = stepBattle(
      world,
      directState,
      { ...blankInput(), confirm: true },
      false,
      "instant",
      "clear",
      true,
    );
    expect(directSig.battle?.phase).toBe("burstResult");
    expect(directSig.battle?.check).toBeNull();
    expect(["great", "good", "miss"]).toContain(directSig.battle?.lastGrade);

    const sigNormal = resolveBossPhase2Check(gull.burst.check, "gull", true, false);
    const sigBig = resolveBossPhase2Check(gull.burst.check, "gull", true, true);
    expect(sigNormal.kind).toBe("spin-snag");
    expect(sigBig.kind).toBe("spin-snag");
    if (sigNormal.kind === "spin-snag" && sigBig.kind === "spin-snag") {
      expect(sigBig.greatWindow).toBeLessThan(sigNormal.greatWindow);
      expect(sigBig.goodWindow).toBeLessThan(sigNormal.goodWindow);
      expect(checkDraws(sigBig)).toBe(0);
    }

    // Verify upgradeBossPhase2Check handles spin-snag and resolveEnemyIntent recognizes spin-snag.
    const upgradedSpin = upgradeBossPhase2Check(sigNormal, "gull");
    expect(upgradedSpin.kind).toBe("spin-snag");
    if (sigNormal.kind === "spin-snag" && upgradedSpin.kind === "spin-snag") {
      expect(upgradedSpin.greatWindow).toBe(sigNormal.greatWindow - 1);
      expect(upgradedSpin.goodWindow).toBe(sigNormal.goodWindow - 2);
    }
    const intent = resolveEnemyIntent(
      world,
      { ...gullBattle, phase: "command", turn: 1, signatureBurst: sigNormal },
      world.critters.pup!,
      {
        critterId: "pup",
        calm: 0,
        calmMax: 100,
        soothed: false,
        feelings: [],
        windUp: null,
      },
      0,
      1,
    );
    expect(intent?.kind).toBe("swirling-scribbles");
  });

  it("represents all 11 battle check kinds across the campaign and Encore Shrine", () => {
    const represented = new Set<CheckSpec["kind"]>();
    represented.add(world.battle.commands.soothe.check.kind);
    represented.add(world.battle.together.check.kind);
    for (const member of Object.values(world.party)) {
      if (member.command !== null) represented.add(member.command.check.kind);
    }
    for (const critter of Object.values(world.critters)) {
      represented.add(critter.burst.check.kind);
      if (critter.burst.big !== undefined) represented.add(critter.burst.big.kind);
    }
    for (const combo of DUAL_COMBOS) represented.add(combo.check.kind);
    for (const formation of allFormations()) {
      if (formation.signatureBurst !== undefined) represented.add(formation.signatureBurst.kind);
      if (formation.bigSignatureBurst !== undefined) {
        represented.add(formation.bigSignatureBurst.kind);
      }
    }
    for (const profile of Object.values(BOSS_PHASE2_PROFILES)) {
      if (profile.signatureCheck !== undefined) represented.add(profile.signatureCheck.kind);
    }

    const all11: readonly CheckSpec["kind"][] = [
      "ring",
      "charge",
      "chain",
      "catch",
      "lean",
      "trace",
      "peekaboo",
      "echo",
      "which-one",
      "whack",
      "spin-snag",
    ];
    expect(represented.size).toBe(11);
    for (const kind of all11) {
      expect(represented.has(kind), `missing battle check kind ${kind}`).toBe(true);
      expect(CHECK_STYLE_LABELS[kind].label.length).toBeGreaterThan(2);
      expect(checkStyleInfo(kind).kind).toBe(kind);
    }
  });

  it("projects all 32 Bestiary entries spoiler-safely when uncalmed and richly when calmed", () => {
    const fresh = createState(world, fixtures["new-game"]!);
    const freshSummary = buildBestiarySummary(world, fresh);

    expect(freshSummary.totalCount).toBe(36);
    expect(freshSummary.calmedCount).toBe(0);
    expect(freshSummary.bossesTotal).toBe(16);
    expect(freshSummary.bossesCalmed).toBe(0);
    expect(freshSummary.entries).toHaveLength(36);

    // Every sticker has a handcrafted spoiler-safe region hint and clean silhouette defaults.
    for (const entry of freshSummary.entries) {
      expect(CRITTER_REGION_HINTS[entry.stickerId]).toBeDefined();
      expect(entry.regionHint).toBe(bestiaryRegionHint(entry.stickerId));
      expect(entry.regionHint.length).toBeGreaterThan(10);
      expect(entry.calmed).toBe(false);
      expect(entry.displayName).toBe("???");
      expect(entry.chaosName).toBeNull();
      expect(entry.level).toBeNull();
      expect(entry.lands).toEqual([]);
      expect(entry.calms).toBe(0);
      expect(entry.oldFriend).toBe(false);
      expect(entry.feelings).toEqual([]);
      expect(entry.favouriteTreats).toEqual([]);
      expect(entry.checkStyle).toBeNull();
      expect(entry.windUpTell).toBeNull();
      expect(entry.phase2Tell).toBeNull();
      expect(entry.formations).toEqual([]);
      expect(entry.displayName.toLowerCase()).not.toContain("milo");
      expect(entry.regionHint.toLowerCase()).not.toContain("milo");
    }
    expect(buildBestiaryEntry(world, fresh, "nonexistent-id")).toBeNull();

    // Fully calmed state: all 24 stickers owned, pup has 3 calms (Old Friend).
    const allStickers = world.stickers.catalogue.map((item) => item.id);
    const allCalms: Record<string, number> = {};
    for (const item of world.stickers.catalogue) {
      const critter = world.critters[item.critter];
      if (critter !== undefined) {
        allCalms[critter.species] = critter.species === "pup" ? 3 : 1;
      }
    }
    const festival = createState(world, fixtures.festival!);
    const fullState: State = {
      ...festival,
      stickers: allStickers,
      calms: allCalms,
    };
    const fullSummary = buildBestiarySummary(world, fullState);
    expect(fullSummary.calmedCount).toBe(36);
    expect(fullSummary.bossesCalmed).toBe(16);

    const validAnswers = new Set(["Soothe", "Play", "Cast", "Juggle", "Snack"]);
    for (const entry of fullSummary.entries) {
      expect(entry.calmed).toBe(true);
      expect(entry.displayName).not.toBe("???");
      expect(entry.chaosName).not.toBeNull();
      expect(entry.level).toBeGreaterThan(0);
      expect(entry.lands.length).toBeGreaterThan(0);
      expect(entry.feelings.length).toBeGreaterThan(0);
      for (const feeling of entry.feelings) {
        expect(feeling.label.length).toBeGreaterThan(0);
        expect(validAnswers.has(feeling.answerLabel)).toBe(true);
      }
      expect(entry.checkStyle).not.toBeNull();
      expect(entry.windUpTell).not.toBeNull();
      if (entry.category === "boss") {
        expect(BOSS_PHASE2_TIPS[entry.critterId]).toBeDefined();
        expect(entry.phase2Tell).not.toBeNull();
        expect(entry.phase2Tell?.signatureCheckKind).toBe(
          BOSS_PHASE2_PROFILES[entry.critterId]?.signatureCheck?.kind,
        );
        expect(entry.phase2Tell?.tip.length).toBeGreaterThan(10);
      } else {
        expect(entry.phase2Tell).toBeNull();
      }
    }

    const pupEntry = buildBestiaryEntry(world, fullState, "pond-pup");
    expect(pupEntry?.oldFriend).toBe(true);
    expect(pupEntry?.calms).toBe(3);
    expect(pupEntry?.favouriteTreats.length).toBeGreaterThan(0);
    expect(pupEntry?.formations).toContain("Meadow Bounce Duo");
    expect(pupEntry?.formations).toContain("Bay Splash Duo");

    const gullEntry = buildBestiaryEntry(world, fullState, "lookout-gull");
    expect(gullEntry?.phase2Tell?.signatureCheckKind).toBe("spin-snag");
    expect(gullEntry?.phase2Tell?.rhythmLabel).toBe("Picnic Snag Lasso");

    // Filter modes on a partial state (2 calmed: 1 wild + 1 boss).
    const partialState: State = {
      ...fresh,
      stickers: ["pond-pup", "lookout-gull"],
      calms: { pup: 1, gull: 1 },
    };
    const partialEntries = buildBestiarySummary(world, partialState).entries;
    expect(filterBestiaryEntries(partialEntries, "all")).toHaveLength(36);
    expect(filterBestiaryEntries(partialEntries, "calmed")).toHaveLength(2);
    expect(filterBestiaryEntries(partialEntries, "uncalmed")).toHaveLength(34);
    expect(filterBestiaryEntries(partialEntries, "bosses")).toHaveLength(16);
  });

  it("keeps bestiary.ts, boss-ai.ts, and battle-formations.ts 100% pure core modules", () => {
    for (const file of [
      "src/core/bestiary.ts",
      "src/core/boss-ai.ts",
      "src/core/battle-formations.ts",
    ]) {
      const code = stripComments(readFileSync(file, "utf8"));
      expect(importErrors(file, code)).toEqual([]);
      expect(BANNED_CORE_TOKENS.exec(stripStringLiterals(code))).toBeNull();
    }
  });

  it("enforces Strategy Bestiary filter cycling, CSS touch/motion rules, and line budgets", () => {
    expect(BESTIARY_FILTERS).toEqual(["all", "calmed", "uncalmed", "bosses"]);
    expect(stepBestiaryFilter("all", 1)).toBe("calmed");
    expect(stepBestiaryFilter("calmed", 1)).toBe("uncalmed");
    expect(stepBestiaryFilter("uncalmed", 1)).toBe("bosses");
    expect(stepBestiaryFilter("bosses", 1)).toBe("all");
    expect(stepBestiaryFilter("all", -1)).toBe("bosses");
    expect(stepBestiaryFilter("bosses", -1)).toBe("uncalmed");

    // Verify polished hint accuracy and comma punctuation on Mr. Bell's signature line.
    expect(CRITTER_REGION_HINTS["cozy-cat"]).toContain("Cloverhollow Plaza");
    expect(CRITTER_REGION_HINTS["sandy-crab"]).toContain("Bubblegum Bay");
    expect(CRITTER_REGION_HINTS["starry-owl"]).toContain("Whispering Woods");
    expect(BOSS_PHASE2_PROFILES.principal?.signatureLine).not.toContain("—");

    const css = readFileSync("src/ui/journal-bestiary.css", "utf8");
    expect(css).toContain("-webkit-touch-callout: none;");
    expect(css).toContain(':root[data-reduced-motion="on"]');
    const compactIdx = css.indexOf("@media (max-height: 500px)");
    expect(compactIdx).toBeGreaterThan(-1);
    const afterCompact = css.slice(compactIdx);
    for (const sel of [
      ".journal-bestiary-banner",
      ".journal-bestiary-close",
      ".journal-bestiary-filter",
      ".journal-bestiary-item",
      ".journal-bestiary-nav",
    ]) {
      expect(afterCompact).toContain(`:root[data-touch="on"] ${sel}`);
    }
    expect(afterCompact).toMatch(
      /:root\[data-touch="on"\]\s+\.journal-bestiary-banner[\s\S]*?min-height:\s*44px;/,
    );
    expect(afterCompact).toMatch(
      /:root\[data-touch="on"\]\s+\.journal-bestiary-close[\s\S]*?min-width:\s*44px;/,
    );

    const lines = (path: string): number => readFileSync(path, "utf8").trimEnd().split("\n").length;
    expect(lines("src/ui/journal-bestiary.ts")).toBeLessThan(480);
    expect(lines("src/ui/journal-shelves.ts")).toBeLessThan(300);
    expect(lines("src/ui/journal.ts")).toBeLessThan(460);
  });
});
