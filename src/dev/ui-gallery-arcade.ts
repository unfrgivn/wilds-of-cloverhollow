import type { BattleTalk } from "../core";
import type { AtlasImage } from "../ui/atlas";
import {
  talkChoicesShown, type BattleCheckView, type BattleCommand, type BattleHudView,
  type CommandMenuView, type FeelingBubbleView, type TimingGrade, type WindUpView,
} from "../ui/battle";

const FROG_RING = { x: 600, y: 170, radius: 74, progress: 0.62, target: 0.65 };
const FAE_RING = { x: 190, y: 300, radius: 66, progress: 0.38, target: 0.5 };

const FEELING_COMMANDS: readonly BattleCommand[] = [
  { id: "soothe", label: "Soothe", detail: null, disabled: false, feeling: null },
  { id: "play", label: "Play", detail: null, disabled: false, feeling: "zoomy" },
  { id: "cast", label: "Cast", detail: "reeling in", disabled: true, feeling: null },
  { id: "snack", label: "Snack", detail: "×2", disabled: false, feeling: null },
  { id: "run", label: "Run", detail: null, disabled: false, feeling: null },
];

const WIND_UP_COMMANDS: readonly BattleCommand[] = [
  { id: "soothe", label: "Soothe", detail: null, disabled: false, feeling: "grumpy" },
  { id: "play", label: "Play", detail: null, disabled: false, feeling: null },
  { id: "cast", label: "Cast", detail: "reeling in", disabled: true, feeling: null },
  { id: "snack", label: "Snack", detail: "×2", disabled: false, feeling: "hungry" },
  { id: "run", label: "Run", detail: null, disabled: false, feeling: null },
];

const TRACE_POINTS = [
  { x: 120, y: 160 }, { x: 330, y: 180 }, { x: 520, y: 370 },
  { x: 730, y: 250 }, { x: 870, y: 700 },
];

export function buildGalleryBattleHudView(
  state: string, battleState: boolean, talk: BattleTalk | null,
): BattleHudView {
  return {
    visible: battleState && state !== "battle-reward" && !talkChoicesShown(talk),
    energy: 3, energyMax: state === "battle-windup" ? 12 : 5,
    level: state === "battle-windup" ? 6 : 1, calm: 0.45,
    critterName: state === "battle-windup" ? "Grumpy Gull"
      : state === "battle-echo" ? "Bouncy Lamb" : "Fizzy Frog",
    sparkle: state === "battle-together" ? { count: 3, max: 3, ready: true } : null,
    fluteAssist: state === "battle-together"
      ? { available: true, label: "Flute Friends", kind: "both" } : null,
    burstSoften: 0,
    lassoAssist: state === "battle-together" ? { available: true, windUp: false } : null,
    lassoSteady: false,
  };
}

export function buildGalleryCommandMenuView(state: string, friends: number): CommandMenuView {
  const commandList: BattleCommand[] = [
    { id: "soothe", label: "Soothe", detail: null, disabled: false, feeling: null },
    { id: "play", label: "Play", detail: "resting", disabled: true, feeling: null },
    ...Array.from({ length: friends - 1 }, (_, index) => ({
      id: `friend-${index}`, label: ["Whistle", "Dig", "Dance"][index % 3] ?? "Help",
      detail: null, disabled: false, feeling: null,
    })),
    { id: "snack", label: "Snack", detail: "×2", disabled: false, feeling: null },
    { id: "run", label: "Run", detail: null, disabled: false, feeling: null },
  ];
  const feelings = state === "battle-feelings";
  const together = state === "battle-together";
  const windUp = state === "battle-windup";
  return {
    visible: state === "battle-command" || feelings || together || windUp,
    selected: feelings || together ? 1 : windUp ? 0 : 2,
    commands: feelings || together
      ? [...FEELING_COMMANDS]
      : windUp ? [...WIND_UP_COMMANDS] : commandList,
  };
}

export function buildGalleryFeelingBubble(
  state: string, cloudAt: { x: number; y: number },
): FeelingBubbleView | null {
  if (state === "battle-feelings" || state === "battle-together") {
    return {
      now: { id: "zoomy", label: "Zoomy" }, next: "curious", later: "hungry",
      answered: false, ...cloudAt,
    };
  }
  if (state === "battle-feelings-heart") {
    return {
      now: { id: "zoomy", label: "Zoomy" }, next: "curious", later: null,
      answered: true, ...cloudAt,
    };
  }
  return null;
}

export function buildGalleryWindUpBubbles(
  state: string, cloudAt: { x: number; y: number },
): WindUpView | null {
  if (state !== "battle-windup") return null;
  return {
    bubbles: [
      { id: "grumpy", label: "Grumpy", popped: false },
      { id: "hungry", label: "Hungry", popped: false },
    ],
    ...cloudAt,
  };
}

function ringCheck(ring: typeof FROG_RING, grade: TimingGrade | null): BattleCheckView {
  return {
    kind: "ring", ...ring, grade, hint: null,
    hintAt: { x: ring.x, y: ring.y + ring.radius + 16 },
  };
}

export function buildGalleryBattleCheck(
  state: string,
  viewport: { width: number; height: number },
  tennisBall: (index: 0 | 1) => AtlasImage,
): BattleCheckView | null {
  const { width, height } = viewport;
  const checks: Record<string, BattleCheckView> = {
    "battle-timing": ringCheck(FROG_RING, null),
    "battle-grade": ringCheck(FROG_RING, "great"),
    "battle-burst": ringCheck(FAE_RING, null),
    "battle-charge": {
      kind: "charge", x: 320, y: 130, width: 34, height: 180, fill: 0.55,
      good: [0.42, 0.68], great: [0.52, 0.6], grade: null,
      hint: "Hold, then let go in the green!", hintAt: { x: 337, y: 335 },
    },
    "battle-chain": {
      kind: "chain", from: { x: 190, y: 90 }, to: { x: 190, y: 230 }, radius: 34, look: "pinecone",
      beats: [
        { appeared: true, progress: 0.22, result: "pending" },
        { appeared: true, progress: 1, result: "hit" },
      ],
      grade: null, hint: "Press as each one lands!", hintAt: { x: 190, y: 282 },
    },
    "battle-chain-burst": {
      kind: "chain", from: { x: 600, y: 170 }, to: { x: 190, y: 230 }, radius: 50, look: "bubble",
      beats: [
        { appeared: true, progress: 0.42, result: "pending" },
        { appeared: true, progress: 0.7, result: "pending" },
      ],
      grade: null, hint: "Press as each one lands!", hintAt: { x: 190, y: 300 },
    },
    "battle-catch": {
      kind: "catch", lanes: [150, 200, 250], fromX: 560, catcherX: 250, radius: 22, catcher: 1,
      toys: [
        { appeared: true, progress: 0.82, lane: 1, result: "pending", image: tennisBall(0),
          width: 31, height: 33 },
        { appeared: true, progress: 0.4, lane: 0, result: "pending", image: tennisBall(1),
          width: 32, height: 32 },
      ],
      grade: null, hint: "Hold up or down to catch each one!", hintAt: { x: 405, y: 280 },
    },
    "battle-lean": {
      kind: "lean", track: { x: 190, y: 116, width: 125, height: 12 }, balance: -0.32,
      wind: { x: 268, rows: [147, 167, 186, 206], length: 56 },
      puffs: [
        { blowing: false, progress: 1, force: 0.4, result: "hit" },
        { blowing: true, progress: 0.45, force: 0.6, result: "pending" },
      ],
      grade: null, hint: null, hintAt: { x: 315, y: 243 },
    },
    "battle-peekaboo": {
      kind: "peekaboo", track: { x: 192, y: 131, width: 136, height: 14 }, progress: 0.58,
      status: "watching", peeks: ["cleared", "pending"],
      grade: null, hint: null, hintAt: { x: 315, y: 243 },
    },
    "battle-trace": {
      kind: "trace", rect: { x: 330, y: 96, width: 300, height: 300 },
      brush: { x: 180, y: 180 }, points: TRACE_POINTS, checkpoint: 0, dry: 0.18,
      results: ["pending", "pending", "pending", "pending", "pending"],
      grade: null, hint: "Trace the purple scribble before the paint dries!",
      hintAt: { x: 480, y: 410 },
    },
    "battle-trace-mid": {
      kind: "trace", rect: { x: 330, y: 96, width: 300, height: 300 },
      brush: { x: 520, y: 370 }, points: TRACE_POINTS, checkpoint: 3, dry: 0.52,
      results: ["hit", "hit", "hit", "pending", "pending"],
      grade: null, hint: null, hintAt: { x: 480, y: 410 },
    },
    "battle-trace-dry": {
      kind: "trace", rect: { x: 330, y: 96, width: 300, height: 300 },
      brush: { x: 730, y: 250 }, points: TRACE_POINTS, checkpoint: 4, dry: 1,
      results: ["hit", "hit", "hit", "hit", "miss"],
      grade: "good", hint: null, hintAt: { x: 480, y: 410 },
    },
    "battle-echo": {
      kind: "echo",
      x: Math.min(width - (width >= 1000 ? 164 : 206), Math.round(width * 0.77)),
      y: Math.max(166, Math.round(height * 0.34)),
      phase: "input", sequence: [0, 1, 2, 3], results: ["hit", "pending", "pending", "pending"],
      litNote: 1, demoIndex: -1, entered: 1, time: 0.68, grade: null,
      hint: "Listen, then echo the chimes!",
      hintAt: {
        x: Math.min(width - 130, Math.max(130, Math.round(width * 0.36))),
        y: Math.min(height - 46, Math.max(268, Math.round(height * 0.57 + 0.18 * height * 0.194))),
      },
    },
  };
  return checks[state] ?? null;
}
