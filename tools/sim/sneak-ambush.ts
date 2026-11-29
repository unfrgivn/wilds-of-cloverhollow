import {
  blankInput,
  burstDamage,
  createState,
  currentLife,
  distanceToPolygon,
  levelForXp,
  pointInPolygon,
  sceneryArea,
  soundCues,
  stableHash,
  statsForLevel,
  step,
  type Direction,
  type Point,
  type State,
} from "../../src/core";
import { loadContent } from "../../src/content/load";

const { world, fixtures } = loadContent();
const rawParkFixture = fixtures.park;
if (rawParkFixture === undefined) throw new Error("missing park fixture");
const parkFixture = rawParkFixture;
const rawPup = world.critters.pup;
if (rawPup === undefined) throw new Error("missing pup critter");
const pup = rawPup;
const roam = world.tunables.roam;

function findOpenLane(state: State, origin: Point): {
  behind: Point;
  pupFacing: Direction;
  moveToPup: Point;
  faeFacingAway: Direction;
} {
  const area = world.areas[state.area];
  if (area === undefined) throw new Error(`missing area ${state.area}`);
  const scenery = sceneryArea(world, state.ink, area);
  const radius = world.tunables.playerRadius;
  const options: readonly {
    dx: number;
    dy: number;
    pupFacing: Direction;
    faeFacingAway: Direction;
  }[] = [
    { dx: -1, dy: 0, pupFacing: "right", faeFacingAway: "left" },
    { dx: 1, dy: 0, pupFacing: "left", faeFacingAway: "right" },
    { dx: 0, dy: -1, pupFacing: "down", faeFacingAway: "up" },
    { dx: 0, dy: 1, pupFacing: "up", faeFacingAway: "down" },
  ];
  for (const opt of options) {
    let ok = true;
    for (let d = 20; d <= 140; d += 10) {
      const sample = { x: origin.x + opt.dx * d, y: origin.y + opt.dy * d };
      if (
        !pointInPolygon(sample, area.walkable) ||
        distanceToPolygon(sample, area.walkable) < radius ||
        scenery.blockers.some(
          (poly) => pointInPolygon(sample, poly) || distanceToPolygon(sample, poly) < radius,
        )
      ) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return {
        behind: { x: origin.x + opt.dx * 130, y: origin.y + opt.dy * 130 },
        pupFacing: opt.pupFacing,
        moveToPup: { x: -opt.dx, y: -opt.dy },
        faeFacingAway: opt.faeFacingAway,
      };
    }
  }
  throw new Error(`no open sneak lane near (${origin.x}, ${origin.y})`);
}

function advancePhase(start: State): State {
  let state = start;
  const phase = state.battle?.phase;
  for (let i = 0; i < 300; i += 1) {
    if (state.battle === null || state.battle.phase !== phase) return state;
    const revealed = state.battle.revealed >= state.battle.message.length;
    state = step(world, state, { ...blankInput(), confirm: revealed && i % 2 === 0 }).state;
  }
  throw new Error(`battle stuck in phase ${String(phase)}`);
}

function runSneakAndAmbush(): string {
  const base = createState(world, parkFixture);
  const out = base.wild.find((critter) => critter.den === 0);
  if (out === undefined) throw new Error("park pup did not spawn");
  const lane = findOpenLane(base, out);

  // 1. Player sneaks up behind unaware pup (blind spot -> notice stays 0 -> +45 calm sneak).
  let sneakState: State = {
    ...base,
    player: lane.behind,
    facing: lane.pupFacing,
    wild: [{
      ...out,
      target: { x: out.x, y: out.y },
      pauseTicks: 600,
      facing: lane.pupFacing,
      notice: 0,
    }],
  };
  let sneakCues: string[] = [];
  for (let tick = 0; tick < 200 && sneakState.battle === null; tick += 1) {
    const prev = sneakState;
    sneakState = step(world, prev, { ...blankInput(), move: lane.moveToPup }).state;
    if (sneakState.battle === null) {
      if ((sneakState.wild[0]?.notice ?? 0) !== 0) {
        throw new Error(`pup spotted Fae in its blind spot at tick ${sneakState.tick}`);
      }
    } else {
      sneakCues = soundCues(prev, sneakState, world);
    }
  }
  if (sneakState.battle?.ambush !== "player" || sneakState.battle.calm !== 45) {
    throw new Error(`expected player sneak (+45 calm), got ${JSON.stringify(sneakState.battle)}`);
  }
  if (!sneakCues.includes("battle-great") || !sneakCues.includes("battle-start")) {
    throw new Error(`missing player sneak cues: ${sneakCues.join(",")}`);
  }

  // 2. Enemy sneaks up behind Fae -> ambush="enemy", Turn 0 guaranteed bigBurst -> Turn 1.
  let ambushState: State = {
    ...base,
    player: lane.behind,
    facing: lane.faeFacingAway,
    wild: [{
      ...out,
      target: { x: out.x, y: out.y },
      pauseTicks: 600,
      facing: lane.faeFacingAway,
      notice: roam.noticeTicks,
    }],
  };
  const lifeBefore = currentLife(world, ambushState);
  let ambushCues: string[] = [];
  for (let tick = 0; tick < 200 && ambushState.battle === null; tick += 1) {
    const prev = ambushState;
    ambushState = step(world, prev, blankInput()).state;
    if (ambushState.battle !== null) ambushCues = soundCues(prev, ambushState, world);
  }
  if (ambushState.battle?.ambush !== "enemy" || ambushState.battle.turn !== 0) {
    throw new Error(`expected enemy ambush turn 0, got ${JSON.stringify(ambushState.battle)}`);
  }
  if (!ambushCues.includes("battle-miss") || !ambushCues.includes("battle-start")) {
    throw new Error(`missing enemy ambush cues: ${ambushCues.join(",")}`);
  }
  const inBurst = advancePhase(ambushState);
  if (inBurst.battle?.phase !== "burst" || inBurst.battle.turn !== 0) {
    throw new Error(`expected turn 0 burst, got ${inBurst.battle?.phase}`);
  }
  const afterHit = advancePhase(inBurst);
  const guard = statsForLevel(world.levels, levelForXp(world.levels, ambushState.xp)).guard;
  const expectedDamage = burstDamage(world.levels, pup.id, "miss", true, guard);
  const lifeAfter = afterHit.battle?.partyVitals?.fae?.life ?? -1;
  const expectedLife = Math.max(0, lifeBefore - expectedDamage);
  if (afterHit.battle?.lastGrade !== "miss" || lifeAfter !== expectedLife) {
    throw new Error(
      `expected guaranteed bigBurst (${expectedDamage}), life ${lifeBefore}->${lifeAfter}`,
    );
  }
  const turn1 = advancePhase(afterHit);
  if (turn1.battle?.phase !== "command" || turn1.battle.turn !== 1) {
    throw new Error(`expected turn 1 command after ambush, got ${turn1.battle?.phase}`);
  }
  return `${stableHash(sneakState)}:${stableHash(turn1)}`;
}

const first = runSneakAndAmbush();
const second = runSneakAndAmbush();
if (first !== second) {
  throw new Error(`sneak-ambush sim is not deterministic: ${first} != ${second}`);
}
console.log(
  `sneak-ambush: player sneak (+45) & enemy ambush (turn 0 bigBurst) deterministic (${first})`,
);
