// What stands at every way out of every area, decided by where it leads. Pure,
// so a unit test can read it for the whole game.

// Areas with a ceiling: their exits are doors, stairs and hatches in the room.
export const ROOMS = new Set(['bedroom', 'kitchen', 'greenhouse', 'mill-gearhouse', 'mill-loft', 'school-basement',
  'school', 'classroom', 'east-hall', 'gym', 'music', 'art-room',
  'arcade', 'clubhouse', 'cafe', 'market', 'parlor', 'milo-house', 'rosie-cottage', 'sue-cottage', 'jordan-cabin', 'lodge']);

// What a destination looks like from the outside.
const LOOKS = {
  plaza: 'town', school: 'school', park: 'meadow', sanctuary: 'meadow', field: 'field', hills: 'field',
  lane: 'road', crossing: 'road', playground: 'play',
  bay: 'sea', boardwalk: 'sea', 'tidal-market': 'sea', 'kelp-cove': 'sea', island: 'sea',
  pass: 'snow', 'hot-springs': 'snow', summit: 'snow',
  woods: 'woods', trail: 'woods', 'ancient-hollow': 'woods', 'root-entry': 'woods', 'canopy-bridges': 'woods',
  mist: 'glow', enchanted: 'glow', 'starlight-nexus': 'glow',
  cavern: 'cave', 'cavern-heart': 'cave', 'cavern-mirrors': 'cave', 'cavern-resonance': 'cave',
  'grotto-entry': 'cave', 'grotto-heart': 'cave', 'grotto-vault': 'cave',
  'mill-yard': 'mill', 'mill-loft': 'mill', 'mill-gearhouse': 'mill',
};

// Indoors every exit is spelled out. `scene` is sewn by the room's own builder, as
// is `hung`, whose name `exits.js` hangs beside it. `exits.js` sews `wall` and
// `hatch` itself, where there is nothing to cut.
const INSIDE = {
  'bedroom/hall-door': 'scene', 'kitchen/stairs-up': 'scene', 'kitchen/front-door': 'scene',
  'school/front-doors': 'scene', 'school/classroom-door': 'scene', 'school/east-hall': 'hung',
  'classroom/door': 'scene', 'east-hall/west': 'scene', 'east-hall/gym-doors': 'scene', 'east-hall/music-door': 'scene',
  'east-hall/art-door': 'scene', 'east-hall/school-basement': 'hung', 'school-basement/east-hall': 'scene',
  'gym/door': 'scene', 'gym/back-door': 'scene', 'music/door': 'scene', 'art-room/door': 'scene',
  'arcade/door': 'scene', 'cafe/door': 'scene', 'market/door': 'scene', 'parlor/door': 'scene',
  'milo-house/door': 'scene', 'rosie-cottage/door': 'scene', 'sue-cottage/door': 'scene',
  'jordan-cabin/door': 'scene', 'lodge/door': 'scene', 'clubhouse/ladder': 'hatch', 'greenhouse/hills': 'scene',
  'mill-gearhouse/mill-yard': 'scene', 'mill-gearhouse/mill-loft': 'scene', 'mill-loft/mill-gearhouse': 'wall',
};

// Outdoor doors whose building is already standing.
const BUILT = new Set(['plaza/house-front-door', 'plaza/arcade-door', 'plaza/cafe-door', 'plaza/market-door',
  'plaza/parlor-door', 'mill-yard/mill-gearhouse', 'pass/lodge', 'woods/clubhouse']);

export function exitPlan(areaId, trigger) {
  const key = `${areaId}/${trigger.id}`, target = trigger.target.area;
  // The school is a room, but from the square you walk to its gate, not one door.
  const look = LOOKS[target] ?? (ROOMS.has(target) ? 'home' : undefined);
  if (look === undefined) throw new Error(`${key}: no look for the way to ${target}`);
  if (ROOMS.has(areaId)) {
    const draw = INSIDE[key];
    if (draw === undefined) throw new Error(`${key}: say how this indoor exit is drawn`);
    return {draw, look};
  }
  if (BUILT.has(key)) return {draw: 'built', look};
  return {draw: look === 'home' ? 'facade' : 'path', look};
}
