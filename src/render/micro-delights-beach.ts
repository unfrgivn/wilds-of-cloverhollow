import { targetInteractable, type Point, type State, type World } from "../core";

// --- 1. Kickable Bubblegum Bay Beach Ball ---

/**
 * Resting spot on sunlit south-east Bubblegum Bay sand: strictly east of x=1280
 * and south of y=905+18 so desktop (1280x720) and phone (874x402) bay arrival
 * snapshots never frame it, while keeping clear of every prop and interactable.
 */
export const BEACH_BALL_HOME: Point = { x: 1465, y: 946 };
export const BEACH_BALL_SANDBOX = { minX: 1160, maxX: 1580, minY: 690, maxY: 965 } as const;
export const BEACH_BALL_KICK_RADIUS = 34;
export const BEACH_BALL_KICK_COOLDOWN = 14;
export const BEACH_BALL_KICK_SPEED = 6.4;
export const BEACH_BALL_KICK_ZVEL = 4.2;
export const BEACH_BALL_SAND_DRAG = 0.935;

export type BeachBallState = {
  x: number; y: number; vx: number; vy: number; z: number; vz: number;
  spin: number; kicks: number; kickedCooldown: number; lastTick: number;
};

export function createBeachBallState(): BeachBallState {
  return {
    x: BEACH_BALL_HOME.x, y: BEACH_BALL_HOME.y, vx: 0, vy: 0, z: 0, vz: 0,
    spin: 0, kicks: 0, kickedCooldown: 0, lastTick: -1,
  };
}

export function stepBeachBall(
  ball: BeachBallState, player: Point, playerMoving: boolean, tick: number, reducedMotion: boolean,
): { kicked: boolean } {
  if (ball.lastTick >= 0 && tick === ball.lastTick) return { kicked: false };
  if (ball.lastTick >= 0 && tick < ball.lastTick) Object.assign(ball, createBeachBallState());

  let kicked = false;
  if (ball.kickedCooldown > 0) ball.kickedCooldown -= 1;

  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= BEACH_BALL_KICK_RADIUS && ball.kickedCooldown === 0 && (playerMoving || dist <= 26)) {
    const nx = dist > 0.001 ? dx / dist : 1;
    const ny = dist > 0.001 ? dy / dist : -0.35;
    ball.vx = nx * BEACH_BALL_KICK_SPEED;
    ball.vy = ny * BEACH_BALL_KICK_SPEED;
    ball.vz = reducedMotion ? 0 : BEACH_BALL_KICK_ZVEL;
    ball.kicks += 1;
    ball.kickedCooldown = BEACH_BALL_KICK_COOLDOWN;
    kicked = true;
  }

  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.vx *= BEACH_BALL_SAND_DRAG;
  ball.vy *= BEACH_BALL_SAND_DRAG;
  if (Math.hypot(ball.vx, ball.vy) < 0.04) { ball.vx = 0; ball.vy = 0; }

  if (ball.x < BEACH_BALL_SANDBOX.minX) {
    ball.x = BEACH_BALL_SANDBOX.minX; ball.vx = Math.abs(ball.vx) * 0.72;
  } else if (ball.x > BEACH_BALL_SANDBOX.maxX) {
    ball.x = BEACH_BALL_SANDBOX.maxX; ball.vx = -Math.abs(ball.vx) * 0.72;
  }
  if (ball.y < BEACH_BALL_SANDBOX.minY) {
    ball.y = BEACH_BALL_SANDBOX.minY; ball.vy = Math.abs(ball.vy) * 0.72;
  } else if (ball.y > BEACH_BALL_SANDBOX.maxY) {
    ball.y = BEACH_BALL_SANDBOX.maxY; ball.vy = -Math.abs(ball.vy) * 0.72;
  }

  if (reducedMotion) {
    ball.z = 0; ball.vz = 0;
  } else {
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= 0.34; ball.z += ball.vz;
      if (ball.z <= 0) {
        ball.z = 0; ball.vz = Math.abs(ball.vz) > 0.6 ? Math.abs(ball.vz) * 0.56 : 0;
      }
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 0) ball.spin += (ball.vx >= 0 ? 1 : -1) * speed * 0.055;
  }

  ball.lastTick = tick;
  return { kicked };
}

// --- 2. Pond & Shore Pebble Skipping ---

export type PebbleSkipSpot = {
  id: string; area: string; x: number; y: number; radius: number;
  launch: Point; dx: number; dy: number; skips: number;
};

export const PEBBLE_SKIP_DURATION = 54;

export const PEBBLE_SKIP_SPOTS: readonly PebbleSkipSpot[] = [
  {
    id: "park-pond-skip", area: "park", x: 765, y: 785, radius: 62,
    launch: { x: 845, y: 775 }, dx: 0.98, dy: -0.18, skips: 4,
  },
  {
    id: "bay-surf-skip", area: "bay", x: 1315, y: 760, radius: 58,
    launch: { x: 1385, y: 590 }, dx: 0.92, dy: -0.35, skips: 4,
  },
  {
    id: "island-cove-skip", area: "island", x: 1035, y: 745, radius: 58,
    launch: { x: 985, y: 905 }, dx: -0.85, dy: 0.52, skips: 3,
  },
  {
    id: "enchanted-pond-skip", area: "enchanted", x: 875, y: 785, radius: 58,
    launch: { x: 800, y: 805 }, dx: -0.96, dy: 0.28, skips: 4,
  },
  {
    id: "crossing-brook-skip", area: "crossing", x: 885, y: 685, radius: 58,
    launch: { x: 1085, y: 742 }, dx: 0.95, dy: 0.30, skips: 4,
  },
  {
    id: "kelp-cove-skip", area: "kelp-cove", x: 425, y: 820, radius: 58,
    launch: { x: 380, y: 710 }, dx: -0.82, dy: -0.57, skips: 3,
  },
  {
    id: "tidal-market-skip", area: "tidal-market", x: 740, y: 815, radius: 58,
    launch: { x: 825, y: 165 }, dx: 0.96, dy: -0.28, skips: 4,
  },
  {
    id: "boardwalk-marsh-skip", area: "boardwalk", x: 1320, y: 690, radius: 58,
    launch: { x: 1365, y: 880 }, dx: 0.65, dy: 0.76, skips: 3,
  },
];

export type PebbleRipple = { x: number; y: number; radius: number; alpha: number };
export type PebbleDroplet = { x: number; y: number; alpha: number };

export type PebbleSkip = {
  spotId: string; area: string; startTick: number; duration: number; reducedMotion: boolean;
  launch: Point; dx: number; dy: number; skips: number;
};

export type PebbleSkipFrame = {
  active: boolean;
  stone: { x: number; y: number; z: number; alpha: number } | null;
  ripples: PebbleRipple[];
  droplets: PebbleDroplet[];
};

export function isOverworldActionOpen(state: State): boolean {
  return (
    state.dialogue === null && state.battle === null && state.arcade === null &&
    !state.journalOpen && state.finale === null && state.transition === null
  );
}

export function findPebbleSkipSpot(world: World, state: State): PebbleSkipSpot | null {
  if (!isOverworldActionOpen(state)) return null;
  if (targetInteractable(world, state) !== undefined) return null;
  let best: PebbleSkipSpot | null = null;
  let bestDist = Infinity;
  for (const spot of PEBBLE_SKIP_SPOTS) {
    if (spot.area !== state.area) continue;
    const dist = Math.hypot(state.player.x - spot.x, state.player.y - spot.y);
    if (dist <= spot.radius && dist < bestDist) {
      best = spot;
      bestDist = dist;
    }
  }
  return best;
}

export function createPebbleSkip(
  spot: PebbleSkipSpot, tick: number, reducedMotion: boolean,
): PebbleSkip {
  return {
    spotId: spot.id, area: spot.area, startTick: tick, duration: PEBBLE_SKIP_DURATION,
    reducedMotion, launch: { ...spot.launch }, dx: spot.dx, dy: spot.dy, skips: spot.skips,
  };
}

export function stepPebbleSkip(skip: PebbleSkip, tick: number): PebbleSkipFrame {
  const elapsed = tick - skip.startTick;
  if (elapsed < 0 || elapsed >= skip.duration) {
    return { active: false, stone: null, ripples: [], droplets: [] };
  }
  if (skip.reducedMotion) {
    const progress = elapsed / skip.duration;
    return {
      active: true, stone: null, droplets: [],
      ripples: [{
        x: skip.launch.x + skip.dx * 72, y: skip.launch.y + skip.dy * 72,
        radius: 8 + progress * 24, alpha: 0.55 * (1 - progress),
      }],
    };
  }

  const hopTicks = 10;
  const flightTicks = skip.skips * hopTicks;
  const hopSpacing = 52;
  let stone: PebbleSkipFrame["stone"] = null;
  if (elapsed < flightTicks) {
    const hopIndex = Math.floor(elapsed / hopTicks);
    const hopPhase = (elapsed % hopTicks) / hopTicks;
    const travel = (hopIndex + hopPhase) * hopSpacing;
    const peak = Math.max(7, 19 - hopIndex * 3.5);
    stone = {
      x: skip.launch.x + skip.dx * travel,
      y: skip.launch.y + skip.dy * travel,
      z: Math.sin(hopPhase * Math.PI) * peak,
      alpha: hopIndex === skip.skips - 1 && hopPhase > 0.78 ? 1 - (hopPhase - 0.78) / 0.22 : 1,
    };
  }

  const ripples: PebbleRipple[] = [];
  const droplets: PebbleDroplet[] = [];
  for (let i = 1; i <= skip.skips; i += 1) {
    const age = elapsed - i * hopTicks;
    if (age < 0) continue;
    const ix = skip.launch.x + skip.dx * (i * hopSpacing);
    const iy = skip.launch.y + skip.dy * (i * hopSpacing);
    if (age < 22) {
      const u = age / 22;
      ripples.push({
        x: ix, y: iy, radius: 5 + u * (i === skip.skips ? 24 : 18), alpha: 0.65 * (1 - u),
      });
    }
    if (age < 10) {
      const du = age / 10;
      const lift = Math.sin(du * Math.PI) * 11;
      droplets.push(
        { x: ix - 5 - du * 6, y: iy - lift, alpha: 0.75 * (1 - du) },
        { x: ix + 5 + du * 6, y: iy - lift * 0.85, alpha: 0.7 * (1 - du) },
      );
    }
  }
  return { active: true, stone, ripples, droplets };
}
