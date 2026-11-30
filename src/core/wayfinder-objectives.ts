import type { State } from "./types";
import {
  resolveAreaPoint,
  type AnchorSpec,
  type GraphWorld,
  type WayfinderObjective,
} from "./wayfinder-graph";

export type ObjectiveState = Pick<State, "area" | "critters" | "finale" | "ink" | "player">;

export type GoalBuilder = (
  area: string,
  anchors: readonly AnchorSpec[],
  label: string,
  maddieHint: string,
) => WayfinderObjective;

export function makeObjective(
  world: GraphWorld,
  area: string,
  anchors: readonly AnchorSpec[],
  label: string,
  maddieHint: string,
): WayfinderObjective {
  return {
    area,
    targetPoint: resolveAreaPoint(world, area, anchors),
    label,
    maddieHint,
    complete: false,
  };
}

/**
 * Resolves mandatory Act 1..4 expansion dungeon & boss objectives cleanly so
 * every target area is reachable via `findAreaRoute` at its current story stage.
 * Strictly honors §1.2 secrecy: zero Milo references anywhere in this module.
 */
export function resolveLateAct1Objective(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
  goal: GoalBuilder,
): WayfinderObjective | null {
  if (!calmed("custodian")) {
    return goal(
      "school-basement",
      [{ kind: "critter", id: "custodian" }, { kind: "interactable", id: "basement-mural" }],
      "School Basement",
      "Meow! Let's head down to the School Basement off the East Hall and calm Caretaker Bramble!",
    );
  }
  if (!calmed("mill-keeper")) {
    if (isSet("mill_gears_solved")) {
      return goal(
        "mill-loft",
        [{ kind: "critter", id: "mill-keeper" }, { kind: "interactable", id: "mill-loft-ledger" }],
        "Old Mill Bell Loft",
        "Meow! The mill loft ladder is open — let's calm Millkeeper Bram upstairs!",
      );
    }
    return goal(
      "mill-gearhouse",
      [
        { kind: "interactable", id: "gearhouse-gears" },
        { kind: "interactable", id: "gearhouse-flour-notes" },
      ],
      "Old Cloverhollow Mill",
      "Meow! Let's explore Old Cloverhollow Mill past the playing field and unlock the Bell Loft!",
    );
  }
  if (!isSet("mill_bell_keepsake")) {
    return goal(
      "mill-loft",
      [{ kind: "interactable", id: "mill-brass-bell" }],
      "Mill Bell Treasure Chest",
      "Meow! Let's open the glowing treasure chest in the Bell Loft for the Brass Mill Bell!",
    );
  }
  if (!calmed("taco-chef")) {
    const anchors: AnchorSpec[] = isSet("taco_chef_out")
      ? [{ kind: "critter", id: "taco-chef" }, { kind: "interactable", id: "taco-flyer" }]
      : [{ kind: "interactable", id: "taco-flyer" }, { kind: "critter", id: "taco-chef" }];
    return goal(
      "hills",
      anchors,
      "Clover Hills",
      isSet("taco_chef_out")
        ? "Meow! Let's calm Chef Mateo in Clover Hills before heading east!"
        : "Meow! Let's check the taco truck flyer in Clover Hills for Chef Mateo!",
    );
  }
  return null;
}

export function resolveAct2ExpansionObjective(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
  goal: GoalBuilder,
): WayfinderObjective | null {
  if (!calmed("harbor-master")) {
    return goal(
      "kelp-cove",
      [
        { kind: "critter", id: "harbor-master" },
        { kind: "interactable", id: "harbor-master-logbook" },
      ],
      "Whispering Kelp Cove",
      "Meow! Let's visit Whispering Kelp Cove east of the bay and calm Captain Anchor!",
    );
  }
  if (!isSet("island_shells_solved")) {
    return goal(
      "island",
      [{ kind: "interactable", id: "island-shells" }],
      "Starlight Island",
      "Meow! Let's row out with Sue to Starlight Island and play the seashell chime!",
    );
  }
  if (!calmed("glass-sculptor")) {
    if (isSet("grotto_vault_solved")) {
      return goal(
        "grotto-heart",
        [
          { kind: "critter", id: "glass-sculptor" },
          { kind: "interactable", id: "glass-sculptor-roll" },
        ],
        "Pearl Chorus Sanctuary",
        "Meow! Let's calm Sculptor Marina inside the Pearl Chorus Sanctuary!",
      );
    }
    if (isSet("grotto_entry_solved")) {
      return goal(
        "grotto-vault",
        [{ kind: "interactable", id: "grotto-vault-mural" }],
        "Echo Tide Vault",
        "Meow! Let's solve the Echo Tide Vault shells in Sunken Sea-Glass Grotto!",
      );
    }
    return goal(
      "grotto-entry",
      [{ kind: "interactable", id: "grotto-entry-tablet" }],
      "Sunken Sea-Glass Grotto",
      "Meow! Let's descend into Sunken Sea-Glass Grotto beneath Starlight Island!",
    );
  }
  if (!isSet("sea_glass_pearl")) {
    return goal(
      "grotto-heart",
      [{ kind: "interactable", id: "sea-glass-chorus-pearl" }],
      "Sanctuary Treasure Chest",
      "Meow! Open the glowing chest in Pearl Chorus Sanctuary for the Sea-Glass Chorus Pearl!",
    );
  }
  return null;
}

export function resolveAct3CavernDeepObjective(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
  goal: GoalBuilder,
): WayfinderObjective | null {
  if (calmed("quartz-guardian")) {
    if (!isSet("prism_tuning_fork")) {
      return goal(
        "cavern-heart",
        [{ kind: "interactable", id: "prism-tuning-fork" }],
        "Geode Treasure Chest",
        "Meow! Open the glowing chest on the northern pedestal for the Prism Tuning Fork!",
      );
    }
    return null;
  }
  if (isSet("cavern_resonance_solved")) {
    return goal(
      "cavern-heart",
      [
        { kind: "critter", id: "quartz-guardian" },
        { kind: "interactable", id: "geode-heart-crystal" },
      ],
      "Geode Heart Chamber",
      "Meow! Let's calm the Quartz Guardian Stag in Crystal Cavern's Geode Heart Chamber!",
    );
  }
  if (isSet("cavern_mirrors_solved")) {
    return goal(
      "cavern-resonance",
      [{ kind: "interactable", id: "cavern-resonance-slate" }],
      "Chime Waterfall Vault",
      "Meow! Let's solve the 4-party Chime Waterfall Vault deep inside Crystal Cavern!",
    );
  }
  return goal(
    "cavern-mirrors",
    [{ kind: "interactable", id: "cavern-mirrors-tablet" }],
    "Hall of UV Prisms",
    "Meow! Let's venture deeper into Crystal Cavern's Hall of UV Prisms!",
  );
}

export function resolveAct4CanopyObjective(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
  goal: GoalBuilder,
): WayfinderObjective | null {
  if (isSet("starlight_nexus_cleared") || calmed("dream-stag")) return null;
  if (isSet("canopy_lock_solved")) {
    return goal(
      "starlight-nexus",
      [
        { kind: "critter", id: "dream-stag" },
        { kind: "interactable", id: "fairy-blessing-well" },
      ],
      "Heartwood Sanctuary Gate",
      "Meow! Let's calm the Dreamweaver Stag at the Heartwood Sanctuary Gate!",
    );
  }
  if (isSet("root_labyrinth_solved")) {
    return goal(
      "canopy-bridges",
      [{ kind: "interactable", id: "canopy-plaque" }],
      "Starlight Canopy Walk",
      "Meow! Let's cross Starlight Canopy Walk with all four friends together!",
    );
  }
  return goal(
    "root-entry",
    [
      { kind: "interactable", id: "root-prisms-sign" },
      { kind: "interactable", id: "root-lore" },
    ],
    "Woven Root Labyrinth",
    "Meow! Let's enter the Root Labyrinth archway southeast of Misty Path's bell-flower seal!",
  );
}
