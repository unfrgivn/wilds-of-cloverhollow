export type StoryGuidance = {
  chapter: string;
  whatToDo: string;
};

const guide = (chapter: string, whatToDo: string): StoryGuidance => ({ chapter, whatToDo });

/**
 * Maps mandatory Act 1..4 expansion dungeon & boss steps to chapter badges and
 * actionable "what to do" text. Strictly honors §1.2 secrecy (zero Milo mentions).
 */
export function resolveLateAct1Guidance(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
): StoryGuidance | null {
  if (!calmed("custodian")) {
    return guide(
      "Act 1",
      "Head down to the School Basement off the East Hall and calm Caretaker Bramble.",
    );
  }
  if (!calmed("mill-keeper")) {
    return guide(
      "Act 1",
      isSet("mill_gears_solved")
        ? "Climb the unlocked Bell Loft ladder in Old Cloverhollow Mill and calm Millkeeper Bram."
        : "Head to Old Cloverhollow Mill past the playing field and unlock the Bell Loft.",
    );
  }
  if (!isSet("mill_bell_keepsake")) {
    return guide(
      "Act 1",
      "Open the glowing treasure chest in the Mill Bell Loft to claim the Brass Mill Bell.",
    );
  }
  if (!calmed("taco-chef")) {
    return guide(
      "Act 1",
      isSet("taco_chef_out")
        ? "Approach and calm Chef Mateo in Clover Hills to clear the east road."
        : "Head to Clover Hills past Meadow Park, inspect the taco flyer, and calm Chef Mateo.",
    );
  }
  return null;
}

export function resolveAct2ExpansionGuidance(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
): StoryGuidance | null {
  if (!calmed("harbor-master")) {
    return guide(
      "Act 2",
      "Head into Whispering Kelp Cove east of Bubblegum Bay and calm Captain Anchor.",
    );
  }
  if (!isSet("island_shells_solved")) {
    return guide(
      "Act 2",
      "Row with Sue from the south pier to Starlight Island and solve the seashell chime.",
    );
  }
  if (!calmed("glass-sculptor")) {
    if (isSet("grotto_vault_solved")) {
      return guide(
        "Act 2",
        "Enter the Pearl Chorus Sanctuary in Sea-Glass Grotto and calm Sculptor Marina.",
      );
    }
    if (isSet("grotto_entry_solved")) {
      return guide(
        "Act 2",
        "Solve the pearl shells and seashell bell in Sunken Sea-Glass Grotto's Echo Tide Vault.",
      );
    }
    return guide(
      "Act 2",
      "Enter Sunken Sea-Glass Grotto beneath Starlight Island and open the tide-lock gate.",
    );
  }
  if (!isSet("sea_glass_pearl")) {
    return guide(
      "Act 2",
      "Open the glowing treasure chest in Pearl Chorus Sanctuary for the Sea-Glass Chorus Pearl.",
    );
  }
  return null;
}

export function resolveAct3CavernDeepGuidance(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
): StoryGuidance | null {
  if (calmed("quartz-guardian")) {
    if (!isSet("prism_tuning_fork")) {
      return guide(
        "Act 3",
        "Open the glowing treasure chest in Geode Heart Chamber to claim the Prism Tuning Fork.",
      );
    }
    return null;
  }
  if (isSet("cavern_resonance_solved")) {
    return guide(
      "Act 3",
      "Step into Crystal Cavern's Geode Heart Chamber and calm the Quartz Guardian Stag.",
    );
  }
  if (isSet("cavern_mirrors_solved")) {
    return guide(
      "Act 3",
      "Hold the 4-party plates and play the 5-note flute chord in Chime Waterfall Vault.",
    );
  }
  return guide(
    "Act 3",
    "Venture deeper into Crystal Cavern's Hall of UV Prisms and light both violet receivers.",
  );
}

export function resolveAct4CanopyGuidance(
  isSet: (variable: string) => boolean,
  calmed: (id: string) => boolean,
): StoryGuidance | null {
  if (isSet("starlight_nexus_cleared") || calmed("dream-stag")) return null;
  if (isSet("canopy_lock_solved")) {
    return guide(
      "Finale",
      "Approach and calm the Dreamweaver Stag at the Heartwood Sanctuary Gate.",
    );
  }
  if (isSet("root_labyrinth_solved")) {
    return guide(
      "Finale",
      "Cross Starlight Canopy Walk and hold the Four-Seasons companion plates together.",
    );
  }
  return guide(
    "Finale",
    "Enter the Root Labyrinth archway southeast of Misty Path's seal and clear the prisms.",
  );
}
