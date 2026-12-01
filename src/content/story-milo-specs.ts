export type MiloForeshadowBeatSpec = {
  readonly id: string;
  readonly area: string;
  readonly knot: string;
  readonly variable: string;
  readonly cutsceneId: string;
  readonly mode: "classmate" | "clue";
};

export const MILO_FORESHADOW_BEATS: readonly MiloForeshadowBeatSpec[] = [
  {
    id: "school", area: "classroom", knot: "milo_foreshadow_school",
    variable: "milo_beat_school", cutsceneId: "milo-school-sketch", mode: "classmate",
  },
  {
    id: "plaza", area: "plaza", knot: "milo_foreshadow_plaza",
    variable: "milo_beat_plaza", cutsceneId: "milo-plaza-raccoon", mode: "classmate",
  },
  {
    id: "bay", area: "bay", knot: "milo_foreshadow_bay",
    variable: "milo_beat_bay", cutsceneId: "milo-bay-wrapper", mode: "clue",
  },
  {
    id: "pass", area: "pass", knot: "milo_foreshadow_pass",
    variable: "milo_beat_pass", cutsceneId: "milo-pass-melody", mode: "clue",
  },
  {
    id: "loft", area: "milo-house", knot: "milo_foreshadow_loft",
    variable: "milo_beat_loft", cutsceneId: "milo-loft-sketch", mode: "clue",
  },
];

export type MinibossVignetteSpec = {
  readonly id: string;
  readonly bossId: string;
  readonly area: string;
  readonly knot: string;
  readonly variable: string;
  readonly cutsceneId: string;
};

export const MINIBOSS_VIGNETTES: readonly MinibossVignetteSpec[] = [
  {
    id: "mrs-flurry", bossId: "lodge-keeper", area: "pass", knot: "vignette_mrs_flurry",
    variable: "vignette_flurry_seen", cutsceneId: "miniboss-mrs-flurry",
  },
  {
    id: "ms-rowan", bossId: "art-teacher", area: "east-hall", knot: "vignette_ms_rowan",
    variable: "vignette_rowan_seen", cutsceneId: "miniboss-ms-rowan",
  },
  {
    id: "mr-bell", bossId: "principal", area: "school", knot: "vignette_mr_bell",
    variable: "vignette_bell_seen", cutsceneId: "miniboss-mr-bell",
  },
  {
    id: "ms-coral", bossId: "lifeguard", area: "bay", knot: "vignette_ms_coral",
    variable: "vignette_coral_seen", cutsceneId: "miniboss-ms-coral",
  },
  {
    id: "mr-pip", bossId: "arcade-keeper", area: "arcade", knot: "vignette_mr_pip",
    variable: "vignette_pip_seen", cutsceneId: "miniboss-mr-pip",
  },
  {
    id: "chef-mateo", bossId: "taco-chef", area: "hills", knot: "vignette_chef_mateo",
    variable: "vignette_mateo_seen", cutsceneId: "miniboss-chef-mateo",
  },
];

export type BranchSummary = {
  readonly path: string;
  readonly lines: readonly string[];
  readonly choices: readonly string[];
  readonly endInk: string;
};
