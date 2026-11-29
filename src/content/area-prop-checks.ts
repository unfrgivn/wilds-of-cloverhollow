import {
  frontEdge, pointInPolygon, propCoversPoint,
  type Area, type Point, type Prop, type PropState,
} from "../core";

export const GRID = 5;

export type HiddenPosition = Point & { coverage: number; by: string[] };

/*
 * The states of the world the checks walk (spec 6.2). A crossing's flag both
 * opens its way over the water and switches the props whose rules read it (the
 * bridge that lays the way down), so a spot only reachable with the way open
 * is checked against the props as they are then, never against the raised
 * bridge it replaces. Each assignment of an area's crossing flags is a
 * scenario; any other rule may or may not hold in each.
 */
export type Scenario = { flags: ReadonlySet<string>; open: ReadonlySet<string> };

export function scenarios(area: Area): Scenario[] {
  const flags = new Set((area.crossings ?? []).map((crossing) => crossing.opens));
  const names = [...flags];
  if (names.length > 6) throw new Error(`${area.id}: too many crossing flags to check`);
  return Array.from({ length: 2 ** names.length }, (_, bits) => ({
    flags,
    open: new Set(names.filter((_, index) => (bits >> index) % 2 === 1)),
  }));
}

// The states a prop may be in under `scenario`: the first rule that holds
// wins (propStateName), so a rule on an open crossing flag settles it, one on
// a shut flag is skipped, and any other rule may or may not hold. A prop no
// crossing flag touches may be in any of its states.
export function possibleStates(prop: Prop, scenario: Scenario): PropState[] {
  if (!prop.rules.some((rule) => scenario.flags.has(rule.while)))
    return Object.values(prop.states);
  const names = new Set<string>();
  let settled = false;
  for (const rule of prop.rules) {
    if (prop.states[rule.state] === undefined) continue;
    if (scenario.flags.has(rule.while)) {
      if (!scenario.open.has(rule.while)) continue;
      names.add(rule.state);
      settled = true;
      break;
    }
    names.add(rule.state);
  }
  if (!settled) names.add(prop.state);
  return [...names].flatMap((name) => prop.states[name] ?? []);
}

/*
 * What can draw over someone in an area: props in any of their states whose
 * front edge is south of them. Canopies fade instead (spec 6), so they never
 * hide anyone. Each prop state keeps its drawn bounds and its southmost front,
 * so a body box far from it skips it at once.
 */
export type Hiders = {
  props: {
    id: string; state: PropState; x0: number; x1: number; y0: number; y1: number; front: number;
  }[];
};

export function hidersOf(area: Area, scenario?: Scenario): Hiders {
  const states = (prop: Prop): PropState[] =>
    scenario === undefined ? Object.values(prop.states) : possibleStates(prop, scenario);
  return {
    props: area.props.filter((prop) => !prop.canopy).flatMap((prop) =>
      states(prop).filter((state) => !state.flat && !state.hidden).map((state) => {
        const tops = state.silhouette.columns.flat().map(([top]) => top);
        const bottoms = state.silhouette.columns.flat().map(([, bottom]) => bottom);
        return {
          id: prop.id,
          state,
          x0: state.silhouette.left,
          x1: state.silhouette.left + state.silhouette.columns.length * state.silhouette.step,
          y0: Math.min(...tops),
          y1: Math.max(...bottoms),
          front: Math.max(...state.front.ys),
        };
      })),
  };
}

// The hiders that could cover a box (x0..x1, y0..y1) over feet at `feet`.
function near(hiders: Hiders, feet: Point, x0: number, x1: number, y0: number): Hiders {
  return {
    props: hiders.props.filter((item) => feet.y < item.front && item.x0 <= x1 &&
      item.x1 >= x0 && item.y0 <= feet.y && item.y1 >= y0),
  };
}

export function bodyCoverage(
  all: Hiders,
  feet: Point,
  box: { half: number; height: number },
): { coverage: number; by: string[] } {
  const hiders = near(all, feet, feet.x - box.half, feet.x + box.half, feet.y - box.height);
  if (hiders.props.length === 0) return { coverage: 0, by: [] };
  const ids = new Set<string>();
  let covered = 0;
  let samples = 0;
  for (let y = feet.y - box.height; y <= feet.y; y += GRID)
    for (let x = feet.x - box.half; x <= feet.x + box.half; x += GRID) {
      samples += 1;
      let id: string | undefined;
      for (const item of hiders.props)
        if (propCoversPoint(item.state, feet, { x, y })) {
          id = item.id;
          break;
        }
      if (id === undefined) continue;
      covered += 1;
      ids.add(id);
    }
  return { coverage: covered / samples, by: [...ids] };
}

/*
 * Authoring check: is every prop drawn whole, standing on its footprint? Its
 * picture must cover each 5-unit column its footprint covers (one may go
 * spare at an end), except where another prop in front of it there covers its
 * foot with its own picture (a cabinet's side behind its neighbour's; a tree's
 * crown high above covers nothing), and in those columns reach to within 15
 * units of the footprint's front. A crop that missed the object's foot, a mask
 * that kept only part of it, or a footprint reaching past the object (an
 * invisible wall, and a front edge that sorts people beside the object behind
 * it) fails here.
 */
export function propDrawingErrors(area: Area): string[] {
  const drawn = (state: PropState, x: number): [number, number][] =>
    state.silhouette.columns[Math.floor((x - state.silhouette.left) / state.silhouette.step)]
      ?? [];
  const frontAt = (state: PropState, x: number): number | undefined =>
    state.front.ys[Math.floor((x - state.silhouette.left) / state.silhouette.step)];
  const footOf = (state: PropState): number =>
    Math.max(...state.silhouette.columns.flat().map(([, bottom]) => bottom));
  return area.props.flatMap((prop) => Object.entries(prop.states).flatMap(([name, state]) => {
    const points = state.footprint.flat();
    if (points.length === 0) return [];
    const xs = points.map(([x]) => x);
    // A neighbour hides this prop at x when it is in front there (its front
    // south of this footprint's) and its picture covers this footprint's
    // front, where this object meets the ground.
    const hidden = (x: number): boolean => {
      const mine = frontEdge(state.footprint, x - state.silhouette.step / 2,
        state.silhouette.step, 1, prop.y).ys[0];
      if (mine === undefined) return false;
      return area.props.some((other) => {
        const theirs = other.states[other.state];
        if (other.id === prop.id || theirs === undefined) return false;
        const before = frontAt(theirs, x);
        return before !== undefined && before > mine &&
          drawn(theirs, x).some(([top, bottom]) => top <= mine && mine <= bottom);
      });
    };
    let bare = 0;
    let front = -Infinity;
    for (let x = Math.min(...xs) + state.silhouette.step / 2; x < Math.max(...xs);
      x += state.silhouette.step) {
      const own = drawn(state, x);
      const mine = frontEdge(state.footprint, x - state.silhouette.step / 2,
        state.silhouette.step, 1, prop.y).ys[0];
      if (own.length === 0) {
        if (!hidden(x)) bare += 1;
        continue;
      }
      if (mine !== undefined && footOf(state) < mine - 25) bare += 1;
      front = Math.max(front, frontAt(state, x) ?? -Infinity);
    }
    const foot = Math.max(...state.silhouette.columns.flat().map(([, bottom]) => bottom));
    const at = `${area.id}: prop ${prop.id} (${name})`;
    return [
      ...(bare > 1
        ? [`${at} has ${bare * state.silhouette.step} footprint units with nothing drawn`] : []),
      ...(front - foot > 15
        ? [`${at}: its picture's foot is ${Math.round(front - foot)} units above its front`]
        : []),
    ];
  }));
}

/*
 * Authoring check: a plain blocker must not draw a prop's collision again as
 * a box. A blocker over half or more of a prop footprint's 5-unit cells is
 * that prop's ground contact drawn again, bigger, and its corners are
 * invisible walls (spec 6.2). A pocket or a gap beside a footprint only meets
 * it along an edge.
 */
export function propBlockerErrors(area: Area): string[] {
  return area.blockers.flatMap((blocker, index) => area.props.flatMap((prop) => {
    const cells = (prop.states[prop.state]?.footprint ?? []).flatMap((polygon) => {
      const xs = polygon.map(([x]) => x);
      const ys = polygon.map(([, y]) => y);
      const inside: Point[] = [];
      for (let y = Math.floor(Math.min(...ys) / GRID) * GRID + GRID / 2; y < Math.max(...ys);
        y += GRID)
        for (let x = Math.floor(Math.min(...xs) / GRID) * GRID + GRID / 2; x < Math.max(...xs);
          x += GRID)
          if (pointInPolygon({ x, y }, polygon)) inside.push({ x, y });
      return inside;
    });
    const covered = cells.filter((cell) => pointInPolygon(cell, blocker)).length;
    return cells.length > 0 && covered * 2 >= cells.length
      ? [`${area.id}: blocker ${index} covers prop ${prop.id}'s footprint`]
      : [];
  }));
}
