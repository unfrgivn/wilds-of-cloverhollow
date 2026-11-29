import type {
  Area,
  Critter,
  Npc,
  Point,
  PresentCritter,
  SetPiece,
  State,
  Wild,
  World,
} from "./types";
import { effectiveRoamTunables } from "./blessings";
import { availableFishToTrade, effectiveAreaNpcs } from "./decor";
import { totalTreatCount } from "./battle-view";
import { nextNotice, noticed } from "./encounter";
import { distance, distanceToPolygon, pointInPolygon, resolveMove } from "./geometry";
import { heartToHeartSpotsInArea, type ActiveHeartSpot } from "./heart-to-hearts";
import type { InkFacts } from "./ink";
import { levelForXp } from "./levels";
import { npcLivePoint } from "./npc-stroll";
import { bossesCalmedCount, npcVisible } from "./party";
import { propState, sceneryArea } from "./props";
import { nextRandom } from "./random";
import {
  WILD_ATTEMPTS,
  WILD_BOX,
  WILD_FACINGS,
  WILD_GRID,
  cellPassable,
  chooseRoamTarget,
  isReachablePoint,
  pointClearOfSolids,
  reachableFrom,
  roamSegmentClear,
  sceneryHidden,
  segmentInsideClear,
  sendHome,
  solidBox,
  type GridBounds,
  type OccludingProp,
  type ReachabilityGrid,
  type SolidBox,
} from "./roam-math";

export {
  WILD_ATTEMPTS,
  WILD_BOX,
  WILD_FACINGS,
  WILD_GRID,
  cellPassable,
  chooseRoamTarget,
  isReachablePoint,
  nextNotice,
  noticed,
  pointClearOfSolids,
  reachableFrom,
  roamSegmentClear,
  sceneryHidden,
  segmentInsideClear,
  sendHome,
  solidBox,
  type GridBounds,
  type OccludingProp,
  type ReachabilityGrid,
  type SolidBox,
};

export function calmedCritters(world: World, state: State): Record<string, boolean> {
  const calmed: Record<string, boolean> = {};
  for (const kind of Object.values(world.critters))
    if (state.stickers.includes(kind.sticker.id) || (state.calms[kind.species] ?? 0) > 0)
      calmed[kind.species] = true;
  for (const area of Object.values(world.areas))
    for (const piece of area.critters) {
      const pieceCalm = state.critters[piece.id] === "calm";
      calmed[piece.id] = calmed[piece.id] === true || pieceCalm;
      if (pieceCalm) {
        const kind = world.critters[piece.id];
        if (kind !== undefined) calmed[kind.species] = true;
      }
    }
  return calmed;
}

// What the story's externals answer from (spec 7, 8): coins() from Fae's
// purse, and calmed(name) for a species once she owns its sticker (she has
// calmed one of them, anywhere) and for a set piece by its own mood.
export function inkFacts(world: World, state: State): InkFacts {
  const areaCalm = presentCritters(world, state).every((critter) => critter.mood === "calm");
  return {
    calmed: calmedCritters(world, state),
    coins: state.coins,
    snacks: state.snacks,
    prizes: state.prizes,
    tickets: state.tickets,
    plushesLeft: world.arcade.claw.heap.filter((plush) => !state.prizes.includes(plush.prize))
      .length,
    party: state.party.map((member) => member.id),
    lantern: state.lantern,
    areaCalm,
    level: levelForXp(world.levels, state.xp),
    stickers: state.stickers.length,
    treats: totalTreatCount(state.treats),
    bossesCalmed: bossesCalmedCount(world, state),
    fishCount: availableFishToTrade(state),
  };
}

/*
 * The recurring critters out in an area this visit (spec 6), rolled on every
 * arrival. Each den, in order, draws twice from the state's PRNG (is one out,
 * and which kind), so how many draws an arrival takes depends only on the
 * content, never on how the rolls came out. Until `after` is calm, or once
 * `until` is calm, the area is quiet and draws nothing; a den's own `after`
 * keeps that den quiet alone.
 * Each spawning critter then rolls a walkable visit location, initial facing,
 * and initial pause from a deterministic local PRNG sub-stream derived from
 * the post-pick RNG state and den index, falling back to `den.point`.
 */
export function rollWild(world: World, state: State, area: Area): Pick<State, "wild" | "rng"> {
  const recurring = area.recurring;
  if (recurring === undefined) return { wild: [], rng: state.rng };
  const calmed = calmedCritters(world, state);
  if (recurring.after !== undefined && calmed[recurring.after] !== true)
    return { wild: [], rng: state.rng };
  if (recurring.until !== undefined && calmed[recurring.until] === true)
    return { wild: [], rng: state.rng };
  const playerRadius = world.tunables.playerRadius;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [vx, vy] of area.walkable) {
    if (vx < minX) minX = vx;
    if (vx > maxX) maxX = vx;
    if (vy < minY) minY = vy;
    if (vy > maxY) maxY = vy;
  }
  const boxLeft = minX + playerRadius;
  const boxTop = minY + playerRadius;
  const boxWidth = Math.max(0, maxX - playerRadius - boxLeft);
  const boxHeight = Math.max(0, maxY - playerRadius - boxTop);
  const scenery = sceneryArea(world, state.ink, area);
  const visibleNpcs = effectiveAreaNpcs(world, state, area).filter(
    (npc) => npcVisible(world, state, npc),
  );
  const solids: SolidBox[] = [
    ...scenery.blockers.map(solidBox),
    ...visibleNpcs.map((npc) => solidBox(npc.footprint)),
  ];
  const activePieces = area.critters.filter((piece) => setPieceOut(world, state, piece));
  const occludingProps: OccludingProp[] = [];
  for (const prop of area.props) {
    if (prop.canopy) continue;
    const ps = propState(world, state.ink, prop);
    if (ps.flat || ps.hidden || ps.silhouette.columns.length === 0) continue;
    const left = ps.silhouette.left;
    const right = left + ps.silhouette.columns.length * ps.silhouette.step;
    occludingProps.push({ state: ps, left, right });
  }
  let reachabilityGrid: ReachabilityGrid | null = null;
  const ensureGrid = (): ReachabilityGrid | null => {
    if (reachabilityGrid !== null) return reachabilityGrid;
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
    const minGx = Math.floor(minX / WILD_GRID);
    const maxGx = Math.ceil(maxX / WILD_GRID);
    const minGy = Math.floor(minY / WILD_GRID);
    const maxGy = Math.ceil(maxY / WILD_GRID);
    const cols = maxGx - minGx + 1;
    const rows = maxGy - minGy + 1;
    reachabilityGrid = {
      bounds: { minGx, maxGx, minGy, maxGy, cols, rows },
      passable: new Int8Array(cols * rows),
      area,
      solids,
      radius: playerRadius,
      components: [],
    };
    return reachabilityGrid;
  };
  let random = state;
  const wild: Wild[] = [];
  recurring.dens.forEach((den, index) => {
    if (den.after !== undefined && calmed[den.after] !== true) return;
    const [out, drawn] = nextRandom(random);
    const [pick, picked] = nextRandom(drawn);
    random = picked;
    const kind = den.kinds[Math.floor(pick * den.kinds.length)];
    const touch = Math.max(...den.kinds.map((id) => world.critters[id]?.touchRadius ?? 70));
    const clear = world.tunables.roam.sight + touch;
    if (out >= den.chance || kind === undefined || distance(state.player, den.point) <= clear)
      return;
    let mixed = (picked.rng ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b) >>> 0;
    mixed = Math.imul(mixed ^ (mixed >>> 13), 0xc2b2ae35) >>> 0;
    let localRng = (mixed ^ (mixed >>> 16)) >>> 0;
    const drawLocal = (): number => {
      localRng = (Math.imul(localRng, 1664525) + 1013904223) >>> 0;
      return localRng / 4294967296;
    };
    const grid = ensureGrid();
    const reachable = grid === null ? null : reachableFrom(grid, den.point);
    const doorClear = touch + 60;
    let chosen: Point | undefined;
    if (boxWidth > 0 && boxHeight > 0 && grid !== null && reachable !== null) {
      for (let attempt = 0; attempt < WILD_ATTEMPTS; attempt += 1) {
        const candidate: Point = {
          x: boxLeft + drawLocal() * boxWidth,
          y: boxTop + drawLocal() * boxHeight,
        };
        if (
          !pointClearOfSolids(
            candidate,
            area.walkable,
            solids,
            playerRadius + 8,
            playerRadius,
          )
        )
          continue;
        if (distance(state.player, candidate) <= clear) continue;
        if (
          area.triggers.some(
            (trigger) =>
              pointInPolygon(candidate, trigger.polygon) ||
              distanceToPolygon(candidate, trigger.polygon) <= doorClear,
          )
        )
          continue;
        if (sceneryHidden(candidate, occludingProps)) continue;
        if (activePieces.some((piece) => distance(candidate, piece.point) < 180)) continue;
        if (visibleNpcs.some((npc) => distance(candidate, npc.point) < 100)) continue;
        if (wild.some((other) => distance(candidate, other) < 220)) continue;
        if (!isReachablePoint(grid, reachable, candidate)) continue;
        chosen = candidate;
        break;
      }
    }
    const spot: Point = chosen ?? { ...den.point };
    const facing = WILD_FACINGS[Math.floor(drawLocal() * WILD_FACINGS.length)] ?? "down";
    const pauseTicks = Math.floor(drawLocal() * (world.tunables.roam.pauseTicks + 1));
    wild.push({
      kind,
      den: index,
      mood: "chaos",
      x: spot.x,
      y: spot.y,
      home: { x: spot.x, y: spot.y },
      target: { x: spot.x, y: spot.y },
      pauseTicks,
      cooldownTicks: 0,
      facing,
      moving: false,
      notice: 0,
    });
  });
  return { wild, rng: random.rng };
}

// This visit's recurring critters for one tick (spec 8): while Fae is free,
// each chaos one wanders inside its den, pausing between seeded random
// targets, or chases her once it has noticed her in its sight (Milestone 51),
// giving up beyond its leash; one cooling down (after a battle or a run)
// heads home. Calm ones stand still.
export function stepWild(
  world: World,
  state: State,
  area: Area,
  player: Point,
  active: boolean,
): Pick<State, "wild" | "rng"> {
  let randomState = state;
  const roam = world.tunables.roam;
  const effectiveRoam = state.wild.length > 0 ? effectiveRoamTunables(world, state) : roam;
  const scenery = sceneryArea(world, state.ink, area);
  const wild = state.wild.map((previous): Wild => {
    const den = area.recurring?.dens[previous.den];
    const cooldownTicks = Math.max(0, previous.cooldownTicks - 1);
    if (den === undefined || !active || previous.mood === "calm")
      return { ...previous, cooldownTicks, moving: false };
    const home = previous.home ?? den.point;
    const leash = den.radius + roam.sight * 2;
    const inSight = cooldownTicks === 0 && distance(previous, player) <= roam.sight &&
      distance(home, player) <= leash;
    const notice = nextNotice(previous, inSight, effectiveRoam);
    const chasing = noticed({ ...previous, notice }, effectiveRoam);
    let target = previous.target;
    let pauseTicks = previous.pauseTicks;
    if (chasing) target = player;
    else if (cooldownTicks > 0) target = home;
    else if (pauseTicks > 0) pauseTicks -= 1;
    else if (distance(previous, target) <= 0.5) {
      const picked = chooseRoamTarget(world, randomState, scenery, home, den.radius);
      target = picked.target;
      randomState = picked.state;
      pauseTicks = roam.pauseTicks;
    }
    const speed = chasing ? roam.chaseSpeed : roam.wanderSpeed;
    const gap = distance(previous, target);
    const amount = Math.min(speed, gap);
    const candidate = gap === 0
      ? { x: previous.x, y: previous.y }
      : {
          x: previous.x + (target.x - previous.x) * amount / gap,
          y: previous.y + (target.y - previous.y) * amount / gap,
        };
    const position = resolveMove(previous, candidate, scenery, world.tunables.follow.radius);
    const dx = position.x - previous.x;
    const dy = position.y - previous.y;
    const moved = Math.sqrt(dx * dx + dy * dy);
    const facing = Math.abs(dx) >= Math.abs(dy)
      ? (dx < 0 ? "left" : dx > 0 ? "right" : previous.facing)
      : (dy < 0 ? "up" : "down");
    return {
      ...previous,
      x: position.x,
      y: position.y,
      target,
      pauseTicks,
      cooldownTicks,
      facing,
      moving: moved > 0.0001,
      notice,
    };
  });
  return { wild, rng: randomState.rng };
}

// Whether a set piece is out (spec 8): always, or while its `visibleWhile`
// story variable is true.
export function setPieceOut(world: World, state: State, piece: SetPiece): boolean {
  return piece.visibleWhile === undefined ||
    world.storyVariable(state.ink, piece.visibleWhile) === true;
}

// Every critter out in Fae's area (spec 8): its set pieces that are out, then
// this visit's recurring critters. `key` names one in targets and render
// info: a set piece's id, or `wild:<den>`.
export function presentCritters(world: World, state: State): PresentCritter[] {
  const area = world.areas[state.area];
  if (area === undefined) return [];
  const pieces = area.critters.flatMap((piece): PresentCritter[] => {
    const kind = world.critters[piece.id];
    return kind === undefined || !setPieceOut(world, state, piece)
      ? []
      : [{ key: piece.id, kind, point: piece.point,
          mood: state.critters[piece.id] ?? "chaos", wild: null }];
  });
  const wild = state.wild.flatMap((critter): PresentCritter[] => {
    const kind = world.critters[critter.kind];
    return kind === undefined
      ? []
      : [{ key: `wild:${critter.den}`, kind, point: { x: critter.x, y: critter.y },
          mood: critter.mood, wild: critter }];
  });
  return [...pieces, ...wild];
}

// The critter Fae is battling, as it stands in the area.
export function battleFoe(world: World, state: State): PresentCritter | undefined {
  const battle = state.battle;
  if (battle === null) return undefined;
  const key = battle.den === null ? battle.critterId : `wild:${battle.den}`;
  return presentCritters(world, state).find((critter) => critter.key === key);
}

// A touch is an outside-to-inside crossing of a critter's touch circle
// (spec 8): by Fae or, for a recurring critter, by either of them.
export function touchingCritter(
  world: World,
  state: State,
  movedWild: readonly Wild[],
  player: Point,
): { critter: Critter; wildTouch: Wild | undefined } | undefined {
  const wildTouch = movedWild.find((next, index) => {
    const old = state.wild[index];
    const touch = world.critters[next.kind]?.touchRadius;
    return old !== undefined && touch !== undefined && next.mood === "chaos" &&
      next.cooldownTicks === 0 && distance(state.player, old) > touch &&
      distance(player, next) <= touch;
  });
  if (wildTouch !== undefined) {
    const critter = world.critters[wildTouch.kind];
    if (critter !== undefined) return { critter, wildTouch };
  }
  const pieceTouch = presentCritters(world, state).find((item) =>
    item.wild === null && item.mood === "chaos" &&
    distance(state.player, item.point) > item.kind.touchRadius &&
    distance(player, item.point) <= item.kind.touchRadius);
  return pieceTouch === undefined ? undefined : { critter: pieceTouch.kind, wildTouch: undefined };
}

export function targetInteractable(
  world: World,
  state: State,
):
  | Area["interactables"][number]
  | Area["glows"][number]
  | ActiveHeartSpot
  | { id: string; knot: string; point: Point; prompt: Npc["prompt"] }
  | undefined {
  if (
    state.transition !== null ||
    state.dialogue !== null ||
    state.cutscene !== undefined
  )
    return undefined;
  const area = world.areas[state.area];
  if (area === undefined) return undefined;
  const facing = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  }[state.facing];
  const calmCritters = presentCritters(world, state)
    .filter((critter) => critter.mood === "calm")
    .map((critter) => ({
      id: `critter:${critter.key}`,
      knot: critter.kind.calmKnot,
      point: critter.point,
      prompt: critter.kind.calmPrompt,
    }));
  const people = effectiveAreaNpcs(world, state, area)
    .filter((npc) => npcVisible(world, state, npc))
    .map((npc) => {
      const live = npcLivePoint(state, npc);
      return {
        id: `npc:${npc.id}`,
        knot: npc.knot,
        point: { x: live.x, y: live.y },
        prompt: npc.prompt,
      };
    });
  const glows = state.lantern
    ? area.glows.filter((glow): glow is Area["glows"][number] & { knot: string } =>
      glow.knot !== undefined).map((glow) => ({ ...glow, id: `glow:${glow.id}` }))
    : [];
  const hearts = heartToHeartSpotsInArea(world, state, area.id);
  return [...area.interactables, ...glows, ...hearts, ...calmCritters, ...people]
    .map((item) => {
      const dx = item.point.x - state.player.x;
      const dy = item.point.y - state.player.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      const dot = length === 0 ? 1 : (dx * facing.x + dy * facing.y) / length;
      return { item, length, dot };
    })
    .filter(
      (item) =>
        item.length <= world.tunables.interact.range && item.dot >= 0.34,
    )
    .sort((a, b) => a.length - b.length)[0]?.item;
}
