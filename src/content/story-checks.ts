import type { Area } from "../core";
import { isArcadeGameId } from "../core/arcade";
import {
  inkVariable,
  runInk,
  setInkVariables,
  storyHasKnot,
  type InkFacts,
} from "../core/ink";
import { isStorySound } from "../core/sound";
import { field, record } from "./parsers";

/** Canonical dialogue portrait expressions paired with Track E3 (`# expr:`). */
export const STORY_EXPRESSIONS = [
  "neutral",
  "happy",
  "worried",
  "determined",
  "surprised",
] as const;

/** Canonical sprite action poses paired with Track E2 (`# pose:`). */
export const STORY_POSES = [
  "idle",
  "sit",
  "cheer",
  "shock",
  "tool_lantern",
  "tool_lasso",
  "tool_flute",
  "talk",
  "dash_lean",
] as const;

const EXPRESSION_SET: ReadonlySet<string> = new Set<string>(STORY_EXPRESSIONS);
const POSE_SET: ReadonlySet<string> = new Set<string>(STORY_POSES);
const POSE_TARGET_SET: ReadonlySet<string> = new Set([
  "fae",
  "maddie",
  "sue",
  "jordan",
  "party",
]);

export function parseStoryJson(value: unknown, file: string): Record<string, unknown> {
  field(record(value), file, "story");
  field(typeof value.inkVersion === "number", file, "story.inkVersion");
  field(Array.isArray(value.root), file, "story.root");
  return value;
}

// Every tag in a compiled story. Ink's JSON starts a tag with a "#" command
// and its text ("^..."); the closing "/#" can sit in an enclosing container
// (an inline conditional's tag closes after its branch), so a tag is the text
// right after its "#".
export function storyTags(story: Record<string, unknown>): string[] {
  const tags: string[] = [];
  const visit = (item: unknown): void => {
    if (!Array.isArray(item)) {
      if (record(item)) Object.values(item).forEach(visit);
      return;
    }
    item.forEach((child, index) => {
      if (child !== "#") {
        visit(child);
        return;
      }
      let text = "";
      for (const next of item.slice(index + 1)) {
        if (typeof next !== "string" || !next.startsWith("^")) break;
        text += next.slice(1);
      }
      tags.push(text.trim());
    });
  };
  visit(story.root);
  return tags;
}

// Every tag the story uses, checked (spec 7). `travel: <area>.<spawn>` must
// name a spawn that exists, `buy:` sells only `snack <price>`, and `prices`
// are the ticket counter's so a `trade` tag names one of its prizes at price.
export function storyTagErrors(
  tags: string[],
  areas: Record<string, Area>,
  prices: Record<string, number> = {},
  treatPrices: Record<string, number> = {},
  basketPrices?: Record<string, number>,
  seedPrices?: Record<string, number>,
  badgePrices: Record<string, number> = {},
  badgeIds: ReadonlySet<string> = new Set(),
): string[] {
  return tags.flatMap((tag) => {
    if (tag.startsWith("grade:"))
      return /^(great|good|miss)$/.test(tag.slice("grade:".length).trim())
        ? [] : [`invalid grade tag "${tag}"`];
    if (tag.startsWith("travel:")) {
      const [areaId, spawnId, ...extra] = tag.slice("travel:".length).trim().split(".");
      const area = areaId === undefined ? undefined : areas[areaId];
      const known = area !== undefined && spawnId !== undefined && extra.length === 0 &&
        area.spawns[spawnId] !== undefined;
      return known ? [] : [`unknown travel target in "${tag}"`];
    }
    if (tag.startsWith("buy:"))
      return /^buy:\s*snack\s+\d+$/.test(tag) ? [] : [`invalid buy tag "${tag}"`];
    if (tag.startsWith("buy-treat:")) {
      const match = /^buy-treat:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
      const price = match === null ? undefined : treatPrices[match[1] ?? ""];
      return price !== undefined && price === Number(match?.[2])
        ? [] : [`invalid buy-treat tag "${tag}" (not a treat at its price)`];
    }
    if (tag.startsWith("buy-basket:")) {
      const match = /^buy-basket:\s*([a-z][a-z0-9-]*)\s+([1-9]\d*)$/.exec(tag);
      if (match === null) return [`invalid buy-basket tag "${tag}"`];
      if (basketPrices === undefined) return [];
      const price = basketPrices[match[1] ?? ""];
      return price !== undefined && price === Number(match[2])
        ? [] : [`invalid buy-basket tag "${tag}" (not a basket at its price)`];
    }
    if (tag.startsWith("trade-fish:"))
      return /^trade-fish:\s*(tickets|coins)\s+[1-9]\d*$/.test(tag)
        ? [] : [`invalid trade-fish tag "${tag}"`];
    if (tag.startsWith("buy-tickets:"))
      return /^buy-tickets:\s*[1-9]\d*\s+[1-9]\d*$/.test(tag)
        ? [] : [`invalid buy-tickets tag "${tag}"`];
    if (tag.startsWith("open-decor:"))
      return /^open-decor:\s*(clubhouse|bedroom)$/.test(tag)
        ? [] : [`invalid open-decor tag "${tag}"`];
    if (tag === "open-workbench" || tag.startsWith("open-workbench:"))
      return /^open-workbench(?::\s*(garden|workbench))?$/.test(tag)
        ? [] : [`invalid open-workbench tag "${tag}"`];
    if (tag.startsWith("buy-seed:")) {
      const match = /^buy-seed:\s*([a-z][a-z0-9-]*)\s+([1-9]\d*)$/.exec(tag);
      if (match === null) return [`invalid buy-seed tag "${tag}"`];
      if (seedPrices === undefined) return [];
      const price = seedPrices[match[1] ?? ""];
      return price !== undefined && price === Number(match[2])
        ? [] : [`invalid buy-seed tag "${tag}" (not a seed at its price)`];
    }
    if (tag.startsWith("buy-badge:")) {
      const match = /^buy-badge:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
      const price = match === null ? undefined : badgePrices[match[1] ?? ""];
      return price !== undefined && price === Number(match?.[2])
        ? [] : [`invalid buy-badge tag "${tag}" (not a shop badge at its price)`];
    }
    if (tag.startsWith("gift:")) {
      if (/^gift:\s*(snack|coins)\s+[1-9]\d*$/.test(tag)) return [];
      const treatMatch = /^gift:\s*treat\s+([a-z][a-z0-9-]*)\s+([1-9]\d*)$/.exec(tag);
      if (treatMatch !== null && treatPrices[treatMatch[1] ?? ""] !== undefined) return [];
      const seedMatch = /^gift:\s*seed\s+([a-z][a-z0-9-]*)\s+([1-9]\d*)$/.exec(tag);
      const validSeed =
        seedMatch !== null &&
        (seedPrices === undefined || seedPrices[seedMatch[1] ?? ""] !== undefined);
      if (validSeed) return [];
      const badgeMatch = /^gift:\s*badge\s+([a-z][a-z0-9-]*)$/.exec(tag);
      if (badgeMatch !== null && badgeIds.has(badgeMatch[1] ?? "")) return [];
      return [`invalid gift tag "${tag}"`];
    }
    if (tag.startsWith("feed:"))
      return /^feed:\s*snack\s+[1-9]\d*$/.test(tag) ? [] : [`invalid feed tag "${tag}"`];
    if (tag.startsWith("heal:"))
      return /^heal:\s*full$/.test(tag) ? [] : [`invalid heal tag "${tag}"`];
    if (tag.startsWith("play:")) {
      const match = /^play:\s*([a-z][a-z0-9-]*)\s+\d+$/.exec(tag);
      return match !== null && isArcadeGameId(match[1] ?? "")
        ? [] : [`invalid play tag "${tag}"`];
    }
    if (tag.startsWith("shrine:")) {
      return /^shrine:\s*encore$/.test(tag) ? [] : [`invalid shrine tag "${tag}"`];
    }
    if (tag.startsWith("trade:")) {
      const match = /^trade:\s*([a-z][a-z0-9-]*)\s+(\d+)$/.exec(tag);
      const price = match === null ? undefined : prices[match[1] ?? ""];
      return price !== undefined && price === Number(match?.[2])
        ? [] : [`invalid trade tag "${tag}" (not a counter prize at its price)`];
    }
    if (tag === "ending" || tag === "credits") return [];
    if (tag.startsWith("ending") || tag.startsWith("credits"))
      return [`invalid finale tag "${tag}"`];
    if (tag.startsWith("sound:")) {
      const sound = tag.slice("sound:".length).trim();
      return isStorySound(sound) ? [] : [`unknown sound in "${tag}"`];
    }
    if (tag.startsWith("expr:")) {
      const expr = tag.slice("expr:".length).trim();
      return EXPRESSION_SET.has(expr) ? [] : [`unknown expression in "${tag}"`];
    }
    if (tag.startsWith("pose:")) {
      const tokens = tag.slice("pose:".length).trim().toLowerCase().split(/\s+/);
      const valid =
        (tokens.length === 1 && POSE_SET.has(tokens[0] ?? "")) ||
        (tokens.length === 2 &&
          POSE_TARGET_SET.has(tokens[0] ?? "") &&
          POSE_SET.has(tokens[1] ?? ""));
      return valid ? [] : [`unknown pose in "${tag}"`];
    }
    return [];
  });
}

const MILO_NAME_RE = /\bMilo\b/i;

/**
 * Verifies spec §1.2 Milo secrecy across every branch of `knots` when executed
 * from a pre-reveal Ink state (`milo_revealed = false`). Any line or choice
 * mentioning "Milo" is reported as an error.
 */
export function miloSecrecyErrors(
  story: Record<string, unknown>,
  ink: string,
  knots: readonly string[],
  facts?: InkFacts,
): string[] {
  const errors: string[] = [];
  const walk = (knot: string, currentInk: string, depth: number): void => {
    let result = runInk(story, currentInk, { type: "start", knot }, facts);
    const stepLine = (stepResult: ReturnType<typeof runInk>, path: string, step: number): void => {
      if (step > 80) return;
      if (stepResult.line !== null && MILO_NAME_RE.test(stepResult.line.text)) {
        errors.push(`${path}: leaked Milo name in "${stepResult.line.text}"`);
      }
      for (const choice of stepResult.choices) {
        if (MILO_NAME_RE.test(choice)) {
          errors.push(`${path}: leaked Milo name in choice "${choice}"`);
        }
      }
      if (stepResult.ended) return;
      if (stepResult.choices.length > 0) {
        if (depth >= 4) return;
        stepResult.choices.forEach((_, index) => {
          const picked = runInk(story, stepResult.ink, { type: "choose", index }, facts);
          stepLine(picked, `${path}[${index}]`, step + 1);
        });
        return;
      }
      const next = runInk(story, stepResult.ink, { type: "next" }, facts);
      stepLine(next, path, step + 1);
    };
    stepLine(result, knot, 0);
  };
  for (const knot of knots) {
    if (!storyHasKnot(story, knot)) {
      errors.push(`${knot}: missing knot`);
      continue;
    }
    walk(knot, ink, 0);
  }
  return errors;
}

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
    id: "school",
    area: "classroom",
    knot: "milo_foreshadow_school",
    variable: "milo_beat_school",
    cutsceneId: "milo-school-sketch",
    mode: "classmate",
  },
  {
    id: "plaza",
    area: "plaza",
    knot: "milo_foreshadow_plaza",
    variable: "milo_beat_plaza",
    cutsceneId: "milo-plaza-raccoon",
    mode: "classmate",
  },
  {
    id: "bay",
    area: "bay",
    knot: "milo_foreshadow_bay",
    variable: "milo_beat_bay",
    cutsceneId: "milo-bay-wrapper",
    mode: "clue",
  },
  {
    id: "pass",
    area: "pass",
    knot: "milo_foreshadow_pass",
    variable: "milo_beat_pass",
    cutsceneId: "milo-pass-melody",
    mode: "clue",
  },
  {
    id: "loft",
    area: "milo-house",
    knot: "milo_foreshadow_loft",
    variable: "milo_beat_loft",
    cutsceneId: "milo-loft-sketch",
    mode: "clue",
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
    id: "mrs-flurry",
    bossId: "lodge-keeper",
    area: "pass",
    knot: "vignette_mrs_flurry",
    variable: "vignette_flurry_seen",
    cutsceneId: "miniboss-mrs-flurry",
  },
  {
    id: "ms-rowan",
    bossId: "art-teacher",
    area: "east-hall",
    knot: "vignette_ms_rowan",
    variable: "vignette_rowan_seen",
    cutsceneId: "miniboss-ms-rowan",
  },
  {
    id: "mr-bell",
    bossId: "principal",
    area: "school",
    knot: "vignette_mr_bell",
    variable: "vignette_bell_seen",
    cutsceneId: "miniboss-mr-bell",
  },
  {
    id: "ms-coral",
    bossId: "lifeguard",
    area: "bay",
    knot: "vignette_ms_coral",
    variable: "vignette_coral_seen",
    cutsceneId: "miniboss-ms-coral",
  },
  {
    id: "mr-pip",
    bossId: "arcade-keeper",
    area: "arcade",
    knot: "vignette_mr_pip",
    variable: "vignette_pip_seen",
    cutsceneId: "miniboss-mr-pip",
  },
  {
    id: "chef-mateo",
    bossId: "taco-chef",
    area: "hills",
    knot: "vignette_chef_mateo",
    variable: "vignette_mateo_seen",
    cutsceneId: "miniboss-chef-mateo",
  },
];

const CULPRIT_SPOILER_RE = new RegExp(
  [
    "\\bpurple\\s+hood\\b",
    "\\bhooded\\s+kid\\b",
    "\\bculprit\\b",
    "\\bfizz(?:y|ing)?\\b",
    "\\bsoda\\b",
    "\\bmystic\\s+pond\\b",
    "\\bchaos\\s+spell\\b",
    "\\bthe\\s+boss\\b",
  ].join("|"),
  "i",
);
const LOFT_SPOILER_RE = /\bhood(?:ed)?\b|\bfizz(?:y|ing)?\b|Mystic Pond/i;

type BranchSummary = {
  readonly path: string;
  readonly lines: readonly string[];
  readonly choices: readonly string[];
  readonly endInk: string;
};

function collectKnotBranches(
  story: Record<string, unknown>,
  ink: string,
  knot: string,
  facts?: InkFacts,
): BranchSummary[] {
  const branches: BranchSummary[] = [];
  const start = runInk(story, ink, { type: "start", knot }, facts);
  const walk = (
    current: ReturnType<typeof runInk>,
    path: string,
    lines: string[],
    choices: string[],
    step: number,
  ): void => {
    const nextLines = current.line === null ? lines : [...lines, current.line.text];
    const nextChoices = current.choices.length === 0 ? choices : [...choices, ...current.choices];
    if (current.ended || step > 80) {
      branches.push({ path, lines: nextLines, choices: nextChoices, endInk: current.ink });
      return;
    }
    if (current.choices.length > 0) {
      current.choices.forEach((_, index) => {
        const picked = runInk(story, current.ink, { type: "choose", index }, facts);
        walk(picked, `${path}[${index}]`, nextLines, nextChoices, step + 1);
      });
      return;
    }
    const next = runInk(story, current.ink, { type: "next" }, facts);
    walk(next, path, nextLines, nextChoices, step + 1);
  };
  walk(start, knot, [], [], 0);
  return branches;
}

/**
 * Verifies Elevation Track E10's 5 Milo foreshadowing beats, 5 subtle journal
 * clues, and 6 empathetic mini-boss pre-battle stress vignettes:
 * - every variable starts false and flips true across all knot branches,
 * - classmate beats contain zero culprit-spoiler terms,
 * - clue beats, journal clues, and mini-boss vignettes never name Milo early.
 */
export function miloArcIntegrityErrors(
  story: Record<string, unknown>,
  ink: string,
  facts?: InkFacts,
): string[] {
  const errors: string[] = [];

  for (const beat of MILO_FORESHADOW_BEATS) {
    if (inkVariable(story, ink, beat.variable) !== false) {
      errors.push(`${beat.id}: variable ${beat.variable} must start false`);
    }
    if (!storyHasKnot(story, beat.knot)) {
      errors.push(`${beat.id}: missing knot ${beat.knot}`);
      continue;
    }
    const branches = collectKnotBranches(story, ink, beat.knot, facts);
    for (const branch of branches) {
      if (branch.lines.length === 0) {
        errors.push(`${branch.path}: emitted zero dialogue lines`);
      }
      if (inkVariable(story, branch.endInk, beat.variable) !== true) {
        errors.push(`${branch.path}: did not set ${beat.variable} = true`);
      }
      const allText = [...branch.lines, ...branch.choices].join(" ");
      if (beat.mode === "classmate" && CULPRIT_SPOILER_RE.test(allText)) {
        errors.push(`${branch.path}: classmate beat leaked culprit spoiler in "${allText}"`);
      }
      if (beat.id === "loft" && LOFT_SPOILER_RE.test(allText)) {
        errors.push(`${branch.path}: loft beat leaked hood/fizz/pond spoiler`);
      }
    }
    if (beat.mode === "clue") {
      errors.push(...miloSecrecyErrors(story, ink, [beat.knot], facts));
    }
  }

  const allCluesInk = setInkVariables(ink, {
    milo_beat_school: true,
    milo_beat_plaza: true,
    milo_beat_bay: true,
    milo_beat_pass: true,
    milo_beat_loft: true,
    milo_revealed: false,
  });
  errors.push(...miloSecrecyErrors(story, allCluesInk, ["journal"], facts));
  const journalBranches = collectKnotBranches(story, allCluesInk, "journal", facts);
  const quietClues = (journalBranches[0]?.lines ?? []).filter((line) =>
    line.startsWith("Quiet Clue:"),
  );
  if (quietClues.length !== MILO_FORESHADOW_BEATS.length) {
    errors.push(
      `journal: expected ${MILO_FORESHADOW_BEATS.length} Quiet Clue entries, ` +
        `found ${quietClues.length}`,
    );
  }

  for (const vignette of MINIBOSS_VIGNETTES) {
    if (inkVariable(story, ink, vignette.variable) !== false) {
      errors.push(`${vignette.id}: variable ${vignette.variable} must start false`);
    }
    if (!storyHasKnot(story, vignette.knot)) {
      errors.push(`${vignette.id}: missing knot ${vignette.knot}`);
      continue;
    }
    const branches = collectKnotBranches(story, ink, vignette.knot, facts);
    for (const branch of branches) {
      if (branch.lines.length === 0) {
        errors.push(`${branch.path}: emitted zero dialogue lines`);
      }
      if (inkVariable(story, branch.endInk, vignette.variable) !== true) {
        errors.push(`${branch.path}: did not set ${vignette.variable} = true`);
      }
    }
    errors.push(...miloSecrecyErrors(story, ink, [vignette.knot], facts));
  }

  return errors;
}

export function endingContentErrors(
  story: Record<string, unknown>,
  areas: Record<string, Area>,
): string[] {
  if (!storyTags(story).includes("ending")) return [];
  const bedroom = areas.bedroom;
  return [
    ...(bedroom === undefined ? ["ending requires area bedroom"] : []),
    ...(bedroom?.spawns.bed === undefined ? ["ending requires bedroom spawn bed"] : []),
    ...(storyHasKnot(story, "morning_start") ? [] : ["ending requires morning_start knot"]),
    ...(storyHasKnot(story, "mom") ? [] : ["ending requires mom knot"]),
  ];
}
