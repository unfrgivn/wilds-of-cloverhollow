import { starGemsFound } from "./journal-progress";
import type { State, World } from "./types";

export type CampaignActNumber = 1 | 2 | 3 | 4;
export type CampaignActStatus = "upcoming" | "active" | "done";
export type CampaignActCastId = "fae" | "maddie" | "sue" | "jordan";

export type CampaignBeat = {
  id: string;
  label: string;
  done: boolean;
};

export type CampaignActEntry = {
  act: CampaignActNumber;
  title: string;
  region: string;
  accent: string;
  castIds: readonly CampaignActCastId[];
  status: CampaignActStatus;
  doneCount: number;
  totalCount: number;
  beats: readonly CampaignBeat[];
};

export type CampaignActsSummary = {
  currentAct: CampaignActNumber;
  beatsDone: number;
  beatsTotal: number;
  complete: boolean;
  acts: readonly CampaignActEntry[];
};

export type CampaignActsWorld = Pick<World, "storyVariable">;
export type CampaignActsState = Pick<State, "ink"> &
  Partial<Pick<State, "stickers" | "party" | "critters">>;

type RawActDraft = {
  act: CampaignActNumber;
  title: string;
  region: string;
  accent: string;
  castIds: readonly CampaignActCastId[];
  beats: readonly CampaignBeat[];
};

/**
 * Evaluates Cloverhollow's woven 4-Act JRPG campaign (16 critical-path beats across
 * all 16 bosses, Old Mill, Sunken Sea-Glass Grotto, 4-Room Crystal Cavern, Hot Springs,
 * Ancient Hollow, Root Labyrinth & Canopy, Ancient Tree Finale, Sanctuary Jubilee &
 * 7 Star Gems) with strict spec §1.2 pre-reveal Milo secrecy.
 */
export function evaluateCampaignActs(
  world: CampaignActsWorld,
  state: CampaignActsState,
): CampaignActsSummary {
  const isSet = (flag: string): boolean => world.storyVariable(state.ink, flag) === true;
  const isCalmed = (critterId: string, stickerId?: string): boolean =>
    state.critters?.[critterId] === "calm" ||
    (state.stickers?.includes(stickerId ?? critterId) ?? false);
  const hasParty = (memberId: CampaignActCastId): boolean =>
    state.party?.some((member) => member.id === memberId) ?? false;

  const revealed = isSet("milo_revealed");
  const forestClear = world.storyVariable(state.ink, "forest_fizzy") === false;
  const gems = starGemsFound(world, state);

  const drafts: readonly RawActDraft[] = [
    {
      act: 1,
      title: "Cloverhollow",
      region: "Town, School, Mill & Hills",
      accent: "#7ec47f",
      castIds: ["fae", "maddie"],
      beats: [
        {
          id: "act1-fountain-club",
          label: "Calm Fountain Frog & open the Tree House",
          done: isSet("club_open") || isCalmed("fountain-frog"),
        },
        {
          id: "act1-pip-bell",
          label: "Calm Mr. Pip & Principal Mr. Bell",
          done: (isCalmed("arcade-keeper") && isCalmed("principal")) || isSet("story_time"),
        },
        {
          id: "act1-tools",
          label: "Earn Rainbow Lasso & Harmony Flute",
          done: isSet("has_lasso") && isSet("has_flute"),
        },
        {
          id: "act1-east-road",
          label: "Calm Rowan, Bramble, Mill & Mateo for East Road",
          done: isSet("bay_road_open") ||
            (isCalmed("art-teacher") && isCalmed("taco-chef") &&
              isCalmed("custodian") && isCalmed("mill-keeper")),
        },
      ],
    },
    {
      act: 2,
      title: "Bubblegum Bay",
      region: "East Road, Cove, Grotto & Trail",
      accent: "#7ecce6",
      castIds: ["fae", "maddie", "sue"],
      beats: [
        {
          id: "act2-sue",
          label: "Walk East Road & recruit Sue",
          done: isSet("sue_joined") || hasParty("sue"),
        },
        {
          id: "act2-coral",
          label: "Calm Ms. Coral at Bubblegum Bay",
          done: isCalmed("lifeguard") || isSet("bay_trail_open"),
        },
        {
          id: "act2-treasure-island",
          label: "Clear Kelp Cove, Treasure, Island & Sea-Glass Grotto",
          done: isSet("bay_trail_open") ||
            (isSet("treasure_found") && isSet("island_shells_solved") &&
              isCalmed("harbor-master") && isCalmed("glass-sculptor")),
        },
        {
          id: "act2-gull",
          label: "Calm Lookout Gull on Cliffside Trail",
          done: isSet("gull_calmed") || isCalmed("gull", "lookout-gull"),
        },
      ],
    },
    {
      act: 3,
      title: "Pinecone Pass & Woods",
      region: "Pass, Cavern, Hollow & Woods",
      accent: "#f4c96b",
      castIds: ["fae", "maddie", "sue", "jordan"],
      beats: [
        {
          id: "act3-jordan-flurry",
          label: "Recruit Jordan, Lantern & calm Mrs. Flurry",
          done: isSet("has_lantern") &&
            (isCalmed("lodge-keeper") || isSet("lodge_open") || isSet("found_old_trail")),
        },
        {
          id: "act3-cavern",
          label: "Clear Crystal Cavern & Quartz Guardian Stag",
          done: isSet("found_old_trail") ||
            (isSet("cavern_bridge_lit") &&
              (isCalmed("quartz-guardian") || isSet("cavern_deep_cleared"))),
        },
        {
          id: "act3-starey-owl",
          label: "Calm Starey Owl & awaken Ancient Hollow Crest",
          done: isSet("found_mist_way") ||
            (isCalmed("moon-owl", "starry-owl") && isSet("hollow_crest_awakened")),
        },
        {
          id: "act3-clubhouse-fixup",
          label: "Complete the Clubhouse Fix-Up",
          done: (isSet("fridge_fixed") && isSet("garden_planted")) || isSet("found_mist_way"),
        },
      ],
    },
    {
      act: 4,
      title: "Enchanted Forest",
      region: "Misty Path, Canopy & Jubilee",
      accent: "#b89ce8",
      castIds: ["fae", "maddie", "sue", "jordan"],
      beats: [
        {
          id: "act4-forest-seal",
          label: "Unseal Misty Path & calm Dreamweaver Stag",
          done: isSet("starlight_nexus_cleared") || isCalmed("dream-stag") ||
            revealed || isSet("festival_toast_done"),
        },
        {
          id: "act4-ancient-tree",
          label: revealed
            ? "Reunite with Milo beneath the Ancient Tree"
            : "Reach the Ancient Tree & calm the Purple Hood",
          done: revealed || isCalmed("hooded-kid") || forestClear,
        },
        {
          id: "act4-jubilee",
          label: "Celebrate the Sanctuary Jubilee",
          done: isSet("festival_toast_done"),
        },
        {
          id: "act4-star-gems",
          label: "Gather all 7 Star Gems for Grandpa Barnaby",
          done: gems.found >= gems.total || isSet("gem_reward_all"),
        },
      ],
    },
  ];

  const counts = drafts.map((draft) => ({
    act: draft.act,
    doneCount: draft.beats.filter((beat) => beat.done).length,
    totalCount: draft.beats.length,
  }));

  const firstIncomplete = counts.find((entry) => entry.doneCount < entry.totalCount)?.act;
  let highestStartedIncomplete: CampaignActNumber | undefined;
  for (const entry of counts) {
    if (entry.doneCount > 0 && entry.doneCount < entry.totalCount) {
      highestStartedIncomplete = entry.act;
    }
  }
  const currentAct: CampaignActNumber = highestStartedIncomplete ?? firstIncomplete ?? 4;

  const acts: CampaignActEntry[] = drafts.map((draft, index) => {
    const doneCount = counts[index]?.doneCount ?? 0;
    const totalCount = counts[index]?.totalCount ?? draft.beats.length;
    const status: CampaignActStatus =
      doneCount >= totalCount
        ? "done"
        : draft.act === firstIncomplete || doneCount > 0
          ? "active"
          : "upcoming";
    return {
      act: draft.act,
      title: draft.title,
      region: draft.region,
      accent: draft.accent,
      castIds: draft.castIds,
      status,
      doneCount,
      totalCount,
      beats: draft.beats,
    };
  });

  const beatsDone = acts.reduce((sum, act) => sum + act.doneCount, 0);
  const beatsTotal = acts.reduce((sum, act) => sum + act.totalCount, 0);
  return {
    currentAct,
    beatsDone,
    beatsTotal,
    complete: beatsTotal > 0 && beatsDone >= beatsTotal,
    acts,
  };
}
