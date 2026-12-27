// Cast reference toolkit for the scene workshop.
//
// castSheets(world) turns a world from src/content/load.ts into one sheet per
// cast id: inner HTML fragments for art/scratch/workshop/<kind>-<id>.html.
// It reads local atlas JSON files (no network, no writes, no dependencies) so
// sprite frame previews use the real crops, filenames and animation inventory.
//
// Data provenance: cast content comes from world.characters, world.party,
// world.critters and world.npcProfiles. Live placements come from
// world.areas (npcs, set pieces, recurring dens), world.cutscenes and party
// links. Fae has no world.characters entry; her atlas and rig constants are
// the documented source constants below.
import { readFileSync, readdirSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const PUBLIC_DIR = join(ROOT, "public");
const PAGE_ASSET_PREFIX = "../../../public/";
const PREVIEW_MAX = 112;
const NON_SCENE_AREA_IDS = new Set(["harness"]);
const DEFAULT_SCALE = 0.5;
const FAE_ID = "fae";
const FAE_ATLAS = "assets/characters/fae/fae.json";
const FAE_BOX = { width: 50, height: 140 };
const FAE_BATTLE_SCALE = 0.72;

// src/render/overworld-scenery.ts ADULT_NPCS. This is deliberately not
// npcProfiles.adult: the renderer's height rule uses this exact set.
const ADULT_NPC_IDS = new Set([
  "mom", "dad", "teacher", "nurse", "coach", "music-teacher", "fern", "chef",
  "barnaby", "bree", "buster", "bay-keeper", "pass-keeper", "pippin", "penny",
]);

const NPC_CONDITION_FIELDS = [
  "visibleWhile", "hiddenWhile", "visibleWhenCalmed", "visibleAfterCalm", "hiddenAfterCalm",
];

const STYLE = `<style>
.frames{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin:8px 0 0;padding:0}
.frame{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:84px}
.sprite{display:block;border:1px solid #c9bfa8;border-radius:6px;background-color:#f7f3e8}
.frame-name{font:11px/1.25 ui-monospace,SFMono-Regular,Menlo,monospace;color:#4a4035;word-break:break-all;text-align:center}
.cast-meta{color:#4a4035}
</style>`;

const PERSONALITY_CUES = {
  gardener: "apron or pockets, sun hat, trowel or watering can silhouette",
  sailor: "coat and cap, sturdy boots, sea-worn props",
  naturalist: "field vest, satchel, field notebook",
  cozy: "soft knit layers, apron or mug, warm rounded silhouette",
  scholar: "cardigan, book or glasses, tidy silhouette",
  ranger: "cap, scarf, field badge, boots",
  "kid-bouncy": "compact kid proportions, bouncy breathing idle, bright accents",
  artist: "studio smock or apron, brush or sketchbook prop",
  shepherd: "wool layers, crook or wide hat",
  chef: "chef hat or apron, rolled sleeves, kitchen prop",
  teacher: "cardigan or blazer, book or pointer",
  family: "parent silhouette, soft home clothes",
  fairy: "tiny winged hover rig, glow accent",
  mystic: "cloak, star motifs, calm upright silhouette",
};

const SPECIES_CUES = {
  frog: "round squat frog with a wide mouth and springy hind legs; squash-and-stretch hops",
  pup: "round puppy with floppy ears and a wagging tail; springy bounce",
  cat: "compact kitten with pointed ears and a curling tail; pounce and stretch",
  raccoon: "masked raccoon with a ringed tail; low sneak and grabby paws",
  bluebird: "round songbird with a small beak and flicking wings",
  hamster: "plump hamster with cheek pouches; scurry and cheek puff",
  bunny: "long-eared bunny with a puff tail; double hop",
  lamb: "woolly lamb with a fluffy crown and short legs; bouncy trot",
  hedgehog: "round hedgehog with a spiked back; curl and roll",
  squirrel: "big-tailed squirrel; twirl, chatter and quick hop",
  gull: "wide-winged gull with a sharp beak; awkward strut and wing flare",
  owl: "round owl with big eyes; head tilt and wing tuck",
  crab: "wide crab with two raised claws; sideways scuttle",
  penguin: "upright penguin with flippers and a round belly; waddle",
  bat: "tiny bat with membrane wings and big ears; flutter",
  "crystal-mole": "burrowing mole with broad claws and crystal growths; peek and dig",
  "moon-owl": "large moon owl with starry plumage and a tall ear tuft; slow wing spread",
  "star-moth": "fuzzy moth with starry wing panels and feathery antennae; fluttering hover",
  "echo-fox": "slim fox with oversized ears and a sweeping tail; quick sideways feint",
  "quartz-badger": "stocky badger with a quartz stripe and broad paws; low bulldoze",
  otter: "long otter body with a thick tapering tail; tumble and glide",
  pelican: "tall pelican with a pouch beak and broad wings; bobbing sway",
  "arcade-keeper": "humanoid arcade keeper with a game-token motif and showman stance",
  "lodge-keeper": "humanoid lodge keeper layered in warm winter lodge gear",
  lifeguard: "humanoid lifeguard with a rescue-float motif and beach stance",
  "hooded-kid": "hooded kid boss with a purple hoodie and scribbling purple fizz; calm reveal is Milo, and the school NPC uses a separate character sheet",
  "art-teacher": "humanoid art teacher with smock, palette and painterly flourishes",
  principal: "humanoid principal in a tidy school-office silhouette with a megaphone presence",
  "taco-chef": "humanoid chef with a taco-truck apron and cooking props",
  "dream-stag": "tall dream stag with branching antlers and trailing dream wisps",
  custodian: "humanoid caretaker with work clothes and cleaning tools",
  "mill-keeper": "humanoid mill keeper dusted in flour with miller gear",
  "quartz-guardian": "tall quartz stag with crystalline antlers and faceted body planes",
  "ski-captain": "humanoid ski captain with alpine layers, goggles and winter gear",
  "harbor-master": "humanoid harbor master with a captain coat and anchor motif",
  "glass-sculptor": "humanoid sculptor with glass shards and a curved artisan silhouette",
};

function esc(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function num(value, digits = 3) {
  if (typeof value !== "number" || !Number.isFinite(value)) return String(value);
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function humanizeId(id) {
  return String(id).split("-").filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function code(value) {
  return `<code>${esc(value)}</code>`;
}

function sceneLink(areaId) {
  const href = `scene-${areaId}.html`;
  return `<a href="${esc(href)}">${esc(href)}</a>`;
}

function pageLink(kind, id) {
  const href = `${kind}-${id}.html`;
  return `<a href="${esc(href)}">${esc(href)}</a>`;
}

function conditionFields(npc) {
  const fields = [];
  for (const field of NPC_CONDITION_FIELDS) {
    if (npc[field] !== undefined) fields.push(`${field}=${String(npc[field])}`);
  }
  return fields;
}

function conditionText(npc) {
  const fields = conditionFields(npc);
  return fields.length === 0 ? "unconditional (no visibility fields)" : fields.join(", ");
}

function footprintText(polygon) {
  if (!Array.isArray(polygon) || polygon.length === 0) return "none";
  return `[${polygon.map((point) => `[${num(point[0], 2)}, ${num(point[1], 2)}]`).join(", ")}]`;
}

function pointText(point) {
  return `(${num(point.x, 2)}, ${num(point.y, 2)})`;
}

function strollText(npc) {
  if (!isRecord(npc.stroll)) return "";
  const waypoints = Array.isArray(npc.stroll.waypoints)
    ? npc.stroll.waypoints.map((point) => pointText(point)).join(" ")
    : "";
  return ` · stroll: ${npc.stroll.waypoints?.length ?? 0} waypoints [${waypoints}], speed ${num(npc.stroll.speed, 3)}, pauseTicks ${num(npc.stroll.pauseTicks, 0)}`;
}

function triggerText(trigger) {
  if (!isRecord(trigger)) return "no trigger";
  const parts = [String(trigger.kind ?? "trigger")];
  for (const key of ["area", "knot", "critter", "variable", "requiresVariable", "forbidsVariable", "once"]) {
    if (trigger[key] !== undefined) parts.push(`${key}=${String(trigger[key])}`);
  }
  return parts.join(", ");
}

function formatCheck(check) {
  if (!isRecord(check)) return "no check";
  const kind = String(check.kind ?? "unknown");
  if (kind === "ring") {
    return `ring (ticks ${num(check.ticks, 0)}, targetTick ${num(check.targetTick, 0)}, greatWindow ${num(check.greatWindow, 0)}, goodWindow ${num(check.goodWindow, 0)})`;
  }
  if (kind === "charge") {
    return `charge (waitTicks ${num(check.waitTicks, 0)}, maxTicks ${num(check.maxTicks, 0)}, targetTick ${num(check.targetTick, 0)}, greatWindow ${num(check.greatWindow, 0)}, goodWindow ${num(check.goodWindow, 0)})`;
  }
  if (kind === "chain") {
    const arrivals = Array.isArray(check.arrivals) ? check.arrivals.map((value) => num(value, 0)).join(", ") : "";
    return `chain (travelTicks ${num(check.travelTicks, 0)}, hitWindow ${num(check.hitWindow, 0)}, arrivals [${arrivals}], look ${String(check.look ?? "none")})`;
  }
  return `${kind} (${JSON.stringify(check)})`;
}

function facesRightText(facesRight) {
  if (facesRight === undefined) return "undefined (all body frames authored facing left; no battle mirror)";
  if (facesRight === "all") return '"all" (every body frame authored facing right; battle mirrors them to face left)';
  return `[${facesRight.join(", ")}] (listed frames authored facing right and mirrored in battle; the rest face left as authored)`;
}

// ---------------------------------------------------------------------------
// Atlas reading (local JSON, cached per castSheets call)
// ---------------------------------------------------------------------------
function atlasInfo(ref, cache) {
  if (cache.atlases.has(ref)) return cache.atlases.get(ref);
  const filePath = join(PUBLIC_DIR, ref);
  let raw;
  try {
    raw = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`workshop-cast.mjs: cannot read atlas ${ref}: ${error.message}`);
  }
  const dir = posix.dirname(ref);
  const imageRel = typeof raw?.meta?.image === "string" && raw.meta.image.length > 0
    ? posix.normalize(posix.join(dir, raw.meta.image)) : null;
  const info = {
    ref,
    jsonPath: `public/${ref}`,
    jsonFile: posix.basename(ref),
    imageRel,
    imagePath: imageRel === null ? null : `public/${imageRel}`,
    imageFile: imageRel === null ? null : posix.basename(imageRel),
    imageUrl: imageRel === null ? null : `${PAGE_ASSET_PREFIX}${imageRel}`,
    meta: isRecord(raw?.meta) ? raw.meta : {},
    frames: isRecord(raw?.frames) ? raw.frames : {},
    animations: isRecord(raw?.animations) ? raw.animations : {},
  };
  cache.atlases.set(ref, info);
  return info;
}

function siblingAtlasRefs(ref, cache) {
  const dir = posix.dirname(ref);
  if (!cache.directories.has(dir)) {
    let files = [];
    try {
      files = readdirSync(join(PUBLIC_DIR, dir)).filter((file) => file.endsWith(".json")).sort();
    } catch {
      files = [];
    }
    cache.directories.set(dir, files.map((file) => posix.join(dir, file)));
  }
  const siblings = cache.directories.get(dir);
  return [ref, ...siblings.filter((candidate) => candidate !== ref)];
}

function frameRect(spec) {
  const rect = isRecord(spec) ? spec.frame : null;
  if (!isRecord(rect)) return null;
  const { x, y, w, h } = rect;
  if (![x, y, w, h].every((value) => typeof value === "number" && Number.isFinite(value))) return null;
  if (w <= 0 || h <= 0) return null;
  return { x, y, w, h };
}

function atlasSize(info) {
  const size = info.meta.size;
  if (isRecord(size) && Number.isFinite(size.w) && Number.isFinite(size.h) && size.w > 0 && size.h > 0) {
    return { w: size.w, h: size.h };
  }
  let w = 0;
  let h = 0;
  for (const spec of Object.values(info.frames)) {
    const rect = frameRect(spec);
    if (rect === null) continue;
    w = Math.max(w, rect.x + rect.w);
    h = Math.max(h, rect.y + rect.h);
  }
  return w > 0 && h > 0 ? { w, h } : null;
}

function uniqueFrameSizes(info) {
  const sizes = new Map();
  for (const spec of Object.values(info.frames)) {
    const rect = frameRect(spec);
    if (rect === null) continue;
    sizes.set(`${rect.w}x${rect.h}`, { w: rect.w, h: rect.h });
  }
  return [...sizes.values()];
}

function frameSizeText(info) {
  const sizes = uniqueFrameSizes(info);
  if (sizes.length === 0) return "no frame rectangles";
  return sizes.map(({ w, h }) => `${w}×${h}`).join(" / ");
}

function scaledFrameSizeText(info, scale) {
  const sizes = uniqueFrameSizes(info);
  if (sizes.length === 0) return "no frame rectangles";
  return sizes.map(({ w, h }) =>
    `${w}×${h} px frame × ${num(scale, 4)} = ${num(w * scale, 2)}×${num(h * scale, 2)} px`
  ).join("; ");
}

function orderedFrameNames(info) {
  const seen = new Set();
  const ordered = [];
  for (const names of Object.values(info.animations)) {
    if (!Array.isArray(names)) continue;
    for (const name of names) {
      if (typeof name !== "string" || seen.has(name)) continue;
      seen.add(name);
      ordered.push(name);
    }
  }
  return {
    ordered,
    orphaned: Object.keys(info.frames).filter((name) => !seen.has(name)).sort(),
  };
}

function collectAtlases(entity, ctx) {
  const list = [];
  const add = (ref, label) => {
    if (typeof ref !== "string" || ref.length === 0) return;
    const refs = siblingAtlasRefs(ref, ctx.cache);
    refs.forEach((candidate, index) => {
      const existing = list.find((item) => item.ref === candidate);
      if (existing !== undefined) {
        if (candidate === ref && !existing.labels.includes(label)) existing.labels.push(label);
        return;
      }
      let candidateLabel = label;
      if (index > 0) {
        const file = posix.basename(candidate);
        candidateLabel = file.includes("poses") ? "Expressive pose atlas"
          : file.includes("faint") ? "Battle defeat atlas" : "Sibling atlas";
      }
      list.push({ ref: candidate, labels: [candidateLabel] });
    });
  };
  if (entity.fae) add(FAE_ATLAS, "Player overworld atlas");
  if (entity.character) add(entity.character.atlas, "NPC overworld atlas");
  if (entity.party) add(entity.party.atlas, "Party overworld atlas");
  if (entity.critter) add(entity.critter.atlas, "Foe battle/overworld atlas");
  return list;
}

// ---------------------------------------------------------------------------
// Live-data index
// ---------------------------------------------------------------------------
function resolveCutsceneId(raw, castIds) {
  if (typeof raw !== "string" || raw.length === 0) return null;
  if (raw === FAE_ID) return castIds.has(FAE_ID) ? FAE_ID : null;
  if (raw.startsWith("npc:")) {
    const id = raw.slice(4);
    return castIds.has(id) ? id : null;
  }
  if (raw.startsWith("party:")) {
    const key = raw.slice(6);
    return /^\d+$/.test(key) ? null : (castIds.has(key) ? key : null);
  }
  if (raw.startsWith("temp:")) {
    const id = raw.slice(5);
    return castIds.has(id) ? id : null;
  }
  return castIds.has(raw) ? raw : null;
}

function cutsceneRefsFor(cutscene, castIds) {
  const refs = new Map();
  const add = (raw, label) => {
    const id = resolveCutsceneId(raw, castIds);
    if (id === null) return;
    let labels = refs.get(id);
    if (labels === undefined) {
      labels = new Set();
      refs.set(id, labels);
    }
    labels.add(label);
  };
  const walk = (value) => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (!isRecord(value)) return;
    for (const [key, item] of Object.entries(value)) {
      if (key === "actor" && typeof item === "string") add(item, `actor=${item}`);
      else if (key === "sprite" && typeof item === "string") add(item, `sprite=${item}`);
      else if (key === "speaker" && typeof item === "string") add(item, `speaker=${item}`);
      else if (key === "critter" && typeof item === "string") add(item, `critter=${item}`);
      walk(item);
    }
  };
  walk(cutscene.steps);
  if (isRecord(cutscene.trigger) && typeof cutscene.trigger.critter === "string") {
    add(cutscene.trigger.critter, `trigger.critter=${cutscene.trigger.critter}`);
  }
  return refs;
}

function cutsceneHasActorRef(item) {
  return item.refs.some((label) => !label.startsWith("trigger.critter="));
}

function cutsceneHasCritterRef(item) {
  return item.refs.some((label) => label.startsWith("trigger.critter="));
}

function buildPlacementIndex(world, castIds) {
  const index = new Map();
  const bucket = (id) => {
    let entry = index.get(id);
    if (entry === undefined) {
      entry = { npcs: [], setPieces: [], dens: [], sanctuary: [], cutscenes: [] };
      index.set(id, entry);
    }
    return entry;
  };
  for (const area of Object.values(world.areas ?? {})) {
    if (!isRecord(area)) continue;
    for (const npc of area.npcs ?? []) {
      if (!isRecord(npc)) continue;
      if (typeof npc.id === "string") bucket(npc.id).npcs.push({ area, npc });
      if (typeof npc.visibleWhenCalmed === "string" && castIds.has(npc.visibleWhenCalmed)) {
        bucket(npc.visibleWhenCalmed).sanctuary.push({ area, npc });
      }
    }
    for (const piece of area.critters ?? []) {
      if (!isRecord(piece) || typeof piece.id !== "string") continue;
      bucket(piece.id).setPieces.push({ area, piece });
    }
    const recurring = isRecord(area.recurring) ? area.recurring : null;
    if (recurring !== null && Array.isArray(recurring.dens)) {
      recurring.dens.forEach((den, denIndex) => {
        if (!isRecord(den) || !Array.isArray(den.kinds)) return;
        for (const kind of den.kinds) {
          if (typeof kind === "string") bucket(kind).dens.push({ area, recurring, den, denIndex });
        }
      });
    }
  }
  const cutscenes = Object.values(world.cutscenes ?? {}).filter(isRecord)
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  for (const cutscene of cutscenes) {
    for (const [id, labels] of cutsceneRefsFor(cutscene, castIds)) {
      bucket(id).cutscenes.push({ cutscene, refs: [...labels].sort() });
    }
  }
  return index;
}

function areasForEntity(entity, ctx) {
  if (entity.fae) return [...ctx.allAreaIds].sort();
  const placements = ctx.index.get(entity.id);
  const areas = new Set();
  if (placements !== undefined) {
    if (entity.kind === "character") {
      if (entity.character !== undefined || entity.party !== undefined) {
        for (const item of placements.npcs) if (!NON_SCENE_AREA_IDS.has(item.area.id)) areas.add(item.area.id);
      }
      for (const item of placements.cutscenes) {
        if (!cutsceneHasActorRef(item)) continue;
        if (typeof item.cutscene.area === "string" && !NON_SCENE_AREA_IDS.has(item.cutscene.area)) areas.add(item.cutscene.area);
      }
      if (entity.party !== undefined && typeof entity.party.critter === "string") {
        for (const areaId of wildAreasForCritter(entity.party.critter, ctx)) areas.add(areaId);
      }
    } else {
      for (const item of placements.setPieces) if (!NON_SCENE_AREA_IDS.has(item.area.id)) areas.add(item.area.id);
      for (const item of placements.dens) if (!NON_SCENE_AREA_IDS.has(item.area.id)) areas.add(item.area.id);
      for (const item of placements.sanctuary) if (!NON_SCENE_AREA_IDS.has(item.area.id)) areas.add(item.area.id);
      for (const item of placements.cutscenes) {
        if (!cutsceneHasCritterRef(item)) continue;
        if (typeof item.cutscene.area === "string" && !NON_SCENE_AREA_IDS.has(item.cutscene.area)) areas.add(item.cutscene.area);
      }
    }
  }
  return [...areas].sort();
}

function wildAreasForCritter(critterId, ctx) {
  const placements = ctx.index.get(critterId);
  if (placements === undefined) return [];
  const areas = new Set();
  for (const item of placements.setPieces) areas.add(item.area.id);
  for (const item of placements.dens) areas.add(item.area.id);
  return [...areas].sort();
}

function rolesForEntity(entity, index, ctx) {
  const roles = new Set();
  const placements = index.get(entity.id);
  if (entity.kind === "character") {
    if (entity.fae) {
      roles.add("protagonist");
      roles.add("player");
    }
    if (entity.character !== undefined) {
      roles.add("npc");
      const profile = ctx.profiles[entity.id];
      if (entity.id.startsWith("fairy-") || profile?.personality === "fairy") roles.add("fairy");
      if (entity.id === "bus-stop") roles.add("prop");
    }
    if (entity.party !== undefined) {
      roles.add("party");
      if (entity.party.start === true) roles.add("starter");
      if (entity.party.command !== null && entity.party.command !== undefined) roles.add("battle-command");
      if (entity.party.flute === true) roles.add("flute-friend");
    }
    if ((placements?.cutscenes ?? []).some(cutsceneHasActorRef)) roles.add("cutscene");
  } else if (entity.critter !== undefined) {
    const critter = entity.critter;
    if (critter.windUp !== null) roles.add("boss");
    if (critter.talk !== null) roles.add("talkable");
    if ((placements?.setPieces.length ?? 0) > 0) roles.add("set-piece");
    if ((placements?.dens.length ?? 0) > 0) roles.add("recurring");
    if ((placements?.sanctuary.length ?? 0) > 0) roles.add("sanctuary-pet");
    if ((ctx.partyByCritter.get(entity.id)?.length ?? 0) > 0) roles.add("party-critter");
    if ((ctx.atlasPeers.get(critter.atlas)?.length ?? 0) > 1) roles.add("shared-atlas");
    if ((placements?.cutscenes ?? []).some(cutsceneHasCritterRef)) roles.add("cutscene");
  }
  return [...roles].sort();
}

// ---------------------------------------------------------------------------
// HTML rendering
// ---------------------------------------------------------------------------
function previewCard(info, frameName) {
  const rect = frameRect(info.frames[frameName]);
  if (rect === null || info.imageUrl === null) {
    return `<div class="frame"><span class="frame-name">${esc(frameName)} (no preview)</span></div>`;
  }
  const scale = PREVIEW_MAX / Math.max(rect.w, rect.h, 1);
  const size = atlasSize(info);
  const bgW = num((size?.w ?? rect.x + rect.w) * scale, 3);
  const bgH = num((size?.h ?? rect.y + rect.h) * scale, 3);
  const displayW = num(rect.w * scale, 3);
  const displayH = num(rect.h * scale, 3);
  const posX = num(-rect.x * scale, 3);
  const posY = num(-rect.y * scale, 3);
  const style = `width:${displayW}px;height:${displayH}px;background-image:url('${esc(info.imageUrl)}');background-repeat:no-repeat;background-size:${bgW}px ${bgH}px;background-position:${posX}px ${posY}px`;
  return `<div class="frame"><span class="sprite" role="img" aria-label="${esc(frameName)} from ${esc(info.imageFile ?? info.jsonFile)}" style="${style}"></span><span class="frame-name">${esc(frameName)}</span></div>`;
}

function atlasFigureHtml(info, labels) {
  const { ordered, orphaned } = orderedFrameNames(info);
  const names = [...ordered, ...orphaned];
  const size = atlasSize(info);
  const sizeText = size === null ? "size unknown" : `${size.w}×${size.h} px`;
  const baseline = Number.isFinite(info.meta.baseline) ? `, baseline ${num(info.meta.baseline, 0)}` : "";
  const metaScale = info.meta.scale !== undefined ? `, meta scale ${esc(String(info.meta.scale))}` : "";
  const caption = `<strong>${esc(labels.join(" / "))}</strong> · JSON ${code(info.jsonPath)} · image ${code(info.imagePath ?? "(none declared)")} (${sizeText}${baseline}${metaScale}) · frame preview URL ${code(info.imageUrl ?? "(none)")}`;
  const cards = names.length === 0
    ? `<p>No frames declared in ${code(info.jsonPath)}.</p>`
    : `<div class="frames">${names.map((name) => previewCard(info, name)).join("")}</div>`;
  return `<figure><figcaption>${caption}</figcaption>${cards}</figure>`;
}

function animationInventoryHtml(atlases, ctx) {
  const items = atlases.map(({ ref, labels }) => {
    const info = atlasInfo(ref, ctx.cache);
    const animations = Object.entries(info.animations).map(([name, names]) => {
      const frames = Array.isArray(names) ? names.map((frame) => String(frame)) : [];
      return `<li>${code(name)} (${frames.length} frame${frames.length === 1 ? "" : "s"}): ${frames.length === 0 ? "empty" : frames.map(code).join(", ")}</li>`;
    }).join("");
    const { orphaned } = orderedFrameNames(info);
    const orphans = orphaned.length === 0
      ? ""
      : `<li>Frames not referenced by an animation: ${orphaned.map(code).join(", ")}</li>`;
    const label = labels.join(" / ");
    const inner = animations.length === 0 && orphans === ""
      ? `<p>No animations declared.</p>`
      : `<ul>${animations}${orphans}</ul>`;
    return `<li><strong>${esc(label)}</strong> ${code(info.jsonPath)}${inner}</li>`;
  });
  return `<h2>Animation inventory</h2>\n<ul>${items.join("")}</ul>`;
}

function primaryInfo(ref, ctx) {
  return atlasInfo(ref, ctx.cache);
}

function frameSlotBullet(info, scale, label) {
  return `${label}: ${frameSlotText(info, scale)}.`;
}

function frameSlotText(info, scale) {
  const size = atlasSize(info);
  const sizes = scaledFrameSizeText(info, scale);
  const atlas = size === null ? "" : ` on ${size.w}×${size.h} px atlas`;
  return `${sizes}${atlas}`;
}

function primaryCharacterAtlas(entity) {
  if (entity.party !== undefined && entity.party.atlas !== undefined) return entity.party.atlas;
  if (entity.character !== undefined) return entity.character.atlas;
  return null;
}

function directionBullets(entity, atlases, ctx) {
  const bullets = [];
  const fae = entity.fae === true;
  const profile = ctx.profiles[entity.id];
  const characterInfo = !fae && entity.character !== undefined
    ? primaryInfo(entity.character.atlas, ctx) : null;
  const partyInfo = entity.party !== undefined ? primaryInfo(entity.party.atlas, ctx) : null;
  const critterInfo = entity.critter !== undefined ? primaryInfo(entity.critter.atlas, ctx) : null;

  const poseInfo = atlases.find((item) => posix.basename(item.ref).includes("poses"));
  const poseAnimations = poseInfo === undefined ? []
    : Object.keys(atlasInfo(poseInfo.ref, ctx.cache).animations);

  if (fae) {
    const info = primaryInfo(FAE_ATLAS, ctx);
    const anims = Object.keys(info.animations);
    bullets.push(`Player rig: articulated kid hero with the signed star clip, purple hoodie, rainbow socks and backpack readable from front, side and back (docs/three-roam.md). Keep the root at the feet and face +Z at rest.`);
    bullets.push(`Mobility atlas: ${Object.keys(info.frames).length} frames with ${esc(anims.join(", "))}; right facing mirrors the left frames. Walk timing keys off displacement in world units, not a keyed timeline.`);
    const poseLabels = poseAnimations.length > 0
      ? `Expressive pose atlas supplies ${esc(poseAnimations.join(", "))} for dialogue, cheer, shock, sit and tools (lantern, lasso, flute).`
      : "No expressive pose atlas found in the character folder.";
    bullets.push(poseLabels);
    const faintInfo = atlases.find((item) => posix.basename(item.ref).includes("faint"));
    if (faintInfo !== undefined) {
      const faintAnims = Object.keys(atlasInfo(faintInfo.ref, ctx.cache).animations);
      bullets.push(`Battle defeat atlas supplies ${esc(faintAnims.join(", "))}; keep Fae readable while kneeling and downed, and reuse the same feet anchor.`);
    }
    return bullets;
  }

  if (entity.character !== undefined) {
    if (entity.party !== undefined) {
      const charFrames = Object.keys(characterInfo.frames).length;
      const idleTicks = Array.isArray(entity.character.idleTicks)
        ? entity.character.idleTicks.map((value) => num(value, 0)).join(", ") : "";
      bullets.push(`Merged cast id: the same ${esc(entity.id)} appears in world.characters and world.party. The shared atlas ${code(entity.character.atlas)} has ${charFrames} frames; idleTicks=[${idleTicks}] drive NPC idling, while the party rig below drives following and battles.`);
    } else if (entity.id === "bus-stop") {
      bullets.push("Static town prop entered through world.characters: one 448×448 frame, prompt Look, no rig or walk. Keep the bus-stop sign and bench silhouette readable and anchored to its oversized authored footprint.");
    } else if (entity.id.startsWith("fairy-") || profile?.personality === "fairy") {
      bullets.push("Hover fairy: single 256×256 idle_down frame, no walk cycle. The renderer hovers the sprite with fairyHover and uses a 28×12 px shadow; keep wings, trail glow and a compact 72 px silhouette readable from the camera.");
    } else if (characterInfo !== null) {
      const animNames = Object.keys(characterInfo.animations);
      const hasWalk = animNames.some((name) => name.startsWith("walk_"));
      const idleDown = Array.isArray(characterInfo.animations.idle_down) ? characterInfo.animations.idle_down : [];
      const idleCount = idleDown.length;
      const cue = profile?.personality !== undefined
        ? PERSONALITY_CUES[String(profile.personality)] ?? "follow the stated personality cues"
        : "take cues from the atlas silhouette and id";
      bullets.push(`NPC direction (${profile?.personality !== undefined ? `personality=${esc(profile.personality)}` : "no npcProfiles entry"}): ${esc(cue)}.`);
      if (hasWalk) {
        bullets.push(`Directional walk sheet: ${esc(animNames.join(", "))}; use displacement-driven walk frames for cutscene movement and idle frames between moves.`);
      } else if (idleCount > 1) {
        bullets.push(`Idle-only sheet: ${idleCount} idle_down frames timed by idleTicks, plus any authored side idles; no walk clips in this atlas, so movement is procedural body bob/squash.`);
      } else {
        bullets.push("Single-frame idle_down sheet: no authored walk or blink; animate only with procedural breathing, attention or hover transforms.");
      }
      if (poseAnimations.length > 0) {
        bullets.push(`Expressive pose atlas included: ${esc(poseAnimations.join(", "))}; use when dialogue or cutscene tags request a pose for this id.`);
      }
      if (entity.id === "oliver") {
        bullets.push("Oliver is the rattle-waving toddler: two idle_down frames, 72 px target height, no walk cycle.");
      } else if (entity.id === "hooded-kid") {
        bullets.push(`School hooded kid uses a single 448×448 idle_down frame with a Look prompt while hood_waiting; keep the purple hood mystery silhouette. The same id has a separate foe sheet: ${pageLink("foe", "hooded-kid")} (critter atlas and boss roles stay distinct).`);
      } else if (entity.id === "milo-hoodie") {
        bullets.push("Milo in hoodie at the morning kitchen door: two idle_down frames, kid-scale 114 px target; keep the hoodie colour clearly distinct from regular Milo.");
      } else if (entity.id === "milo" && poseAnimations.length > 0) {
        bullets.push("Milo also has the expressive pose atlas for sit, cheer, shock, sketch, shy wave and hood-down moments.");
      }
    }
  }

  if (entity.party !== undefined) {
    const party = entity.party;
    const info = partyInfo;
    const animNames = Object.keys(info.animations);
    const pose = poseAnimations.length > 0
      ? `Pose atlas covers ${esc(poseAnimations.join(", "))}.`
      : "No pose atlas in the character folder.";
    const sitDelay = ctx.world.tunables?.follow?.sitDelayTicks;
    const sitText = party.sits
      ? `sits after ${num(sitDelay, 0)} still ticks (sit squash)`
      : "stays standing when still (sits=false)";
    if (party.command !== null && party.command !== undefined) {
      const command = party.command;
      const commandCue = command.id === "play"
        ? "Maddie read: tabby stripes, cream tail tip and blue collar; quadruped coil-and-pounce animation with a soft tail follow-through"
        : command.id === "cast"
          ? "Sue read: standing human friend; keep the arm and ribbon-bobber anchor clear for Cast and preserve her silhouette at full height"
          : command.id === "juggle"
            ? "Jordan read: standing human friend; keep both hands and three pinecone arcs readable for Juggle"
            : `${esc(command.label)} command pose anchor`;
      bullets.push(`Party rig (${esc(command.id)}): ${commandCue}. ${pose} Movement: ${esc(animNames.join(", "))}, box ${party.box.width}×${party.box.height} px, walkCycleUnits ${num(party.walkCycleUnits, 0)} ${sitText}.`);
      bullets.push(`Battle command ${esc(command.label)} (${esc(command.id)}) uses ${esc(formatCheck(command.check))}; rest line: "${esc(party.command.resting)}".`);
      if (entity.id === "acorn-squirrel") {
        bullets.push("Side-bounder: overworld-render.ts switches acorn-squirrel left/right movement to the higher isSideBounder hop arc.");
      }
    } else if (party.flute === true) {
      const critterRef = party.critter;
      const critterInfoP = critterRef !== null ? ctx.world.critters?.[critterRef] : undefined;
      bullets.push(`Flute friend (command=null): 21-frame directional walk rig, box ${party.box.width}×${party.box.height} px, walkCycleUnits ${num(party.walkCycleUnits, 0)} ${sitText}; ${pose}`);
      bullets.push(`This party atlas is separate from the foe atlas ${code(critterInfoP?.atlas ?? "unknown")}; preserve the shared species silhouette while adding the flute-friend carried ribbon/pack detail. battleParty filters this member out of battles because command is null.`);
    } else {
      bullets.push(`Party follower: ${esc(animNames.join(", "))}, box ${party.box.width}×${party.box.height} px, walkCycleUnits ${num(party.walkCycleUnits, 0)} ${sitText}; ${pose}`);
    }
  }

  if (entity.critter !== undefined) {
    const critter = entity.critter;
    const info = critterInfo;
    const cue = SPECIES_CUES[String(critter.species)] ?? `creature ${critter.species} read from ${critter.name}`;
    const baseline = Number.isFinite(info.meta.baseline) ? num(info.meta.baseline, 0) : "bottom";
    bullets.push(`Species read (${esc(critter.species)}): ${esc(cue)}.`);
    if (entity.kind === "foe" && ctx.characterIds.has(entity.id)) {
      const characterAtlas = ctx.world.characters?.[entity.id]?.atlas;
      bullets.push(`Same id has a separate character NPC sheet: ${pageLink("character", entity.id)}${characterAtlas ? ` using ${code(characterAtlas)}` : ""}; do not merge the character and critter atlases or roles.`);
    }
    bullets.push(`Rig set: ${Object.keys(info.frames).length} frames across ${esc(Object.keys(info.animations).join(", "))}; use separate body poses for chaos idle, chaos burst, soothed and calm idle plus the separate rotating chaos_aura frame. Pivot at the bottom-center baseline (${baseline}); place the aura from bodyCentre/auraCentre and mirror only frames declared by facesRight (${esc(facesRightText(critter.facesRight))}).`);
    if (critter.windUp !== null) {
      const wind = critter.windUp;
      bullets.push(`Boss staging: wind-up starts on turn ${num(wind.start, 0)}, repeats every ${num(wind.every, 0)} turns for ${num(wind.bubbles, 0)} bubbles; leave room around the silhouette for the puff swell and aura at battleHeight ${num(critter.battleHeight, 0)} px.`);
    } else {
      bullets.push(`Standard foe staging: compact overworld read at ${num(critter.overworldHeight, 0)} px and battle read at ${num(critter.battleHeight, 0)} px; keep the calm_idle_01 pose visibly softer than chaos_idle_01.`);
    }
    if (critter.talk !== null) {
      bullets.push(`Talk-to-calm boss: talk phase starts at ${num(critter.talk.talkAt, 0)} calm with ${critter.talk.knots.length} dialogue knots (${esc(critter.talk.knots.join(", "))}); allow a listening/neutral read outside the attack pose.`);
    }
    const peers = ctx.atlasPeers.get(critter.atlas) ?? [];
    if (peers.length > 1) {
      const peerText = peers.filter((id) => id !== critter.id).map((id) => {
        const peer = ctx.world.critters?.[id];
        if (peer === undefined) return id;
        return `${esc(id)} (${pageLink("foe", id)}, level ${esc(peer.level)}, calmKnot ${esc(peer.calmKnot)}, ${peer.windUp !== null ? "boss" : "standard"})`;
      }).join("; ");
      bullets.push(`Shared atlas ${code(critter.atlas)} with ${peerText}. Art and rig can be shared, but keep separate cast records, areas, battle level, calmKnot, sticker and tuning for each id.`);
    }
    const partyPeers = ctx.partyByCritter.get(critter.id) ?? [];
    if (partyPeers.length > 0) {
      const partyText = partyPeers.map((partyId) => {
        const member = ctx.world.party?.[partyId];
        return `${esc(partyId)} (${pageLink("character", partyId)}${member ? `, ${esc(member.name)}` : ""})`;
      }).join(", ");
      bullets.push(`Party critter kind: ${partyText} uses a separate 21-frame party atlas when summoned with the flute; keep key markings consistent between this foe and the party friend.`);
    }
    if ((ctx.index.get(entity.id)?.sanctuary.length ?? 0) > 0) {
      bullets.push(`Sanctuary pet: calm_idle_01 is reused for the pet NPC placed in sanctuary when ${code("visibleWhenCalmed")} exactly matches ${code(entity.id)}; keep that calm pose readable from the front at ${num(critter.overworldHeight, 0)} px.`);
    }
    if (critter.canRun === false) {
      bullets.push("canRun=false: this encounter does not offer a run escape, so keep the full silhouette and attack telegraph readable without a retreat gap.");
    }
  }

  if (bullets.length === 0) bullets.push("No rig-specific data available.");
  return bullets;
}

function scaleBullets(entity, ctx) {
  const bullets = [];
  const profile = ctx.profiles[entity.id];

  if (entity.fae) {
    const info = primaryInfo(FAE_ATLAS, ctx);
    const walkUnits = Number.isFinite(ctx.world.tunables?.walkCycleUnits) ? ctx.world.tunables.walkCycleUnits : 126;
    bullets.push(`Overworld scale: default ${num(DEFAULT_SCALE)} (src/render/overworld-render.ts baseScale). ${frameSlotBullet(info, DEFAULT_SCALE, "Frame slot")}`);
    bullets.push(`Feet-anchored body box: ${FAE_BOX.width}×${FAE_BOX.height} px (src/core/party-order.ts faeBox).`);
    bullets.push(`Battle scale: ${num(FAE_BATTLE_SCALE)} (src/render/battle-view-helpers.ts FAE_BATTLE_SCALE); ${frameSlotBullet(info, FAE_BATTLE_SCALE, "Battle frame slot")}`);
    bullets.push(`Walk cycle: ${num(walkUnits, 0)} world units (world.tunables.walkCycleUnits); meta baseline ${num(info.meta.baseline, 0)} on ${frameSizeText(info)} frames.`);
    return bullets;
  }

  if (entity.character !== undefined && entity.party === undefined) {
    const character = entity.character;
    const info = primaryInfo(character.atlas, ctx);
    const scale = typeof character.scale === "number" ? character.scale : DEFAULT_SCALE;
    const scaled = typeof character.scale === "number" ? "content scale" : "default (no content scale key)";
    bullets.push(`Overworld scale: ${scaled} ${num(scale)} (baseScale in src/render/overworld-render.ts). ${frameSlotBullet(info, scale, "Frame slot")}`);
    bullets.push(`Nominal NPC overworld height: ${nominalNpcHeight(entity.id)} px (computeNpcOverworldHeight in src/render/overworld-render-npc.ts; ADULT_NPCS set, not npcProfiles.adult${profile ? `, profile.adult=${String(profile.adult)}` : ""}).`);
    const idleTicks = Array.isArray(character.idleTicks) ? character.idleTicks : [];
    const cycle = idleTicks.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0);
    bullets.push(`Idle timing: idleTicks [${idleTicks.map((value) => num(value, 0)).join(", ")}] (${num(cycle, 0)} tick idle_down cycle; resolved by resolveNpcTextureFrame).`);
    const walkUnits = Number.isFinite(ctx.world.tunables?.walkCycleUnits) ? ctx.world.tunables.walkCycleUnits : 126;
    bullets.push(`Cutscene walk cycle reference: ${num(walkUnits, 0)} world units (world.tunables.walkCycleUnits; no party override).`);
  }

  if (entity.party !== undefined) {
    const party = entity.party;
    const info = primaryInfo(party.atlas, ctx);
    const scale = typeof party.scale === "number" ? party.scale : DEFAULT_SCALE;
    const scaled = typeof party.scale === "number" ? "party scale" : "default (no party scale key)";
    const battleScale = (scale / 0.5) * FAE_BATTLE_SCALE;
    bullets.push(`Overworld scale: ${scaled} ${num(scale)}; ${frameSlotBullet(info, scale, "Frame slot")}`);
    bullets.push(`Feet-anchored body box: ${party.box.width}×${party.box.height} px (content/party/${esc(entity.id)}.json box).`);
    bullets.push(`Walk cycle: ${num(party.walkCycleUnits, 0)} world units (party.walkCycleUnits); sits=${String(party.sits)}; follow sit delay ${num(ctx.world.tunables?.follow?.sitDelayTicks, 0)} ticks (world.tunables.follow).`);
    if (party.command !== null && party.command !== undefined) {
      bullets.push(`Battle scale: (${num(scale)} / 0.5) × ${num(FAE_BATTLE_SCALE)} = ${num(battleScale, 4)} (src/render/battle-view-helpers.ts); ${frameSlotBullet(info, battleScale, "Battle frame slot")}`);
    } else {
      bullets.push(`Battle scale formula would be (${num(scale)} / 0.5) × ${num(FAE_BATTLE_SCALE)} = ${num(battleScale, 4)}, but command=null means flute friends sit battles out.`);
    }
    if (entity.character !== undefined) {
      const idleTicks = Array.isArray(entity.character.idleTicks) ? entity.character.idleTicks : [];
      bullets.push(`Character-side idleTicks: [${idleTicks.map((value) => num(value, 0)).join(", ")}] (content/characters.json ${esc(entity.id)}); character.scale=${entity.character.scale === undefined ? "default 0.5" : num(entity.character.scale)}.`);
    }
  }

  if (entity.critter !== undefined) {
    const critter = entity.critter;
    const info = primaryInfo(critter.atlas, ctx);
    const figure = critter.figureHeight;
    const overworldScale = figure > 0 ? critter.overworldHeight / figure : NaN;
    const battleScale = figure > 0 ? critter.battleHeight / figure : NaN;
    bullets.push(`Authored figureHeight: ${num(figure, 0)} px; overworldHeight ${num(critter.overworldHeight, 0)} px; battleHeight ${num(critter.battleHeight, 0)} px.`);
    bullets.push(`Overworld scale: ${num(critter.overworldHeight, 0)} / ${num(figure, 0)} = ${num(overworldScale, 4)} (src/render/entity-critters.ts); ${frameSlotBullet(info, overworldScale, "Frame slot")}`);
    bullets.push(`Battle scale: ${num(critter.battleHeight, 0)} / ${num(figure, 0)} = ${num(battleScale, 4)} (src/render/battle-view-helpers.ts); ${frameSlotBullet(info, battleScale, "Frame slot")}`);
    bullets.push(`Touch radius: ${num(critter.touchRadius, 0)} px; toyScale ${num(critter.toyScale)}; auraCentre ${pointText(critter.auraCentre)}; bodyCentre ${pointText(critter.bodyCentre)}.`);
    const anchor = Number.isFinite(info.meta.baseline) && uniqueFrameSizes(info).some(({ h }) => h > 0)
      ? `; meta baseline ${num(info.meta.baseline, 0)} (render anchor y ${num(info.meta.baseline / 512, 6)} on 512 px frames)`
      : "";
    bullets.push(`Atlas meta: ${frameSizeText(info)} frames on ${atlasSize(info)?.w ?? "?"}×${atlasSize(info)?.h ?? "?"} px image${anchor}.`);
    return bullets;
  }

  return bullets;
}

function nominalNpcHeight(id) {
  if (id === "oliver" || id.startsWith("fairy-")) return 72;
  if (ADULT_NPC_IDS.has(id)) return 132;
  return 114;
}

function battleProfileItems(entity, ctx) {
  const critter = entity.critter;
  if (critter === undefined) return [];
  const items = [];
  const feelingLabels = ctx.world.battle?.feelings ?? {};
  const feelings = critter.feelings.map((feeling) => {
    const label = isRecord(feelingLabels[feeling]) ? feelingLabels[feeling].label : undefined;
    return label !== undefined ? `${esc(feeling)} (${esc(label)})` : esc(feeling);
  }).join(", ");
  items.push(`Level ${num(critter.level, 0)} · calmMax ${num(critter.calmMax, 0)} · energyMax ${num(critter.energyMax, 0)} · coins ${num(critter.coins, 0)} · canRun=${String(critter.canRun)} · toyScale ${num(critter.toyScale)}.`);
  items.push(`Feelings: ${feelings || "none"}.`);
  items.push(`Sticker ${code(critter.sticker.id)} ("${esc(critter.sticker.name)}", frame ${code(critter.sticker.frame)}) · calmKnot ${code(critter.calmKnot)} · calmPrompt ${code(critter.calmPrompt)}.`);
  const commands = isRecord(critter.commands) ? critter.commands : {};
  const soothe = isRecord(commands.soothe) ? commands.soothe : null;
  const snack = isRecord(commands.snack) ? commands.snack : null;
  const friends = isRecord(commands.friends) ? commands.friends : {};
  const friendText = Object.entries(friends).map(([name, reward]) => {
    if (!isRecord(reward)) return `${esc(name)} {}`;
    return `${esc(name)} {calm ${num(reward.calm, 0)}, great ${num(reward.great, 0)}, good ${num(reward.good, 0)}, rest ${num(reward.rest, 0)}}`;
  }).join("; ");
  items.push(`Commands: soothe {${soothe ? `calm ${num(soothe.calm, 0)}, great ${num(soothe.great, 0)}, good ${num(soothe.good, 0)}` : ""}}; snack {${snack ? `calm ${num(snack.calm, 0)}, energy ${num(snack.energy, 0)}` : ""}}; friends ${friendText || "none"}.`);
  if (isRecord(critter.burst)) {
    const checkKind = isRecord(critter.burst.check) ? String(critter.burst.check.kind) : "none";
    const bigKind = isRecord(critter.burst.big) ? String(critter.burst.big.kind) : "none";
    items.push(`Burst: bigChance ${num(critter.burst.bigChance, 2)} · check ${code(checkKind)} · big ${code(bigKind)}.`);
  }
  if (critter.windUp !== null) {
    items.push(`Wind-up: start turn ${num(critter.windUp.start, 0)}, every ${num(critter.windUp.every, 0)} turns, ${num(critter.windUp.bubbles, 0)} bubbles; lines start "${esc(critter.windUp.lines.start)}", puffing "${esc(critter.windUp.lines.puffing)}", fizzle "${esc(critter.windUp.lines.fizzle)}".`);
  } else {
    items.push("Wind-up: none.");
  }
  if (critter.talk !== null) {
    const calm = critter.talk.calm;
    items.push(`Talk: label ${code(critter.talk.label)}, prompt "${esc(critter.talk.prompt)}", talkAt ${num(critter.talk.talkAt, 0)}, knots [${critter.talk.knots.map(code).join(", ")}], calm {great ${num(calm.great, 0)}, good ${num(calm.good, 0)}, miss ${num(calm.miss, 0)}}.`);
  } else {
    items.push("Talk: none.");
  }
  items.push(`Facing: facesRight=${esc(facesRightText(critter.facesRight))}.`);
  return items;
}

function locationItems(entity, ctx) {
  const items = [];
  const placements = ctx.index.get(entity.id);

  if (entity.fae) {
    items.push(`<strong>Player presence</strong>: controlled as state.player in every world area; no authored NPC placement row. Areas and scene links are listed above for all ${ctx.allAreaIds.length} areas.`);
  }

  if (entity.kind === "character") {
    if (entity.character !== undefined || entity.party !== undefined) {
      const npcs = [...(placements?.npcs ?? [])].sort((a, b) => a.area.id.localeCompare(b.area.id));
      for (const { area, npc } of npcs) {
        items.push(`<strong>NPC placement</strong> · ${code(area.id)} (${sceneLink(area.id)}) · point ${pointText(npc.point)} · facing ${esc(npc.facing)} · prompt ${esc(npc.prompt)} · knot ${code(npc.knot)} · footprint ${code(footprintText(npc.footprint))}${strollText(npc)} · ${esc(conditionText(npc))}`);
      }
    }

    const cutscenes = [...(placements?.cutscenes ?? [])]
      .filter(cutsceneHasActorRef)
      .sort((a, b) => String(a.cutscene.id).localeCompare(String(b.cutscene.id)));
    for (const { cutscene, refs } of cutscenes) {
      const areaId = typeof cutscene.area === "string" ? cutscene.area : null;
      const where = areaId === null ? "no area" : `${code(areaId)} (${sceneLink(areaId)})`;
      const actorRefs = refs.filter((label) => !label.startsWith("trigger.critter="));
      items.push(`<strong>Cutscene cast</strong> · ${code(cutscene.id)} · area ${where} · refs ${esc(actorRefs.join(", "))} · trigger ${esc(triggerText(cutscene.trigger))}`);
    }

    if (entity.party !== undefined) {
      const party = entity.party;
      const parts = [];
      if (party.start === true) parts.push("starter (start=true, joins=null)");
      else parts.push(`joins when Ink flag ${code(party.joins ?? "null")} is true`);
      if (party.befriended !== undefined) parts.push(`befriended fact ${code(party.befriended)}`);
      parts.push(`flute=${String(party.flute)}`);
      if (party.critter !== null && party.critter !== undefined) {
        parts.push(`critter kind ${pageLink("foe", party.critter)}`);
      }
      parts.push(party.command === null || party.command === undefined
        ? "command=null"
        : `command ${esc(party.command.label)} (${esc(party.command.id)})`);
      parts.push(`box ${party.box.width}×${party.box.height} px`);
      parts.push(`walkCycleUnits ${num(party.walkCycleUnits, 0)}`);
      parts.push(`sits=${String(party.sits)}`);
      items.push(`<strong>Party roster condition</strong>: ${parts.join(" · ")}.`);
      if (entity.character !== undefined) {
        items.push(`${code("npcVisible")} hides an area NPC with the same id while that id is in state.party; after joining, the party follower rig takes over.`);
      }
      if (typeof party.critter === "string" && party.critter.length > 0) {
        const linkedAreas = wildAreasForCritter(party.critter, ctx);
        const linkedLinks = linkedAreas.length > 0 ? linkedAreas.map((areaId) => sceneLink(areaId)).join(" · ") : "none";
        items.push(`<strong>Summon condition</strong>: syncParty adds this friend while ${code(party.joins ?? "null")} is true and a calm ${code(party.critter)} wild critter is in the current area (see ${pageLink("foe", party.critter)}). Authored wild areas for that critter kind: ${linkedLinks}.`);
      }
    }

    if (entity.character !== undefined) {
      const profile = ctx.profiles[entity.id];
      if (profile !== undefined) {
        const favorite = Array.isArray(profile.favoriteParty) ? profile.favoriteParty.map(String).join(", ") : "";
        const rules = Array.isArray(profile.rules) ? profile.rules.map((rule) => String(rule.id)).join(", ") : "";
        items.push(`<strong>NPC profile</strong>: name ${esc(profile.name)} · personality ${esc(profile.personality)} · adult=${String(profile.adult)} · greetRange ${num(profile.greetRange, 0)} · lookAroundTicks ${num(profile.lookAroundTicks, 0)} · favoriteParty [${esc(favorite)}] · ambient rules [${esc(rules)}] (content/npc-profiles.json).`);
      }
    }

    if (entity.fae) {
      const spawnCount = Object.values(ctx.world.areas ?? {})
        .filter((area) => isRecord(area) && isRecord(area.spawns) && Object.keys(area.spawns).length > 0).length;
      items.push(`<strong>Player data</strong>: no content/characters.json entry; ${spawnCount} areas define spawn points in area.spawns. Cutscene actor "fae" resolves to this id; numeric party:0 refs are dynamic party slots and are not attributed here.`);
    }
  } else {
    const setPieces = [...(placements?.setPieces ?? [])].sort((a, b) => a.area.id.localeCompare(b.area.id));
    for (const { area, piece } of setPieces) {
      const condition = piece.visibleWhile !== undefined
        ? `visibleWhile=${esc(String(piece.visibleWhile))}`
        : "unconditional (no visibleWhile)";
      items.push(`<strong>Critter set piece</strong> · ${code(area.id)} (${sceneLink(area.id)}) · point ${pointText(piece.point)} · ${condition}`);
    }

    const dens = [...(placements?.dens ?? [])].sort((a, b) =>
      a.area.id.localeCompare(b.area.id) || a.denIndex - b.denIndex);
    for (const { area, recurring, den, denIndex } of dens) {
      const kinds = Array.isArray(den.kinds) ? den.kinds.map(String).join(", ") : "";
      const denAfter = den.after !== undefined ? `, after=${esc(String(den.after))}` : "";
      const areaAfter = recurring.after !== undefined ? `, area.recurring.after=${esc(String(recurring.after))}` : "";
      const areaUntil = recurring.until !== undefined
        ? `, area.recurring.until=${esc(String(recurring.until))} (area draws nothing once calmed fact ${esc(String(recurring.until))} is true)`
        : "";
      items.push(`<strong>Recurring den #${denIndex + 1}</strong> · ${code(area.id)} (${sceneLink(area.id)}) · point ${pointText(den.point)} · radius ${num(den.radius, 0)} · chance ${num(den.chance, 2)} · kinds [${esc(kinds)}]${denAfter}${areaAfter}${areaUntil}`);
    }

    const sanctuary = [...(placements?.sanctuary ?? [])].sort((a, b) => a.area.id.localeCompare(b.area.id));
    for (const { area, npc } of sanctuary) {
      items.push(`<strong>Sanctuary pet NPC</strong> · ${code(area.id)} (${sceneLink(area.id)}) · NPC ${code(npc.id)} · point ${pointText(npc.point)} · facing ${esc(npc.facing)} · prompt ${esc(npc.prompt)} · knot ${code(npc.knot)} · footprint ${code(footprintText(npc.footprint))} · ${esc(conditionText(npc))} (renderCalmedCritterNpc looks up world.critters[visibleWhenCalmed] by exact id)`);
    }

    const cutscenes = [...(placements?.cutscenes ?? [])]
      .filter(cutsceneHasCritterRef)
      .sort((a, b) => String(a.cutscene.id).localeCompare(String(b.cutscene.id)));
    for (const { cutscene, refs } of cutscenes) {
      const areaId = typeof cutscene.area === "string" ? cutscene.area : null;
      const where = areaId === null ? "no area" : `${code(areaId)} (${sceneLink(areaId)})`;
      const critterRefs = refs.filter((label) => label.startsWith("trigger.critter="));
      items.push(`<strong>Cutscene trigger</strong> · ${code(cutscene.id)} · area ${where} · refs ${esc(critterRefs.join(", "))} · trigger ${esc(triggerText(cutscene.trigger))}`);
    }
  }

  if (items.length === 0) items.push("No authored locations or conditional roles in world data.");
  return items;
}

function dataSourceItems(entity, atlases, ctx) {
  const sources = [];
  const placements = ctx.index.get(entity.id);
  if (entity.fae) {
    sources.push("all world.areas (player presence)", "src/shell/asset-touch.ts (FAE_ATLAS)",
      "src/render/animation-poses.ts (CHARACTER_POSE_ATLASES.npc)",
      "src/render/view-loader.ts (fae-sheet, fae-faint-sheet)", "src/core/party-order.ts (faeBox)",
      "src/render/battle-view-helpers.ts (FAE_BATTLE_SCALE)", "src/render/overworld-render-npc.ts (NPC heights)");
  }
  if (entity.character !== undefined) sources.push(`content/characters.json (${entity.id})`);
  if (entity.party !== undefined) {
    sources.push(`content/party/${entity.id}.json`);
    if (typeof entity.party.critter === "string") sources.push(`content/critters/${entity.party.critter}.json (linked kind)`);
  }
  if (entity.critter !== undefined) sources.push(`content/critters/${entity.id}.json`);
  if (ctx.profiles[entity.id] !== undefined && entity.kind === "character") sources.push(`content/npc-profiles.json (${entity.id})`);
  for (const { ref } of atlases) {
    sources.push(`public/${ref}${ref === entity.character?.atlas || ref === entity.party?.atlas || ref === entity.critter?.atlas ? " (primary atlas)" : " (sibling atlas)"}`);
  }
  const relevantCutscenes = (placements?.cutscenes ?? [])
    .filter((item) => entity.kind === "character" ? cutsceneHasActorRef(item) : cutsceneHasCritterRef(item));
  for (const { cutscene } of relevantCutscenes) {
    sources.push(`content/cutscenes/${cutscene.id}.json`);
  }
  if (entity.kind === "character") {
    if ((placements?.npcs.length ?? 0) > 0) sources.push("content/areas/*.json via world.areas[].npcs");
    if (typeof entity.party?.critter === "string") sources.push("content/areas/*.json via world.areas[].critters and .recurring.dens (linked kind)");
  } else {
    if ((placements?.setPieces.length ?? 0) > 0) sources.push("content/areas/*.json via world.areas[].critters");
    if ((placements?.dens.length ?? 0) > 0) sources.push("content/areas/*.json via world.areas[].recurring.dens");
    if ((placements?.sanctuary.length ?? 0) > 0) sources.push("content/areas/sanctuary.json via world.areas[].npcs[].visibleWhenCalmed");
  }
  return sources;
}

function identityHtml(entity, record, ctx) {
  const summary = [];
  if (entity.fae) {
    summary.push("Fae has no world.characters entry; this sheet uses her documented asset paths and source rig constants.");
  }
  const inCharacters = entity.character !== undefined;
  const inParty = entity.party !== undefined;
  if (inCharacters && inParty) summary.push("The same id appears in world.characters and world.party, so those character roles are merged on this sheet.");
  if (record.kind === "foe") summary.push("Foe record assembled from world.critters.");
  if (inParty && !inCharacters) summary.push("Party record assembled from world.party.");
  if (inCharacters && !inParty) summary.push("Character record assembled from world.characters.");
  const rolesHtml = record.roles.length === 0
    ? "none" : record.roles.map((role) => code(role)).join(", ");
  const areasHtml = record.areas.length === 0
    ? "none authored" : record.areas.map((areaId) => sceneLink(areaId)).join(" · ");
  const otherKind = record.kind === "character" && ctx.critterIds.has(entity.id) ? "foe"
    : record.kind === "foe" && ctx.characterIds.has(entity.id) ? "character" : null;
  const cross = otherKind === null
    ? "" : `<p><strong>Same-id ${otherKind} sheet:</strong> ${pageLink(otherKind, entity.id)} (separate atlas and roles).</p>`;
  return `<h2>Cast sheet: ${esc(record.name)}</h2>
<p class="cast-meta"><strong>Kind:</strong> ${code(record.kind)} · <strong>ID:</strong> ${code(record.id)} · <strong>Roles:</strong> ${rolesHtml}</p>
<p><strong>Page:</strong> ${code(`art/scratch/workshop/${record.kind}-${record.id}.html`)} · <strong>Areas:</strong> ${areasHtml}</p>
${summary.length > 0 ? `<p>${esc(summary.join(" "))}</p>` : ""}${cross}`;
}

function renderSheet(entity, record, atlases, ctx) {
  const figures = atlases.map(({ ref, labels }) => atlasFigureHtml(primaryInfo(ref, ctx), labels));
  const direction = directionBullets(entity, atlases, ctx);
  const scales = scaleBullets(entity, ctx);
  const battle = battleProfileItems(entity, ctx);
  const locations = locationItems(entity, ctx);
  const sources = dataSourceItems(entity, atlases, ctx);
  const parts = [
    STYLE,
    identityHtml(entity, record, ctx),
    `<h2>Sprite atlases and frame previews</h2>`,
    figures.length > 0 ? figures.join("\n") : "<p>No atlas declared for this cast id.</p>",
    animationInventoryHtml(atlases, ctx),
    `<h2>Model and rig direction</h2>\n<ul>${direction.map((line) => `<li>${line}</li>`).join("")}</ul>`,
    `<h2>Scale references</h2>\n<ul>${scales.map((line) => `<li>${line}</li>`).join("")}</ul>`,
  ];
  if (battle.length > 0) {
    parts.push(`<h2>Battle profile</h2>\n<ul>${battle.map((line) => `<li>${line}</li>`).join("")}</ul>`);
  }
  parts.push(`<h2>Live-data locations and conditional roles</h2>
<p class="cast-meta">Fields are quoted from world data loaded from content/: area.npcs (visibleWhile, hiddenWhile, visibleWhenCalmed, visibleAfterCalm, hiddenAfterCalm), area.critters (visibleWhile), area.recurring (until/after and den kinds/chance/radius), party joins/befriended/flute, and cutscene triggers. Scene links point at scene-&lt;area&gt;.html in this workshop folder.</p>
<ul>${locations.map((item) => `<li>${item}</li>`).join("")}</ul>`);
  parts.push(`<h2>Data sources</h2>\n<ul>${sources.map((source) => `<li>${code(source)}</li>`).join("")}</ul>`);
  return parts.join("\n");
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export function castSheets(world) {
  if (!isRecord(world)) throw new TypeError("castSheets(world) expects a world object from loadContent()");
  const cache = { atlases: new Map(), directories: new Map() };
  const entities = new Map();
  const ensure = (kind, id) => {
    const key = `${kind}:${id}`;
    let entity = entities.get(key);
    if (entity === undefined) {
      entity = { kind, id, fae: false };
      entities.set(key, entity);
    }
    return entity;
  };
  ensure("character", FAE_ID).fae = true;
  for (const [id, character] of Object.entries(world.characters ?? {})) {
    ensure("character", id).character = character;
  }
  for (const [id, party] of Object.entries(world.party ?? {})) {
    ensure("character", id).party = party;
  }
  for (const [id, critter] of Object.entries(world.critters ?? {})) {
    ensure("foe", id).critter = critter;
  }
  const castIds = new Set([...entities.values()].map((entity) => entity.id));
  const characterIds = new Set([...entities.values()]
    .filter((entity) => entity.kind === "character").map((entity) => entity.id));
  const critterIds = new Set([...entities.values()]
    .filter((entity) => entity.kind === "foe").map((entity) => entity.id));
  const partyByCritter = new Map();
  for (const [id, party] of Object.entries(world.party ?? {})) {
    if (typeof party?.critter !== "string") continue;
    const members = partyByCritter.get(party.critter) ?? [];
    members.push(id);
    partyByCritter.set(party.critter, members);
  }
  const atlasPeers = new Map();
  for (const [id, critter] of Object.entries(world.critters ?? {})) {
    if (typeof critter?.atlas !== "string") continue;
    const peers = atlasPeers.get(critter.atlas) ?? [];
    peers.push(id);
    atlasPeers.set(critter.atlas, peers);
  }
  const index = buildPlacementIndex(world, castIds);
  const allAreaIds = Object.values(world.areas ?? {}).filter(isRecord)
    .map((area) => area.id)
    .filter((id) => typeof id === "string" && !NON_SCENE_AREA_IDS.has(id)).sort();
  const ctx = {
    world,
    cache,
    profiles: world.npcProfiles ?? {},
    index,
    allAreaIds,
    partyByCritter,
    atlasPeers,
    characterIds,
    critterIds,
  };

  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const characterEntities = [...entities.values()].filter((entity) => entity.kind === "character");
  const foeEntities = [...entities.values()].filter((entity) => entity.kind === "foe");
  const orderedEntities = [
    entities.get(`character:${FAE_ID}`),
    ...characterEntities.filter((entity) => entity.id !== FAE_ID).sort(byId),
    ...foeEntities.sort(byId),
  ];

  return orderedEntities.map((entity) => {
    const kind = entity.kind;
    const name = kind === "foe" ? entity.critter.name
      : entity.fae ? "Fae"
        : entity.party?.name ?? ctx.profiles[entity.id]?.name ?? humanizeId(entity.id);
    const roles = rolesForEntity(entity, index, ctx);
    const areas = areasForEntity(entity, ctx);
    const atlases = collectAtlases(entity, ctx);
    const record = { kind, id: entity.id, name, roles, areas, html: "" };
    record.html = renderSheet(entity, record, atlases, ctx);
    return record;
  });
}

export default castSheets;
