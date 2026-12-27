// Prints one area's authored (map-pixel) and 3D world layout, and writes a
// labeled SVG scene plan to art/scratch/<area>-scene-plan.svg.
//
// Usage: bun tools/workshop/scene-plan.mjs <area-id>
//
// World positions come from campaign-math.js mapPoint (38 map units per world
// unit, origin at Fountain Plaza 885,627). Nothing here evaluates story flags;
// prop footprints are drawn for every state, current state solid.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { mapPoint, PLAZA_SCALE } from "../../src/scene/campaign-math.js";
import { loadContent } from "../../src/content/load.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SCALE = 2; // review map pixels per authored unit
const HEADER_H = 76;
function main() {
  const { world } = loadContent();
  const id = process.argv[2];
  if (!Object.hasOwn(world.areas, id)) {
    const help = id === '-h' || id === '--help';
    const stream = help ? process.stdout : process.stderr;
    if (id && !help) stream.write(`Unknown area "${id}".\n`);
    stream.write('Usage: bun tools/workshop/scene-plan.mjs <area-id>\n');
    stream.write(`Areas: ${Object.keys(world.areas).sort().join(', ')}\n`);
    process.exitCode = help ? 0 : 1;
    return;
  }
  const plan = writeScenePlan(world.areas[id]);
  console.log(plan.text);
  console.log(`\nSVG: ${plan.path}`);
}

const fmt = (value, digits = 2) => {
  const rounded = Number(value.toFixed(digits));
  return String(Object.is(rounded, -0) ? 0 : rounded);
};
const pair = (x, y) => `(${fmt(x)}, ${fmt(y)})`;
const worldPoint = (x, y) => {
  const point = mapPoint(x, y);
  return `(${fmt(point.x)}, ${fmt(point.z)})`;
};

function boundsOf(polygons) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const polygon of polygons) for (const [x, y] of polygon) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY,
    cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function worldSize(bounds) {
  const low = mapPoint(bounds.minX, bounds.minY);
  const high = mapPoint(bounds.maxX, bounds.maxY);
  return { width: high.x - low.x, height: high.z - low.z };
}

function footprintText(footprint, hidden = false) {
  const polygons = footprint.filter((polygon) => polygon.length > 0);
  if (polygons.length === 0) return hidden ? "hidden, empty footprint" : "empty footprint";
  const bounds = boundsOf(polygons);
  const span = worldSize(bounds);
  return `${polygons.length} poly${polygons.length === 1 ? "" : "s"} ` +
    `${fmt(bounds.width)}x${fmt(bounds.height)}u (${fmt(span.width)}x${fmt(span.height)}w) ` +
    `center authored ${pair(bounds.cx, bounds.cy)} world ${worldPoint(bounds.cx, bounds.cy)}`;
}

function boundsText(polygons) {
  const bounds = boundsOf(polygons);
  if (bounds === null) return "empty";
  const span = worldSize(bounds);
  return `bbox ${fmt(bounds.width)}x${fmt(bounds.height)}u (${fmt(span.width)}x${fmt(span.height)}w) ` +
    `authored center ${pair(bounds.cx, bounds.cy)} world ${worldPoint(bounds.cx, bounds.cy)}`;
}

function npcCondition(npc) {
  const conditions = [];
  if (npc.visibleWhile !== undefined) conditions.push(`visibleWhile=${npc.visibleWhile}`);
  if (npc.hiddenWhile !== undefined) conditions.push(`hiddenWhile=${npc.hiddenWhile}`);
  if (npc.visibleWhenCalmed !== undefined) conditions.push(`visibleWhenCalmed=${npc.visibleWhenCalmed}`);
  if (npc.visibleAfterCalm !== undefined) conditions.push(`visibleAfterCalm=${npc.visibleAfterCalm}`);
  if (npc.hiddenAfterCalm !== undefined) conditions.push(`hiddenAfterCalm=${npc.hiddenAfterCalm}`);
  return conditions.join(", ");
}

// ---------------------------------------------------------------------------
// Text plan
// ---------------------------------------------------------------------------
export function writeScenePlan(area) {
const lines = [];
const say = (line = "") => lines.push(line);
const lowWorld = mapPoint(0, 0);
const highWorld = mapPoint(area.width, area.height);
say(`${area.id}: ${area.name}`);
say(`authored ${fmt(area.width)} x ${fmt(area.height)} units | ` +
  `world x ${fmt(lowWorld.x)}..${fmt(highWorld.x)}, z ${fmt(lowWorld.z)}..${fmt(highWorld.z)} ` +
  `(${PLAZA_SCALE} units/world, mapPoint)`);

say("");
if (area.walkable.length > 0 && area.walkable.every((point) => Array.isArray(point) && point.length >= 2)) {
  say(`walkable (${area.walkable.length} pts)`);
  say(`  authored ${area.walkable.map(([x, y]) => pair(x, y)).join(" ")}`);
  say(`  world    ${area.walkable.map(([x, y]) => worldPoint(x, y)).join(" ")}`);
} else {
  say("walkable: none");
}

say("");
say(`solids: blockers (${area.blockers.length}), crossings (${area.crossings?.length ?? 0}), ` +
  `prop footprints (${area.props.length} props), NPC footprints (${area.npcs.length} NPCs)`);
area.blockers.forEach((polygon, index) => {
  say(`  blocker #${index}`.padEnd(32) + ` ${polygon.length} pts  ${boundsText([polygon])}`);
});
(area.crossings ?? []).forEach((crossing) => {
  say(`  crossing ${crossing.id}`.padEnd(32) + ` opens=${crossing.opens}  ${boundsText([crossing.polygon])}`);
});

say("");
say(`props (${area.props.length})`);
for (const prop of area.props) {
  const states = Object.entries(prop.states);
  const tag = prop.painted ? `${prop.kind}, painted` : prop.kind;
  const head = `  ${prop.id.padEnd(20)} [${tag}] authored ${pair(prop.x, prop.y)} world ${worldPoint(prop.x, prop.y)}`;
  if (states.length === 1) {
    const [name, state] = states[0];
    say(`${head}  ${name}: ${footprintText(state.footprint, state.hidden)}`);
  } else {
    say(`${head}  current=${prop.state}${prop.rules.length > 0 ? ` rules=${prop.rules.length}` : ""}`);
    for (const [name, state] of states) say(`      ${name}: ${footprintText(state.footprint, state.hidden)}`);
  }
}

say("");
say(`npcs (${area.npcs.length})`);
for (const npc of area.npcs) {
  const condition = npcCondition(npc);
  const footprint = npc.footprint.length > 0
    ? footprintText([npc.footprint]) : "no footprint";
  const extra = [
    condition.length > 0 ? condition : null,
    npc.stroll !== undefined ? `stroll=${npc.stroll.waypoints.length} pts` : null,
  ].filter(Boolean);
  say(`  ${npc.id.padEnd(20)} ${npc.prompt.padEnd(5)} ${npc.facing.padEnd(5)} ` +
    `authored ${pair(npc.point.x, npc.point.y)} world ${worldPoint(npc.point.x, npc.point.y)}  ` +
    `footprint ${footprint}${extra.length > 0 ? `  [${extra.join("; ")}]` : ""}`);
}

say("");
const spawns = Object.entries(area.spawns);
say(`spawns (${spawns.length})`);
for (const [name, spawn] of spawns) {
  say(`  ${name.padEnd(20)} ${spawn.facing.padEnd(5)} authored ${pair(spawn.x, spawn.y)} ` +
    `world ${worldPoint(spawn.x, spawn.y)}`);
}

say("");
say(`interactables (${area.interactables.length})`);
for (const item of area.interactables) {
  say(`  ${item.id.padEnd(20)} ${item.prompt.padEnd(5)} authored ${pair(item.point.x, item.point.y)} ` +
    `world ${worldPoint(item.point.x, item.point.y)}  knot=${item.knot}`);
}

say("");
say(`transitions (${area.triggers.length})`);
for (const trigger of area.triggers) {
  const detail = [
    trigger.kind !== undefined ? `kind=${trigger.kind}` : null,
    trigger.label !== undefined ? `label=${trigger.label}` : null,
    trigger.requires !== undefined
      ? `requires ${trigger.requires.variable} -> ${trigger.requires.knot}` : null,
    trigger.requiresAfterBoss !== undefined
      ? `afterBoss ${trigger.requiresAfterBoss.critter}:${trigger.requiresAfterBoss.variable}` : null,
    trigger.oneWay === true ? "oneWay" : null,
    trigger.signPos !== undefined
      ? `sign authored ${pair(trigger.signPos.x, trigger.signPos.y)} world ${worldPoint(trigger.signPos.x, trigger.signPos.y)}`
      : null,
  ].filter(Boolean);
  say(`  ${trigger.id.padEnd(20)} -> ${trigger.target.area}:${trigger.target.spawn}  ` +
    `${trigger.polygon.length} pts  ${boundsText([trigger.polygon])}` +
    `${detail.length > 0 ? `  ${detail.join("; ")}` : ""}`);
}

// ---------------------------------------------------------------------------
// SVG map
// ---------------------------------------------------------------------------
const mapW = area.width * SCALE;
const mapH = area.height * SCALE;
const X = (value) => value * SCALE;
const Y = (value) => value * SCALE;
const esc = (value) => String(value)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");
const polygonPoints = (polygon) =>
  polygon.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
const shape = (tag, attrs) => `<${tag} ${attrs}/>`;
const polygon = (points, attrs) => shape("polygon", `points="${polygonPoints(points)}" ${attrs}`);
const labels = [];
const label = (x, y, content, className = "label", priority = 1) =>
  labels.push({ x, y, text: String(content), className, anchor: "start", priority });
const centerLabel = (x, y, content, className = "label small", priority = 2) =>
  labels.push({ x, y, text: String(content), className, anchor: "middle", priority });
const LABEL_OFFSETS = [
  [0, 0], [0, -26], [0, 26], [-32, 0], [32, 0], [0, -52], [0, 52], [-64, 0], [64, 0],
  [-32, -26], [32, -26], [-32, 26], [32, 26], [0, -78], [0, 78], [-96, 0], [96, 0],
  [-64, -26], [64, -26], [-64, 26], [64, 26], [0, -104], [0, 104], [-128, 0], [128, 0],
];
const labelBox = (item, x, y) => {
  const size = item.className.includes("small") ? 19 : 22;
  const width = item.text.length * size * 0.58 + 8;
  const height = size + 6;
  const left = item.anchor === "middle" ? x - width / 2 : x;
  const top = item.anchor === "middle" ? y - height / 2 : y - size * 0.8;
  return { left, top, right: left + width, bottom: top + height };
};
// Greedy label placement: keep labels inside the map and push colliding
// labels to the nearest free spot, marker labels before prop labels.
function resolveLabels() {
  const placedBoxes = [];
  const placed = [];
  const ordered = labels.map((item, index) => ({ ...item, index }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index);
  for (const item of ordered) {
    let best = null;
    for (const [dx, dy] of LABEL_OFFSETS) {
      const x = item.x + dx, y = item.y + dy;
      const box = labelBox(item, x, y);
      if (box.left < 2 || box.top < 2 || box.right > mapW - 2 || box.bottom > mapH - 2) continue;
      let overlap = 0;
      for (const other of placedBoxes) {
        const ox = Math.min(box.right, other.right) - Math.max(box.left, other.left);
        const oy = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
        if (ox > 0 && oy > 0) overlap += ox * oy;
      }
      if (overlap === 0) { best = { x, y, box }; break; }
      if (best === null || overlap < best.overlap) best = { x, y, box, overlap };
    }
    if (best === null) best = { x: item.x, y: item.y, box: labelBox(item, item.x, item.y) };
    placedBoxes.push(best.box);
    placed.push({ ...item, x: best.x, y: best.y });
  }
  return placed;
}

const FACING = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function facingArrow(x, y, facing, length, color) {
  const direction = FACING[facing] ?? FACING.down;
  const x1 = X(x), y1 = Y(y);
  const x2 = X(x + direction[0] * length), y2 = Y(y + direction[1] * length);
  const sideX = -direction[1], sideY = direction[0];
  const backX = x2 - direction[0] * 10, backY = y2 - direction[1] * 10;
  const head = `${fmt(x2, 1)},${fmt(y2, 1)} ` +
    `${fmt(backX + sideX * 6, 1)},${fmt(backY + sideY * 6, 1)} ` +
    `${fmt(backX - sideX * 6, 1)},${fmt(backY - sideY * 6, 1)}`;
  return `<line x1="${fmt(x1, 1)}" y1="${fmt(y1, 1)}" x2="${fmt(x2, 1)}" y2="${fmt(y2, 1)}" ` +
    `stroke="${color}" stroke-width="4" stroke-linecap="round"/>` +
    shape("polygon", `points="${head}" fill="${color}"`);
}

function groundLayer() {
  if (area.ground === undefined) return "";
  const manifestPath = join(ROOT, "public", "assets", "areas", area.ground, "ground.json");
  if (!existsSync(manifestPath)) return "";
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch {
    return "";
  }
  if (!Array.isArray(manifest.tiles)) return "";
  return manifest.tiles.map((tile) =>
    `<image href="../../public/assets/areas/${esc(area.ground)}/${esc(tile.file)}" ` +
    `x="${tile.x}" y="${tile.y}" width="${tile.width}" height="${tile.height}" ` +
    `preserveAspectRatio="none" opacity="0.9"/>`).join("");
}

function gridLayer() {
  const parts = [];
  for (let gx = 0; gx <= area.width; gx += 100) {
    parts.push(`<line x1="${X(gx)}" y1="0" x2="${X(gx)}" y2="${mapH}" ` +
      `stroke="#3b2f2233" stroke-width="1.5" stroke-dasharray="6 8"/>`);
    parts.push(`<text x="${X(gx) + 6}" y="${mapH - 10}" class="grid-label">${gx}</text>`);
  }
  for (let gy = 0; gy <= area.height; gy += 100) {
    parts.push(`<line x1="0" y1="${Y(gy)}" x2="${mapW}" y2="${Y(gy)}" ` +
      `stroke="#3b2f2233" stroke-width="1.5" stroke-dasharray="6 8"/>`);
    if (gy < area.height)
      parts.push(`<text x="8" y="${Math.max(22, Y(gy) - 7)}" class="grid-label">${gy}</text>`);
  }
  return parts.join("");
}

function children(polygons, attrs, role) {
  return `<g data-role="${esc(role)}">` +
    polygons.map((points) => polygon(points, attrs)).join("") + "</g>";
}

const layers = [];
layers.push(groundLayer());
layers.push(gridLayer());

// Walkable floor.
layers.push(polygon(area.walkable,
  `fill="#2fb34a38" stroke="#198754" stroke-width="7" data-role="walkable"`));
const walkBounds = boundsOf([area.walkable]);
if (walkBounds !== null) {
  centerLabel(X(walkBounds.cx), Y(walkBounds.cy), `walkable (${area.walkable.length} pts)`);
}

// Crossings are solid while closed.
for (const crossing of area.crossings ?? []) {
  layers.push(polygon(crossing.polygon,
    `fill="#8ed8f844" stroke="#287a9e" stroke-width="5" stroke-dasharray="14 9" data-role="crossing"`));
  const bounds = boundsOf([crossing.polygon]);
  if (bounds !== null) centerLabel(X(bounds.cx), Y(bounds.cy), `crossing ${crossing.id} (opens: ${crossing.opens})`);
}

// Prop footprints: current state filled, every other state dashed.
for (const prop of area.props) {
  const parts = [];
  const stateEntries = Object.entries(prop.states);
  for (const [stateName, state] of stateEntries) {
    if (state.footprint.length === 0) continue;
    const current = stateName === prop.state;
    const dash = current
      ? (prop.painted ? ` stroke-dasharray="10 6"` : "")
      : ` stroke-dasharray="4 6" opacity="0.75"`;
    const attrs = current
      ? `fill="#f08c0044" stroke="#b35900" stroke-width="4"${dash} data-role="prop" data-prop="${esc(prop.id)}" data-state="${esc(stateName)}"`
      : `fill="none" stroke="#b35900" stroke-width="3"${dash} data-role="prop-state" data-prop="${esc(prop.id)}" data-state="${esc(stateName)}"`;
    for (const points of state.footprint) parts.push(polygon(points, attrs));
  }
  if (parts.length > 0) layers.push(`<g><title>${esc(prop.id)} (${esc(prop.kind)})</title>${parts.join("")}</g>`);
  const currentState = prop.states[prop.state] ?? stateEntries[0]?.[1];
  const bounds = currentState === undefined ? null : boundsOf(currentState.footprint);
  if (bounds !== null) centerLabel(X(bounds.cx), Y(bounds.cy), prop.id, "label small", 3);
}

// Plain blockers.
area.blockers.forEach((points, index) => {
  layers.push(polygon(points,
    `fill="#d9484855" stroke="#a11" stroke-width="5" data-role="blocker" data-index="${index}"`));
  const bounds = boundsOf([points]);
  if (bounds !== null) centerLabel(X(bounds.cx), Y(bounds.cy), `blocker #${index}`);
});

// NPCs: solid footprints plus their stand points and facing.
for (const npc of area.npcs) {
  if (npc.footprint.length > 0) {
    layers.push(polygon(npc.footprint,
      `fill="#17c3e044" stroke="#0a7f99" stroke-width="4" data-role="npc-footprint" data-npc="${esc(npc.id)}"`));
  }
  const cx = X(npc.point.x), cy = Y(npc.point.y);
  layers.push(`<g data-role="npc" data-npc="${esc(npc.id)}">` +
    `<circle cx="${fmt(cx, 1)}" cy="${fmt(cy, 1)}" r="9" fill="#0a7f99" stroke="#fff" stroke-width="3"/>` +
    facingArrow(npc.point.x, npc.point.y, npc.facing, 15, "#075985") + "</g>");
  const condition = [npc.visibleWhile, npc.hiddenWhile, npc.visibleWhenCalmed,
    npc.visibleAfterCalm, npc.hiddenAfterCalm].find((value) => value !== undefined);
  const suffix = condition === undefined ? "" : ` (${condition})`;
  label(cx + 16, cy - 10, `npc:${npc.id} [${npc.prompt}]${suffix}`, "label", 0);
}

// Transitions / triggers.
for (const trigger of area.triggers) {
  layers.push(polygon(trigger.polygon,
    `fill="#e0309a33" stroke="#c0157f" stroke-width="5" data-role="transition" ` +
    `data-transition="${esc(trigger.id)}" data-target="${esc(trigger.target.area)}:${esc(trigger.target.spawn)}"`));
  const bounds = boundsOf([trigger.polygon]);
  if (bounds !== null) {
    const requires = trigger.requires === undefined ? "" : ` [${trigger.requires.variable}]`;
    const top = Math.max(bounds.minY - 12, 16);
    centerLabel(X(bounds.cx), Y(top),
      `${trigger.id} -> ${trigger.target.area}:${trigger.target.spawn}${requires}`, "label small", 1);
  }
}

// Spawns.
for (const [name, spawn] of Object.entries(area.spawns)) {
  const cx = X(spawn.x), cy = Y(spawn.y);
  layers.push(`<g data-role="spawn" data-spawn="${esc(name)}">` +
    `<circle cx="${fmt(cx, 1)}" cy="${fmt(cy, 1)}" r="15" fill="#f5c518" stroke="#543" stroke-width="4"/>` +
    `<circle cx="${fmt(cx, 1)}" cy="${fmt(cy, 1)}" r="4" fill="#543"/>` +
    facingArrow(spawn.x, spawn.y, spawn.facing, 22, "#543") + "</g>");
  label(cx + 20, cy - 12, `spawn:${name}`, "label", 0);
}

// Interactables.
for (const item of area.interactables) {
  const cx = X(item.point.x), cy = Y(item.point.y);
  const r = 13;
  layers.push(shape("polygon",
    `points="${fmt(cx, 1)},${fmt(cy - r, 1)} ${fmt(cx + r, 1)},${fmt(cy, 1)} ` +
    `${fmt(cx, 1)},${fmt(cy + r, 1)} ${fmt(cx - r, 1)},${fmt(cy, 1)}" ` +
    `fill="#ede9fe" stroke="#7c3aed" stroke-width="4" data-role="interactable" data-id="${esc(item.id)}"`));
  label(cx + 18, cy + 24, `${item.id} [${item.prompt}]`, "label", 0);
}

// Legend laid out below the map so it never hides geometry.
const legendItems = [
  ["walkable", `fill="#2fb34a38" stroke="#198754" stroke-width="4"`],
  ["blocker", `fill="#d9484855" stroke="#a11" stroke-width="4"`],
  ["crossing (solid when closed)", `fill="#8ed8f844" stroke="#287a9e" stroke-width="4" stroke-dasharray="10 6"`],
  ["prop footprint (current; dashed = painted)", `fill="#f08c0044" stroke="#b35900" stroke-width="4"`],
  ["prop footprint (other state)", `fill="none" stroke="#b35900" stroke-width="3" stroke-dasharray="4 6"`],
  ["NPC footprint + facing", `fill="#17c3e044" stroke="#0a7f99" stroke-width="4"`],
  ["transition", `fill="#e0309a33" stroke="#c0157f" stroke-width="4"`],
  ["spawn + facing", `fill="#f5c518" stroke="#543" stroke-width="4"`],
  ["interactable", `fill="#ede9fe" stroke="#7c3aed" stroke-width="4"`],
];
const legendCols = Math.max(1, Math.min(legendItems.length, Math.floor((mapW - 40) / 430)));
const legendRows = Math.ceil(legendItems.length / legendCols);
const legendH = legendRows * 40 + 62;
const legendParts = [`<rect x="0" y="0" width="${mapW}" height="${legendH}" fill="#f3efe4"/>`,
  `<line x1="0" y1="0" x2="${mapW}" y2="0" stroke="#c9bfa8" stroke-width="2"/>`];
legendItems.forEach(([text, attrs], index) => {
  const col = index % legendCols, row = Math.floor(index / legendCols);
  const x = 28 + col * 430, y = 34 + row * 40;
  const swatch = attrs.includes("stroke-width=\"3\"")
    ? shape("polygon", `points="${x},${y - 4} ${x + 30},${y - 4} ${x + 30},${y + 12} ${x},${y + 12}" ${attrs}`)
    : shape("rect", `x="${x}" y="${y - 8}" width="30" height="18" ${attrs}`);
  legendParts.push(swatch);
  legendParts.push(`<text x="${x + 42}" y="${y + 8}" class="legend-label">${esc(text)}</text>`);
});
legendParts.push(`<text x="28" y="${30 + legendRows * 40}" class="legend-label">` +
  `grid = 100 authored units · labels are area ids · generated by scene-plan.mjs</text>`);

const totalH = HEADER_H + mapH + legendH;
const displayW = Math.min(mapW, 1600);
const displayH = Math.round((displayW * totalH) / mapW);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${displayW}" height="${displayH}" ` +
  `viewBox="0 0 ${mapW} ${totalH}">
<style>
.label { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 22px; font-weight: 600; fill: #1d1a16; paint-order: stroke; stroke: #ffffffe0; stroke-width: 5px; stroke-linejoin: round; }
.small { font-size: 19px; font-weight: 500; }
.center { text-anchor: middle; dominant-baseline: middle; }
.grid-label { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 17px; font-weight: 500; fill: #3b2f2299; paint-order: stroke; stroke: #ffffffaa; stroke-width: 3px; }
.legend-label { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 18px; font-weight: 500; fill: #2a241c; }
.title { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 34px; font-weight: 700; fill: #1d1a16; }
.subtitle { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 19px; font-weight: 500; fill: #4a4035; }
</style>
<rect width="${mapW}" height="${totalH}" fill="#fcfbf6"/>
<text x="28" y="42" class="title">${esc(area.id)}: ${esc(area.name)}</text>
<text x="28" y="68" class="subtitle">authored ${fmt(area.width)} x ${fmt(area.height)} units, ${SCALE} px/unit map; ` +
  `world via campaign-math.js mapPoint (${PLAZA_SCALE} units/world, origin 885,627)</text>
<g transform="translate(0,${HEADER_H})">
${layers.filter((part) => part.length > 0).join("\n")}
<g data-role="labels">${resolveLabels().map((item) =>
  `<text x="${fmt(item.x, 1)}" y="${fmt(item.y, 1)}" class="${item.className}${item.anchor === "middle" ? " center" : ""}">${esc(item.text)}</text>`).join("")}</g>
</g>
<g transform="translate(0,${HEADER_H + mapH})">
${legendParts.join("\n")}
</g>
</svg>`;

const outDir = join(ROOT, "art", "scratch");
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, `${area.id}-scene-plan.svg`);
writeFileSync(outPath, svg);

return {text: lines.join("\n"), path: relative(ROOT, outPath)};
}

if (import.meta.main) main();
