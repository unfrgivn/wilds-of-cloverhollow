import type { MinigameRecords } from "./minigame-records";

export type ValleyGameId = "claw" | "skee" | "mole" | "comet" | "cook" | "fish" | "taco";
export type ValleyGameHostCast = "arcade-keeper" | "fae" | "lifeguard" | "taco-chef";
export type ValleyGameStars = 0 | 1 | 2 | 3;
export type ValleyGameHostExpression = "happy" | "neutral" | "determined";

export type ValleyGameEntry = {
  id: ValleyGameId; title: string; location: string; hostName: string;
  hostCast: ValleyGameHostCast; best: number; bestLabel: string; stars: ValleyGameStars;
  thresholds: readonly [number, number, number]; nextGoalLabel: string;
  played: boolean; accent: string;
};

export type MinigameLedgerSummary = {
  games: readonly ValleyGameEntry[]; starsEarned: number; starsTotal: 21;
  playedCount: number; gamesTotal: 7; allMastered: boolean;
};

export type MinigameLedgerInput = {
  records?: Partial<MinigameRecords>; prizesOwned?: number; prizesTotal?: number;
};

type GameSpec = {
  id: ValleyGameId; title: string; location: string; hostName: string;
  hostCast: ValleyGameHostCast; thresholds: readonly [number, number, number];
  unit: string; accent: string;
};

const DEFAULT_PRIZES_TOTAL = 13;

const VALLEY_GAME_SPECS: readonly GameSpec[] = [
  {
    id: "claw", title: "Claw Machine", location: "Cloverhollow Arcade",
    hostName: "Mr. Pip", hostCast: "arcade-keeper",
    thresholds: [1, 6, 13], unit: "prizes", accent: "#f29ab8",
  },
  {
    id: "skee", title: "Skee-Ball", location: "Cloverhollow Arcade",
    hostName: "Mr. Pip", hostCast: "arcade-keeper",
    thresholds: [50, 150, 250], unit: "pts", accent: "#f4c96b",
  },
  {
    id: "mole", title: "Boop-a-Mole", location: "Cloverhollow Arcade",
    hostName: "Mr. Pip", hostCast: "arcade-keeper",
    thresholds: [5, 12, 20], unit: "boops", accent: "#87c78f",
  },
  {
    id: "comet", title: "Comet Cruise", location: "Cloverhollow Arcade",
    hostName: "Mr. Pip", hostCast: "arcade-keeper",
    thresholds: [5, 15, 25], unit: "stars", accent: "#8cb8f5",
  },
  {
    id: "cook", title: "Clubhouse Microwave", location: "Fae's Clubhouse",
    hostName: "Fae", hostCast: "fae",
    thresholds: [1, 3, 5], unit: "golden", accent: "#f5b07a",
  },
  {
    id: "fish", title: "Bubblegum Bay Fishing", location: "Bubblegum Bay",
    hostName: "Ms. Coral", hostCast: "lifeguard",
    thresholds: [1, 3, 5], unit: "streak", accent: "#7ecce6",
  },
  {
    id: "taco", title: "Chef Mateo's Taco Truck", location: "Clover Hills",
    hostName: "Chef Mateo", hostCast: "taco-chef",
    thresholds: [150, 330, 510], unit: "pts", accent: "#ec8e7c",
  },
];

function sanitizeCount(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

function computeStars(
  best: number,
  thresholds: readonly [number, number, number],
): ValleyGameStars {
  if (best >= thresholds[2]) return 3;
  if (best >= thresholds[1]) return 2;
  if (best >= thresholds[0]) return 1;
  return 0;
}

function formatGoal(spec: GameSpec, stars: ValleyGameStars): string {
  if (stars === 3) return "★ Champion!";
  const target = spec.thresholds[stars];
  if (spec.id === "claw") return `Next ★: ${target} ${target === 1 ? "prize" : "prizes"}`;
  return `Next ★: ${target} ${spec.unit}`;
}

/** Maps a Valley Game's earned star rank (`0..3`) to its host medallion expression. */
export function gameHostExpression(stars: ValleyGameStars): ValleyGameHostExpression {
  if (stars >= 2) return "happy";
  if (stars === 1) return "neutral";
  return "determined";
}

function buildGameEntry(spec: GameSpec, best: number, prizesTotal: number): ValleyGameEntry {
  const played = best > 0;
  const stars = computeStars(best, spec.thresholds);
  const bestLabel = !played
    ? "Not played yet"
    : spec.id === "claw"
      ? `${best}/${prizesTotal} Prizes`
      : `${best} ${spec.unit}`;
  return {
    id: spec.id, title: spec.title, location: spec.location,
    hostName: spec.hostName, hostCast: spec.hostCast,
    best, bestLabel, stars, thresholds: spec.thresholds,
    nextGoalLabel: formatGoal(spec, stars), played, accent: spec.accent,
  };
}

/** Evaluates a single Valley Game's live Star Trophy entry, or null if best <= 0. */
export function evaluateMinigameTrophy(
  game: ValleyGameId,
  best: number,
  prizesTotal?: number,
): ValleyGameEntry | null {
  const cleanBest = sanitizeCount(best);
  if (cleanBest <= 0) return null;
  const spec = VALLEY_GAME_SPECS.find((item) => item.id === game);
  const rawTotal = sanitizeCount(prizesTotal);
  const total = rawTotal > 0 ? rawTotal : DEFAULT_PRIZES_TOTAL;
  return spec === undefined ? null : buildGameEntry(spec, cleanBest, total);
}

/** Projects persisted MinigameRecords & collected arcade prizes into the 7-game Trophy Ledger. */
export function evaluateMinigameLedger(input: MinigameLedgerInput = {}): MinigameLedgerSummary {
  const records = input.records ?? {};
  const rawTotal = sanitizeCount(input.prizesTotal);
  const prizesTotal = rawTotal > 0 ? rawTotal : DEFAULT_PRIZES_TOTAL;
  const prizesOwned = sanitizeCount(input.prizesOwned);

  let starsEarned = 0;
  let playedCount = 0;

  const games: ValleyGameEntry[] = VALLEY_GAME_SPECS.map((spec) => {
    const best = spec.id === "claw" ? prizesOwned : sanitizeCount(records[spec.id]);
    const entry = buildGameEntry(spec, best, prizesTotal);
    if (entry.played) playedCount += 1;
    starsEarned += entry.stars;
    return entry;
  });

  return {
    games, starsEarned, starsTotal: 21, playedCount, gamesTotal: 7,
    allMastered: starsEarned >= 21,
  };
}
