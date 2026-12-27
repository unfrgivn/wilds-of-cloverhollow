import {writeScenePlan} from './scene-plan.mjs';
import {mapPoint} from '../../src/scene/campaign-math.js';

// Art direction, not new interactables. The campaign defines all positions and gates.
const briefs = {
  bedroom: 'Fold a stitched quilt over the bed rail. Carry the boards through the hall threshold; break the trim across the opening.',
  kitchen: 'Group the berry pancakes under warm light. Tuck chairs inside the dining polygon and connect the stair post to visible treads.',
  plaza: 'Frame the fountain with blossom banks and pale concentric paving. Cut back the striped awning until both party silhouettes clear it.',
  park: 'Wrap the tree house around a forked trunk. Leave sky between its ladder and the tower so each reads from the path.',
  playground: 'Separate play stations with softly worn ground patches. Check moving equipment at both extremes before adding shrubs.',
  school: 'Recess brass cups in an oak cabinet. Repeat the brass on locker handles and leave the classroom threshold clear.',
  classroom: 'Vary the reading corner cushions and curl the pinned artwork. Keep desk aisles wide enough for the companion turn.',
  gym: 'Lead painted court lines to the hoop. Step the bleachers back and roll the edges of the blue mats away from the route.',
  bay: 'Use coral parasol ribs against turquoise water. Cluster shells below ankle height and keep the dock rail low.',
  pass: 'Step snow caps across dark pine boughs. Use warm timber on the lodge approach to separate it from the bus stop.',
  trail: 'Layer cliff faces below the lookout bench. Keep the trail edge continuous where rock shadows cross it.',
  woods: 'Frame the clubhouse with split oak crowns and a knothole. Let filtered light fall across the approach, not over the roof.',
  arcade: 'Give the claw cabinet a raised marquee and visible hanging claw. Keep screen glow local so the ticket counter remains distinct.',
  'east-hall': 'Repeat the school locker kit. Distinguish the art door with layered paper shapes above a clear threshold.',
  music: 'Stagger lacquered bars on the xylophone. Keep the piano lid below the sightline to the instrument shelf.',
  field: 'Fork the oak above the stash. Separate the goal net and tether line in silhouette from both approaches.',
  clubhouse: 'Nest comics beside a creased beanbag. Keep garden and fridge routes clear when the party turns near the rail.',
  lodge: 'Build a stone hearth with an inset ember bed. Catch warm light on cocoa cups without washing out the guestbook.',
  'art-room': 'Angle canvas backs toward the wall. Repeat paint daubs on the work table and keep the sink approach clean.',
  mist: 'Layer fern banks around gully posts. Keep mist below eye level and preserve the seal outline against the path.',
  enchanted: 'Reflect the ancient tree silhouette in a quiet pond. Use carved stone edges to separate inscriptions from leaf litter.',
  hills: 'Frame the ridge below the great oak. Keep the taco flyer legible against still timber rather than moving leaves.',
  sanctuary: 'Shape a shallow birdbath lip and bundled hay. Preserve the animal silhouettes against unpatterned ground.',
  cavern: 'Cluster purple and teal crystal facets around dark rock pockets. Keep the stream edge and lantern light separate.',
  cafe: 'Layer pastry trays behind a curved counter lip. Keep menu lettering clear of window highlights.',
  market: 'Tilt produce bins toward the aisle. Repeat berry colors in the barrel but leave clear floor around the island.',
  parlor: 'Set rounded gelato pans into a pale counter. Save bright stripes for the menu edge, not the floor.',
  'sue-cottage': 'Echo shell curves in the lamp shade. Separate the snack basket from the workbench approach.',
  'jordan-cabin': 'Stack split logs with visible end grain. Keep the rack silhouette distinct from the table and bed.',
  'milo-house': 'Fan sketches over the desk and bind the comics in short stacks. Avoid loose props between the cushions and bed.',
  'rosie-cottage': 'Repeat the rattan weave on a planter rim. Step flower heights down toward the table approach.',
  summit: 'Aim a brass telescope against open sky. Place the thermos against the bench back so it reads against snow.',
  island: 'Give the lighthouse a stepped lantern gallery. Frame the boat landing with low driftwood instead of palm trunks.',
  lane: 'Weave berry stems into fence corners. Break the hedge line where the sign points out of the lane.',
  crossing: 'Pair drooping willow sprays with short fence sections. Keep moving leaves well clear of the kite ribbon.',
  boardwalk: 'Use staggered plank ends and short reed clumps. Keep the ribbon distinct from water glints and grass tips.',
  'root-entry': 'Braid thick roots along the walls. Cut clear recesses around prisms and the lore marker.',
  'canopy-bridges': 'Drop layered crowns below the bridge deck. Interrupt rope silhouettes around the plaque and crossing endpoints.',
  'starlight-nexus': 'Give each totem a distinct carved profile as well as its hue. Leave the gate outline readable without particles.',
  'school-basement': 'Frame the mural with supply shelves. Group the mop and bucket low enough to see the note from the entry.',
  greenhouse: 'Use slender ribs and open bays instead of glass sheets. Separate hive and seed rack silhouettes from the terrarium.',
  'mill-yard': 'Expose the waterwheel paddles above the creek. Keep spray away from the sign and crossing edges.',
  'mill-gearhouse': 'Mesh broad gear teeth on offset shafts. Keep moving teeth behind the usable floor and flour notes.',
  'mill-loft': 'Hang the brass bell from a pegged beam. Check its swing against the ledger and actor headroom.',
  'cavern-mirrors': 'Seat prism faces in dark stone collars. Reserve the brightest values for active reflections rather than edge crystals.',
  'cavern-resonance': 'Split the waterfall into narrow ribbons behind the chimes. Keep the slate readable during the loudest effect.',
  'cavern-heart': 'Nest the heart crystal in fractured geode layers. Leave negative space between the tuning fork prongs.',
  'hot-springs': 'Step wet stones around the bath and localize steam to the water. Keep the entry lip visible from both cameras.',
  'ancient-hollow': 'Layer heartwood rings in the hollow. Keep the folded rocket distinct from pale bark chips.',
  'tidal-market': 'Frame the fish board with rope lashings. Hang shell chimes clear of the bench and keep posts outside the travel lane.',
  'kelp-cove': 'Curve kelp away from the broken hull. Give the logbook a dry pale backing distinct from foam.',
  'grotto-entry': 'Step rounded sea-glass forms down the descent. Leave a quiet rock face behind the tablet.',
  'grotto-vault': 'Set the mural into a scalloped vault. Keep animated tide highlights out of the puzzle markings.',
  'grotto-heart': 'Cup the pearl in a fluted shell. Keep all companion plates visible together and the roll clear of the pearl halo.',
};

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const position = ({x, y}) => {
  const p = mapPoint(x, y);
  return `${x}, ${y} → X ${p.x.toFixed(2)}, Z ${p.z.toFixed(2)}`;
};

export function sceneSheets(world, cast) {
  return Object.values(world.areas).filter(a => a.id !== 'harness').map(area => {
    const {id, name, land, triggers, puzzles} = area;
    if (!Object.hasOwn(briefs, id)) throw new Error(`Missing scene direction: ${id}`);
    const plan = writeScenePlan(area);
    const actors = cast.filter(actor => actor.areas.includes(id));
    const links = actors.map(a => `<li><a href="${a.kind}-${a.id}.html">${escape(a.name)}</a> (${a.kind} · ${a.id})</li>`);
    const doors = triggers.map(({id: door, target, requires}) =>
      `<li>${escape(door)} → <a href="scene-${target.area}.html">${escape(world.areas[target.area].name)}</a> / ${escape(target.spawn)}${requires ? ` · requires ${escape(requires.variable)}` : ''}</li>`);
    const encounters = area.critters.map(c => `${c.id}: ${position(c.point)}`);
    const systems = {puzzles, recurring: area.recurring, playground: area.playground, shelfAnchors: area.shelfAnchors};
    const extra = Object.values(systems).some(Boolean) ? `<details><summary>Additional authored systems (not drawn)</summary><pre>${escape(JSON.stringify(systems, null, 2))}</pre></details>` : '';
    const html = `<h2>Modeling direction</h2><p>${briefs[id]}</p>
      <p><a href="../${id}-scene-plan.svg">Open full plan</a> · 38 authored units per world unit. Check polygon edges, not just their bounding boxes.</p>
      <img class="map" src="../${id}-scene-plan.svg" alt="${escape(name).replaceAll('"','&quot;')} floor plan">
      <h2>Walk the route</h2><p>Enter from each spawn. Check the return path in both camera views. Test gate conditions in the game; the map shows authored states, not a live save.</p>
      <ul>${doors.join('')}</ul><h2>Cast and encounters</h2><ul>${links.join('')}</ul>
      ${encounters.length ? `<pre>${escape(encounters.join('\n'))}</pre>` : ''}
      ${extra}<h2>Layout measurements</h2><pre>${escape(plan.text)}</pre>`;
    return {kind:'scene', id, name, roles:[land, ...(puzzles ? ['puzzle'] : [])], areas:[id], html};
  });
}
