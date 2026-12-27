export type BossChestSpec = {
  area: string;
  interactableId: string;
  critter: string;
  variable: string;
};

export const BOSS_CHEST_SPECS: readonly BossChestSpec[] = [
  {
    area: "cavern-heart",
    interactableId: "prism-tuning-fork",
    critter: "quartz-guardian",
    variable: "prism_tuning_fork",
  },
  {
    area: "mill-loft",
    interactableId: "mill-brass-bell",
    critter: "mill-keeper",
    variable: "mill_bell_keepsake",
  },
  {
    area: "grotto-heart",
    interactableId: "sea-glass-chorus-pearl",
    critter: "glass-sculptor",
    variable: "sea_glass_pearl",
  },
];
