import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  createState,
  evaluateCampaignActs,
  STAR_GEM_VARIABLES,
  type State,
} from "../../src/core";
import { setInkVariables } from "../../src/core/ink";
import {
  evaluateStoryChronicle,
  evaluateStoryChronicleWithHint,
} from "../../src/core/story-chronicle";
import { campaignSignature, describeChronicleTab } from "../../src/ui/journal-chronicle-acts";
import { chunkGroups } from "../../vite.config";

const { world, fixtures } = loadContent();
const loadedFixture = fixtures["new-game"];
if (loadedFixture === undefined) throw new Error("new-game fixture missing");
const newGameFixture = loadedFixture;

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  const match = ordered.find((group) => group.test.test(modulePath));
  return match?.name ?? null;
}

function makeState(options?: {
  variables?: Record<string, boolean | number>;
  critters?: Partial<State["critters"]>;
  stickers?: string[];
  partyIds?: ("maddie" | "sue" | "jordan")[];
}): State {
  const base = createState(world, {
    ...newGameFixture,
    ...(options?.partyIds !== undefined ? { party: options.partyIds } : {}),
  });
  const ink =
    options?.variables !== undefined ? setInkVariables(base.ink, options.variables) : base.ink;
  const critters: State["critters"] = { ...base.critters };
  if (options?.critters !== undefined) {
    for (const [id, mood] of Object.entries(options.critters)) {
      if (mood !== undefined) critters[id] = mood;
    }
  }
  return {
    ...base,
    ink,
    critters,
    stickers: options?.stickers ?? base.stickers,
  };
}

describe("Milestone 337: 4-Act Campaign Chapter Tracker Tab in Valley Chronicle", () => {
  it("evaluates fresh, mid-Act 2, Act 3 & 100% complete post-finale campaign states", () => {
    // 1. Fresh game: Act 1 active, 0/16 beats, Acts 2-4 upcoming.
    const fresh = evaluateCampaignActs(world, makeState());
    expect(fresh.currentAct).toBe(1);
    expect(fresh.beatsDone).toBe(0);
    expect(fresh.beatsTotal).toBe(16);
    expect(fresh.complete).toBe(false);
    expect(fresh.acts.map((a) => a.status)).toEqual(["active", "upcoming", "upcoming", "upcoming"]);
    expect(fresh.acts.map((a) => a.doneCount)).toEqual([0, 0, 0, 0]);
    expect(fresh.acts.map((a) => a.castIds)).toEqual([
      ["fae", "maddie"],
      ["fae", "maddie", "sue"],
      ["fae", "maddie", "sue", "jordan"],
      ["fae", "maddie", "sue", "jordan"],
    ]);
    expect(fresh.acts.map((a) => a.accent)).toEqual(["#7ec47f", "#7ecce6", "#f4c96b", "#b89ce8"]);

    // 2. Mid-Act 2: Act 1 done (4/4), Sue joined + Ms. Coral calmed (2/4), Acts 3-4 upcoming.
    const act2State = makeState({
      variables: {
        club_open: true,
        has_lasso: true,
        has_flute: true,
        bay_road_open: true,
        sue_joined: true,
        milo_revealed: false,
      },
      critters: {
        "fountain-frog": "calm",
        "arcade-keeper": "calm",
        principal: "calm",
        "art-teacher": "calm",
        "taco-chef": "calm",
        lifeguard: "calm",
      },
      partyIds: ["maddie", "sue"],
    });
    const midAct2 = evaluateCampaignActs(world, act2State);
    expect(midAct2.currentAct).toBe(2);
    expect(midAct2.beatsDone).toBe(6);
    expect(midAct2.beatsTotal).toBe(16);
    expect(midAct2.complete).toBe(false);
    expect(midAct2.acts.map((a) => a.status)).toEqual(["done", "active", "upcoming", "upcoming"]);
    expect(midAct2.acts.map((a) => a.doneCount)).toEqual([4, 2, 0, 0]);
    expect(campaignSignature(midAct2)).not.toBe(campaignSignature(fresh));

    // 3. Mid-Act 3: Acts 1-2 done, Jordan + Lantern + Mrs. Flurry + Crystal Cavern mural done.
    const act3State = makeState({
      variables: {
        club_open: true,
        story_time: true,
        has_lasso: true,
        has_flute: true,
        bay_road_open: true,
        sue_joined: true,
        treasure_found: true,
        island_shells_solved: true,
        bay_trail_open: true,
        gull_calmed: true,
        jordan_joined: true,
        has_lantern: true,
        cavern_bridge_lit: true,
        cavern_deep_cleared: true,
        milo_revealed: false,
      },
      critters: { "lodge-keeper": "calm", "quartz-guardian": "calm" },
    });
    const midAct3 = evaluateCampaignActs(world, act3State);
    expect(midAct3.currentAct).toBe(3);
    expect(midAct3.beatsDone).toBe(10);
    expect(midAct3.complete).toBe(false);
    expect(midAct3.acts.map((a) => a.status)).toEqual(["done", "done", "active", "upcoming"]);
    expect(midAct3.acts.map((a) => a.doneCount)).toEqual([4, 4, 2, 0]);

    // 4. 100% Complete post-finale: all 16/16 beats done, Milo revealed, all 7 Star Gems found.
    const allGems: Record<string, boolean> = Object.fromEntries(
      STAR_GEM_VARIABLES.map((gem) => [gem, true]),
    );
    const completeState = makeState({
      variables: {
        club_open: true,
        story_time: true,
        has_lasso: true,
        has_flute: true,
        bay_road_open: true,
        sue_joined: true,
        treasure_found: true,
        island_shells_solved: true,
        bay_trail_open: true,
        gull_calmed: true,
        jordan_joined: true,
        has_lantern: true,
        cavern_bridge_lit: true,
        cavern_deep_cleared: true,
        fridge_fixed: true,
        garden_planted: true,
        hollow_crest_awakened: true,
        seal_open: true,
        starlight_nexus_cleared: true,
        milo_revealed: true,
        festival_toast_done: true,
        ...allGems,
      },
      critters: {
        "lodge-keeper": "calm",
        "quartz-guardian": "calm",
        "moon-owl": "calm",
        "dream-stag": "calm",
        "hooded-kid": "calm",
      },
    });
    const complete = evaluateCampaignActs(world, completeState);
    expect(complete.currentAct).toBe(4);
    expect(complete.beatsDone).toBe(16);
    expect(complete.beatsTotal).toBe(16);
    expect(complete.complete).toBe(true);
    expect(complete.acts.map((a) => a.status)).toEqual(["done", "done", "done", "done"]);
    expect(complete.acts[3]?.beats[1]?.label).toBe("Reunite with Milo beneath the Ancient Tree");

    // Chronicle wrappers attach `campaign` automatically without extra call-site wiring.
    const chronicle = evaluateStoryChronicleWithHint(world, completeState);
    expect(chronicle.campaign).toEqual(complete);
    const tabCopy = describeChronicleTab("campaign", chronicle);
    expect(tabCopy.tabLabels.campaign).toBe("4-Act Story · 16/16");
    expect(tabCopy.countText).toBe("★ All 4 Acts Complete!");
    expect(tabCopy.gridLabel).toBe("Four-act story campaign");
    expect(tabCopy.complete).toBe(true);
  });

  it("enforces strict §1.2 Milo secrecy pre-reveal even with Acts 1-3 & Forest Seal", () => {
    const preRevealState = makeState({
      variables: {
        club_open: true,
        story_time: true,
        has_lasso: true,
        has_flute: true,
        bay_road_open: true,
        sue_joined: true,
        treasure_found: true,
        island_shells_solved: true,
        bay_trail_open: true,
        gull_calmed: true,
        jordan_joined: true,
        has_lantern: true,
        cavern_bridge_lit: true,
        cavern_spring_found: true,
        cavern_deep_cleared: true,
        fridge_fixed: true,
        garden_planted: true,
        hollow_crest_awakened: true,
        found_mist_way: true,
        seal_open: true,
        starlight_nexus_cleared: true,
        heard_wish: true,
        milo_beat_school: true,
        milo_beat_plaza: true,
        milo_beat_bay: true,
        milo_beat_pass: true,
        milo_beat_loft: true,
        milo_revealed: false,
      },
      critters: {
        "lodge-keeper": "calm",
        "quartz-guardian": "calm",
        "moon-owl": "calm",
        "dream-stag": "calm",
      },
    });
    const campaign = evaluateCampaignActs(world, preRevealState);
    expect(campaign.currentAct).toBe(4);
    expect(campaign.beatsDone).toBe(13);
    expect(campaign.acts[3]?.beats[1]?.label).toBe(
      "Reach the Ancient Tree & calm the Purple Hood",
    );
    expect(JSON.stringify(campaign)).not.toMatch(/milo/i);

    const chronicle = evaluateStoryChronicle(world, preRevealState);
    expect(JSON.stringify(chronicle)).not.toMatch(/milo/i);
    const copy = describeChronicleTab("campaign", chronicle);
    expect(JSON.stringify(copy)).not.toMatch(/milo/i);
  });

  it("enforces line caps, chunk routing, touch/reduced-motion/focus CSS & global src/ gate", () => {
    expect(routeModule("/repo/src/core/campaign-acts.ts")).toBe("core-engine");
    expect(routeModule("/repo/src/ui/journal-chronicle-acts.ts")).toBe("ui-journal-modals");

    expect(lineCount("src/core/campaign-acts.ts")).toBeLessThan(250);
    expect(lineCount("src/ui/journal-chronicle.ts")).toBeLessThan(340);
    expect(lineCount("src/ui/journal-chronicle-acts.ts")).toBeLessThan(140);
    expect(lineCount("src/ui/journal-chronicle-acts.css")).toBeLessThan(190);

    const actsCss = readFileSync("src/ui/journal-chronicle-acts.css", "utf8");
    expect(actsCss).toContain("-webkit-touch-callout: none;");
    expect(actsCss).toContain(".journal-act-card:focus-visible");
    expect(actsCss).toContain("outline: 3px solid #6b9e56;");
    expect(actsCss).toContain("@media (hover: hover) and (pointer: fine)");
    expect(actsCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(actsCss).toContain(':root[data-reduced-motion="on"]');

    const actsTs = readFileSync("src/ui/journal-chronicle-acts.ts", "utf8");
    expect(actsTs).not.toMatch(/<text\b/i);
    expect(actsTs).toContain('setAttribute(bar, "role", "progressbar")');
    expect(actsTs).toContain('gridLabel: "Four-act story campaign"');

    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay <= 600 lines (got ${lines})`).toBeLessThanOrEqual(600);
    }
  });
});
