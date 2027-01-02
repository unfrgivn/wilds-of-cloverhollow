// Plays the real campaign on the game's own page with real key presses.
//   node tools/play-check.mjs [base] [route|chapter|lose|mash|feel|areas ...]
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {chromium} from '@playwright/test';

const args = process.argv.slice(2);
const base = args[0]?.startsWith('http') ? args.shift() : 'http://127.0.0.1:5198';
const wanted = new Set(args.length ? args : ['route', 'chapter', 'lose', 'mash', 'feel', 'areas']);
const browser = await chromium.launch({channel: 'chromium',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']});
const context = await browser.newContext({viewport: {width: 1280, height: 720}});
// Art files change while this runs. Without Vite's socket, a save cannot reload the page mid-check.
await context.routeWebSocket(/.*/, () => {});
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(`page: ${error.stack ?? error.message}`));
page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });

const read = () => page.evaluate(() => {
  const hook = window.__cloverhollow, s = hook.getState();
  return {
    title: hook.boot.title(), area: s.area, x: s.player.x, y: s.player.y, tick: s.tick, facing: s.facing,
    dialogue: s.dialogue && {knot: s.dialogue.knot, text: s.dialogue.text, choices: s.dialogue.choices, revealed: s.dialogue.revealed},
    transition: s.transition !== null, battle: s.battle && {id: s.battle.critterId, phase: s.battle.phase},
    arcade: s.arcade?.game ?? null, cutscene: s.cutscene?.id ?? null, journal: s.journalOpen,
    critters: s.critters, stickers: s.stickers, party: s.party.map(m => m.id), finale: s.finale,
    life: s.life ?? null, puzzles: s.puzzles ?? {}, puzzleArea: s.puzzleArea ?? null, lantern: s.lantern, xp: s.xp, coins: s.coins,
    card: document.documentElement.dataset.discovery === 'open', drawn: window.__play3d.area(), camera: window.__play3d.camera(),
  };
});
const until = (check, arg, timeout = 15000) => page.waitForFunction(check, arg, {polling: 30, timeout});
const say = (name, detail) => console.log(`  ok ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);

async function open(query = '') {
  await page.goto(`${base}/?${query}`, {waitUntil: 'commit'});
  await until(() => window.__cloverhollow !== undefined && window.__play3d !== undefined &&
    (window.__play3d.title() !== null || // no room is built behind the title
      window.__play3d.area() === window.__cloverhollow.getState().area), null, 90000);
}
async function settle() {
  await until(() => { const s = window.__cloverhollow.getState(); return s.transition === null && window.__play3d.area() === s.area; });
}
async function press(code, ms = 60) {
  await page.keyboard.down(code); await page.waitForTimeout(ms); await page.keyboard.up(code); await page.waitForTimeout(60);
}
// A fresh choice list ignores confirm until the presses that sped the text along stop.
async function confirmLine(s) { if (s.dialogue?.choices.length && s.dialogue.revealed >= s.dialogue.text.length) await page.waitForTimeout(400); await press('Space'); }
async function hold(want, held) {
  for (const code of want) if (!held.has(code)) { await page.keyboard.down(code); held.add(code); }
  for (const code of [...held]) if (!want.has(code)) { await page.keyboard.up(code); held.delete(code); }
}
// Screen directions follow the camera, so undo the orbit before choosing keys.
async function walkTo(tx, ty, {tolerance = 18, timeout = 30000} = {}) {
  const started = Date.now(), held = new Set(), first = (await read()).area;
  try {
    for (;;) {
      const s = await read();
      if (s.area !== first || s.dialogue || s.transition || s.battle || s.cutscene) return s;
      const wx = tx - s.x, wy = ty - s.y;
      if (Math.hypot(wx, wy) <= tolerance) return s;
      if (Date.now() - started > timeout) throw new Error(`walk timeout toward ${tx},${ty} in ${s.area} at ${Math.round(s.x)},${Math.round(s.y)}`);
      const c = Math.cos(s.camera.yaw), n = Math.sin(s.camera.yaw), dx = wx * c - wy * n, dy = wx * n + wy * c;
      const want = new Set(), dead = Math.max(6, .3 * Math.max(Math.abs(dx), Math.abs(dy)));
      if (dx > dead) want.add('KeyD'); else if (dx < -dead) want.add('KeyA');
      if (dy > dead) want.add('KeyS'); else if (dy < -dead) want.add('KeyW');
      if (want.size === 0) want.add(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'KeyD' : 'KeyA' : dy > 0 ? 'KeyS' : 'KeyW');
      await hold(want, held); await page.waitForTimeout(25);
    }
  } finally { for (const code of held) await page.keyboard.up(code); }
}
async function route(points, options) {
  for (const [x, y] of points) { const s = await walkTo(x, y, options); if (s.battle || s.transition || s.dialogue) return s; }
  return read();
}
async function talk(max = 40) {
  for (let i = 0; i < max; i++) { const s = await read(); if (!s.dialogue) break; await confirmLine(s); await page.waitForTimeout(60); }
  assert.equal((await read()).dialogue, null, 'the conversation ends');
}
// Sing on every turn, or Star Chorus with a star to spare, and hop each ring about to land.
async function winBattle(timeout = 150000) {
  const started = Date.now(), id = (await read()).battle?.id; let last = null, jumps = 0;
  for (;;) {
    const s = await read();
    if (!s.battle || ['reward', 'rest'].includes(s.battle.phase)) break;
    if (Date.now() - started > timeout) throw new Error(`battle with ${id} did not end: ${JSON.stringify(s.battle)}`);
    const f = await page.evaluate(() => window.__play3d.fight()); last = f ?? last;
    // Jump just before a ring under Fae pops.
    const due = f?.pulses.some(p => p.phase === 'telegraph' && Math.hypot(p.x - f.x, p.z - f.z) < p.radius && p.telegraph - p.age < .24);
    if (due) { await press('Space', 40); jumps += 1; }
    const turn = await page.evaluate(() => window.__play3d.turn());
    if (turn?.turns.phase === 'choose' && turn.turns.clock > .4) {
      // A lone song sits in the first list; more of them open a second.
      const at = turn.choices.findIndex(c => (c.kind === 'song' || c.id === 'songs') && c.ready);
      for (let i = 0; i < at; i++) await press('ArrowDown', 40);
      await press('Space', 40);
      if (turn.choices[at]?.id === 'songs') await press('Space', 40);
    }
    await page.waitForTimeout(16);
  }
  if ((await read()).battle?.phase === 'rest') throw new Error(`lost to ${id}: ${JSON.stringify({hits: last.hitsTaken, dodges: last.dodges, jumps, calm: last.calm})}`);
  const cues = await page.evaluate(() => { const n = {}; for (const e of window.__cloverhollow.sound.log()) if (e.played && /^(battle|chime|comet|mole)/.test(e.cue)) n[e.cue] = (n[e.cue] ?? 0) + 1; return n; });
  const reward = (await read()).battle?.phase === 'reward';
  if (reward) await page.waitForTimeout(300);
  for (let i = 0; i < 30 && (await read()).battle; i++) { await press('Space'); await page.waitForTimeout(80); }
  assert.equal((await read()).battle, null, 'the battle hands back to the overworld');
  return {id, reward, seconds: (Date.now() - started) / 1000, hits: last?.hitsTaken, cues, dodges: last?.dodges, hearts: `${last?.hearts}/${last?.heartsMax}`};
}
// Brightness statistics of the real canvas: proves something was drawn, not that it looks right.
async function pixels() {
  const image = (await page.locator('#app canvas').screenshot({type: 'png'})).toString('base64');
  return page.evaluate(async data => {
    const picture = new Image(); picture.src = `data:image/png;base64,${data}`; await picture.decode();
    const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
    const brush = canvas.getContext('2d'); brush.drawImage(picture, 0, 0, 160, 90);
    const d = brush.getImageData(0, 0, 160, 90).data, tones = new Set(); let sum = 0, square = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; sum += l; square += l * l;
      tones.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4);
    }
    const n = d.length / 4, mean = sum / n;
    return {mean: Math.round(mean), spread: Math.round(Math.sqrt(square / n - mean * mean)), tones: tones.size};
  }, image);
}
async function drawn(name) {
  const p = await pixels();
  assert.ok(p.tones > 24 && p.spread > 8, `${name} looks blank: ${JSON.stringify(p)}`);
  return p;
}

const authored = id => JSON.parse(readFileSync(new URL(`../content/areas/${id}.json`, import.meta.url), 'utf8'));
const AREA_IDS = readdirSync(new URL('../content/areas/', import.meta.url)).map(name => name.replace('.json', ''))
  .filter(id => id !== 'harness').sort();
const savedGame = name => JSON.parse(readFileSync(new URL(`../content/qa/saves/${name}.json`, import.meta.url), 'utf8'));
// A validated late save moved to any spot, brought in through the shell's own backup import.
async function visit(id, spot, {save = 'mist', edit} = {}) {
  const spawn = spot ?? Object.values(authored(id).spawns)[0], game = savedGame(save), {state} = game;
  Object.assign(state, {area: id, facing: spawn.facing ?? 'down', player: {x: spawn.x, y: spawn.y}, transition: null, dialogue: null, battle: null});
  for (const member of state.party) Object.assign(member, {x: spawn.x, y: spawn.y, trail: [{x: spawn.x, y: spawn.y}]});
  edit?.(state);
  const ok = await page.evaluate(async raw => {
    const hook = window.__cloverhollow, done = await hook.save.importBackup(raw); hook.resume(); return done;
  }, JSON.stringify(game));
  assert.ok(ok, `${id}: the backup imports`);
  await until(id => window.__play3d.area() === id && window.__cloverhollow.getState().area === id, id, 30000);
  for (let i = 0; i < 40; i++) {
    const s = await read(); if (!s.dialogue && !s.cutscene) break;
    await press('Space'); await page.waitForTimeout(40);
  }
}
// The chapter bot finds its way with the game's own navigation rules, then walks with real keys.
async function probe() {
  await page.evaluate(async () => {
    const [core, {loadBrowserContent}] = await Promise.all([import('/src/core/index.ts'), import('/src/content/load.ts')]);
    const wayfinder = await import('/src/core/wayfinder.ts'), {world} = await loadBrowserContent();
    const live = () => window.__cloverhollow.getState(), prompts = window.__prompts = new Set();
    setInterval(() => {
      for (const el of document.querySelectorAll('.sticker-prompt, .arena-name')) if (el.checkVisibility()) prompts.add(el.textContent.trim());
    }, 100);
    const inside = ([...poly], x, y) => poly.reduce((hit, [ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !hit : hit; }, false);
    // Doors she is not heading for count as walls, or the shortest path cuts back through them.
    const doors = (s, x, y) => world.areas[s.area].triggers.map(t => t.polygon).filter(poly => !inside(poly, x, y) && !inside(poly, s.player.x, s.player.y));
    const solid = s => {
      const area = core.sceneryArea(world, s.ink, world.areas[s.area]);
      return {...area, blockers: [...area.blockers, ...core.puzzleSolidPolygons(world, s, world.areas[s.area])]};
    };
    window.__probe = {
      path(x, y) {
        const s = live(), area = solid(s), find = a => core.findPath(core.buildNavField(a, world.tunables.playerRadius + 2), s.player, {x, y}, 40000);
        const round = find({...area, blockers: [...area.blockers, ...doors(s, x, y)]}); return round.length ? round : find(area);
      },
      free(x, y) { const s = live(); return core.findPath(core.buildNavField(solid(s), world.tunables.playerRadius + 2), s.player, {x, y}, 40000).length > 0; },
      target: () => core.targetInteractable(world, live())?.id ?? null,
      flag: name => world.storyVariable(live().ink, name),
      goal() { const o = wayfinder.resolveWayfinder(world, live()).objective; return {area: o.area, label: o.label}; },
      door(to) {
        const s = live(), edge = wayfinder.findAreaRoute(world, s, s.area, to)?.firstEdge; if (!edge) return null;
        const t = world.areas[s.area].triggers.find(t => t.target?.area === edge.to), n = t.polygon.length;
        return {to: edge.to, x: t.polygon.reduce((v, p) => v + p[0], 0) / n, y: t.polygon.reduce((v, p) => v + p[1], 0) / n};
      },
      spot(id) {
        const s = live(), area = world.areas[s.area];
        const npc = core.effectiveAreaNpcs(world, s, area).find(n => n.id === id);
        if (npc) { const p = core.npcLivePoint(s, npc); return {x: p.x, y: p.y, key: `npc:${id}`}; }
        const thing = area.interactables.find(i => i.id === id); if (thing) return {...thing.point, key: id};
        const critter = core.presentCritters(world, s).find(c => c.key === id);
        return critter ? {...critter.point, key: `critter:${id}`} : null;
      },
    };
  });
}
const ask = (name, ...args) => page.evaluate(({name, args}) => window.__probe[name](...args), {name, args});
const fights = [], sight = new Map(); let cards = 0, looked = 0;
// How often scenery stands between the camera and Fae while she walks.
async function look(area) {
  if (Date.now() - looked < 350) return; looked = Date.now();
  const seen = await page.evaluate(() => window.__play3d.sight()); if (!seen) return;
  const tally = sight.get(area) ?? {samples: 0, partly: 0, mostly: 0}; sight.set(area, tally);
  tally.samples += 1; if (seen.hidden > .2) tally.partly += 1; if (seen.hidden > .6) tally.mostly += 1;
}
// Finishes anything that takes the controls away: a chat, a scene or a wild critter.
async function clear(picks = []) {
  for (let i = 0; i < 160; i++) {
    const s = await read();
    if (s.battle) { fights.push(await winBattle()); continue; }
    if (s.dialogue?.choices?.length && s.dialogue.revealed >= s.dialogue.text.length) {
      const want = s.dialogue.choices.findIndex(c => picks.some(p => (c.text ?? c).includes(p)));
      const now = await page.evaluate(() => window.__cloverhollow.getState().dialogue?.selected ?? 0);
      if (want > now) { await press('KeyS'); continue; }
      if (want >= 0 && want < now) { await press('KeyW'); continue; }
      if (want >= 0) picks = picks.filter(p => !(s.dialogue.choices[want].text ?? s.dialogue.choices[want]).includes(p));
    }
    if (!s.dialogue && !s.cutscene && !s.transition && !s.card) return;
    if (s.card) { cards += 1; await press('Enter'); await page.waitForTimeout(200); }
    else if (s.dialogue || s.cutscene) await confirmLine(s); else await page.waitForTimeout(50);
  }
  throw new Error(`stuck in a scene: ${JSON.stringify((await read()).dialogue)}`);
}
async function go(x, y, done, timeout = 45000) {
  const started = Date.now(), held = new Set(); let way = [], planned = 0, seen = null, moved = Date.now();
  try {
    for (;;) {
      const s = await read();
      if (await done(s)) return;
      if (s.dialogue || s.battle || s.cutscene || s.card) { await hold(new Set(), held); await clear(); way = []; if (await done(await read())) return; continue; }
      if (Date.now() - started > timeout) throw new Error(`cannot reach ${Math.round(x)},${Math.round(y)} in ${s.area}; stopped at ${Math.round(s.x)},${Math.round(s.y)}`);
      if (Date.now() - planned > 1200 || !way.length) { way = await ask('path', x, y); planned = Date.now(); }
      while (way.length > 1 && Math.hypot(way[0].x - s.x, way[0].y - s.y) < 12) way.shift();
      const near = way.length <= 1 && (!way[0] || Math.hypot(way[0].x - s.x, way[0].y - s.y) < 10);
      const to = near ? {x, y} : way[0], wx = to.x - s.x, wy = to.y - s.y;
      const c = Math.cos(s.camera.yaw), n = Math.sin(s.camera.yaw), dx = wx * c - wy * n, dy = wx * n + wy * c;
      if (!seen || Math.hypot(seen.x - s.x, seen.y - s.y) > 3) { seen = s; moved = Date.now(); }
      const want = new Set(), dead = (Date.now() - moved > 250 ? .04 : .38) * Math.hypot(dx, dy);
      if (dx > dead) want.add('KeyD'); else if (dx < -dead) want.add('KeyA');
      if (dy > dead) want.add('KeyS'); else if (dy < -dead) want.add('KeyW');
      await hold(want, held); await look(s.area); await page.waitForTimeout(20);
    }
  } finally { for (const code of held) await page.keyboard.up(code); }
}
async function travel(to) {
  const trail = [];
  for (let i = 0; i < 12; i++) {
    await settle(); await clear(); const from = (await read()).area; if (from === to) return; trail.push(from);
    const door = await ask('door', to); assert.ok(door, `a way from ${from} to ${to}`);
    await go(door.x, door.y, s => s.area !== from);
  }
  throw new Error(`never reached ${to}: ${trail.join(' > ')}`);
}
async function visitThing(id, picks, heard = []) {
  await clear(); const spot = await ask('spot', id); assert.ok(spot, `${id} is present in ${(await read()).area}`);
  await go(spot.x, spot.y, async () => await ask('target') === spot.key);
  await press('Space'); await until(() => window.__cloverhollow.getState().dialogue !== null || window.__cloverhollow.getState().cutscene, null, 4000);
  heard.push((await page.evaluate(() => window.__cloverhollow.getState().dialogue?.text)) ?? ''); await clear(picks);
}
const RESTS = [...readFileSync('src/core/rest-spots-catalog.ts', 'utf8').matchAll(/area: "([^"]+)", x: (\d+), y: (\d+)/g)].map(([, area, x, y]) => ({area, x: Number(x), y: Number(y)}));
// Hearts carry from fight to fight, so a hurt Fae sits down first, as a player would.
async function restIfHurt() {
  const s = await read(), spot = RESTS.find(rest => rest.area === s.area); if (s.life === null || s.life > 3 || !spot) return;
  await go(spot.x, spot.y, at => Math.hypot(at.x - spot.x, at.y - spot.y) < 45); await press('Space'); await page.waitForTimeout(500);
  rests.push(`${s.area} ${s.life} to ${(await read()).life ?? 'full'}`);
}
const rests = [];
async function calm(id) {
  await clear(); if ((await read()).critters[id] === 'calm') return;
  await restIfHurt();
  const spot = await ask('spot', id); assert.ok(spot, `${id} is present in ${(await read()).area}`);
  await go(spot.x, spot.y, s => s.critters[id] === 'calm'); await clear();
}

// Walks a new game as far as the Fountain Frog, then stops at the first note.
async function meetFrog() {
  // Leave the game first, or it saves again on the way out.
  await page.goto(`${base}/content/tunables.json`); await page.evaluate(() => localStorage.clear()); await page.waitForTimeout(500); errors.length = 0; await open();
  assert.equal((await read()).title, 'fresh');
  for (let i = 0; i < 8 && (await read()).title !== null; i++) { await press('Enter'); await page.waitForTimeout(250); }
  await probe(); await clear(); await travel('kitchen'); await visitThing('mom', ['Eat a pancake']); await travel('plaza'); await clear();
  const spot = await ask('spot', 'fountain-frog');
  await walkInto(spot);
}
async function walkInto(spot) {
  for (let i = 0; i < 6 && !(await read()).battle; i++) {
    const s = await read(); if (s.dialogue || s.cutscene || s.card) { await clearTalk(); continue; }
    const path = await ask('path', spot.x, spot.y); await route(path.map(p => [p.x, p.y]));
  }
  assert.ok((await read()).battle, 'the fight starts');
}
async function clearTalk() { for (let i = 0; i < 60; i++) { const s = await read(); if (!s.dialogue && !s.cutscene && !s.card) return; if (s.card) await press('Enter'); else await confirmLine(s); } }

const checks = {
  // Losing: at level 1, stand in every ring the gull throws, reach the rest screen and resume.
  async lose() {
    await open(); await visit('trail', {x: 1340, y: 480}, {save: 'breakfast'});
    await page.keyboard.down('KeyD');
    try { await until(() => window.__cloverhollow.getState().battle !== null); } finally { await page.keyboard.up('KeyD'); }
    const at = Date.now();
    while ((await read()).battle?.phase !== 'rest') {
      assert.ok(Date.now() - at < 150000, 'the hearts run out');
      if (await page.evaluate(() => window.__play3d.turn()?.turns.phase === 'choose')) await press('Space', 40);
      await page.waitForTimeout(30);
    }
    say('hearts run out when Fae ignores the rings', {seconds: Math.round((Date.now() - at) / 1000)});
    const card = page.locator('section.battle-defeat'); await card.waitFor({state: 'visible', timeout: 15000});
    say('rest screen shows', {text: (await card.innerText()).replace(/\s+/g, ' ').slice(0, 260)});
    await page.waitForTimeout(400); await press('Enter');
    await until(() => window.__cloverhollow.getState().battle === null); await settle();
    const s = await read(); say('resume hands back control', {area: s.area, gull: s.critters.gull ?? null});
    assert.notEqual(s.critters.gull, 'calm');
    assert.deepEqual(errors, []);
    // The next check starts a story of its own, not on this trail.
    await page.goto(`${base}/content/tunables.json`); await page.evaluate(() => localStorage.clear()); errors.length = 0;
  },
  // Mash every game key in the opening rooms and mid-fight; Fae must still walk afterwards.
  async mash() {
    const keys = ['Space', 'Enter', 'KeyX', 'Escape', 'KeyJ', 'KeyK', 'KeyL', 'KeyF', 'KeyR', 'KeyM', 'KeyI', 'KeyC', 'KeyQ', 'KeyE', 'Tab', 'KeyP', 'KeyH', 'KeyT', 'Digit1', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
    let seed = 7; const roll = n => (seed = seed * 16807 % 2147483647) % n;
    const free = async where => {
      for (let i = 0; i < 40; i++) {
        const s = await read();
        const open = await page.evaluate(() => Object.entries(document.documentElement.dataset).filter(([, v]) => v === 'open').map(([k]) => k).concat(document.documentElement.dataset.photo === 'on' ? ['photo'] : []));
        if (s.battle?.phase === 'rest') { await page.waitForTimeout(600); await press('Enter'); continue; }
        if (s.battle) { await winBattle().catch(error => { if (!error.message.startsWith('lost')) throw error; }); continue; }
        if (!open.length && !s.dialogue && !s.cutscene && !s.transition) break;
        if (s.dialogue || s.cutscene || s.card) await confirmLine(s); else await press('Escape');
      }
      const from = await read(); let moved = 0;
      for (const code of ['KeyD', 'KeyA', 'KeyS', 'KeyW']) { await press(code, 260); const s = await read(); if (s.area !== from.area) { moved = 99; break; } moved = Math.max(moved, Math.hypot(s.x - from.x, s.y - from.y)); }
      const state = await page.evaluate(() => ({...document.documentElement.dataset}));
      assert.ok(moved > 8, `Fae still walks after mashing in ${where}: moved ${moved.toFixed(1)} ${JSON.stringify(state)}`);
      say(`free after mashing in ${where}`, {area: from.area, moved: Math.round(moved)});
    };
    await open(); for (let i = 0; i < 8 && (await read()).title !== null; i++) { await press('Enter'); await page.waitForTimeout(250); }
    await probe();
    for (const where of ['bedroom', 'kitchen', 'plaza', 'cafe', 'market', 'park', 'playground', 'school']) {
      await clear(); await travel(where).catch(error => { throw new Error(`going to ${where}: ${error.message}`); });
      for (let i = 0; i < 90; i++) await press(keys[roll(keys.length)], 20 + roll(60));
      await free(where);
    }
    await meetFrog();
    for (let i = 0; i < 120; i++) await press(keys[roll(keys.length)], 20 + roll(60));
    await free('a battle'); assert.deepEqual(errors, []);
  },

  // Numbers for the hands: time to full pace, drift after letting go, the cutaway and frame times.
  async feel() {
    const box = {x: 0, y: 0, width: 0, height: 0};
    const start = async query => { await open(query); for (let i = 0; i < 8 && (await read()).title !== null; i++) { await press('Enter'); await page.waitForTimeout(250); } await clear(); };
    await start(); await probe(); await visit('plaza', {x: 700, y: 820, facing: 'right'}); await page.waitForTimeout(800);
    await page.evaluate(() => {
      const log = window.__log = []; const tick = () => { const s = window.__cloverhollow.getState(); log.push([performance.now(), s.player.x, s.player.y, s.tick]); requestAnimationFrame(tick); }; tick();
      for (const kind of ['keydown', 'keyup']) window.addEventListener(kind, e => log.push([kind, performance.now(), e.code]), true);
    });
    await page.keyboard.down('KeyD'); await page.waitForTimeout(700); await page.keyboard.up('KeyD'); await page.waitForTimeout(400);
    const feel = await page.evaluate(() => {
      const log = window.__log, down = log.find(r => r[0] === 'keydown')[1], up = log.find(r => r[0] === 'keyup')[1];
      const rows = log.filter(r => typeof r[0] === 'number'), steps = [];
      for (let i = 1; i < rows.length; i++) if (rows[i][3] > rows[i - 1][3]) steps.push({t: rows[i][0], x: rows[i][1], v: (rows[i][1] - rows[i - 1][1]) / (rows[i][3] - rows[i - 1][3])});
      const top = Math.max(...steps.map(s => s.v)), first = steps.find(s => s.t > down && s.v > 0), full = steps.find(s => s.v > .9 * top);
      const stop = steps.find(s => s.t > up && s.v === 0), at = steps.filter(s => s.t <= up).at(-1).x;
      return {firstMoveMs: Math.round(first.t - down), fullPaceMs: Math.round(full.t - down), stopMs: Math.round(stop.t - up), driftPx: +(steps.at(-1).x - at).toFixed(1), topPxPerSecond: Math.round(top * 60)};
    });
    say('walking', feel); assert.ok(feel.fullPaceMs < 200 && feel.stopMs < 160 && feel.driftPx < 12, 'starts and stops crisply');

    // With nothing to talk to, the action key is a hop. It is only for show.
    await visit('plaza', {x: 640, y: 850, facing: 'down'}); await page.waitForTimeout(400); const before = await read(); await page.keyboard.down('Space');
    const height = await page.evaluate(() => new Promise(done => { let top = 0, end = performance.now() + 900; const look = () => { top = Math.max(top, window.__play3d.actors().fae.y); if (performance.now() < end) requestAnimationFrame(look); else done([+top.toFixed(2), +window.__play3d.actors().fae.y.toFixed(2)]); }; look(); }));
    await page.keyboard.up('Space'); const after = await read(); say('hop', {height}); assert.ok(height[0] > .6 && height[1] === 0, 'Fae leaves the ground and lands'); assert.deepEqual([after.x, after.y], [before.x, before.y], 'the hop moves nothing in the game');

    // Spots where scenery stands right between the camera and Fae.
    const hidden = [], clearSpot = {x: 700, y: 820, facing: 'down'};
    for (let y = 340; y <= 1000 && hidden.length < 3; y += 60) for (let x = 300; x <= 1400 && hidden.length < 3; x += 110) {
      if (!await page.evaluate(([x, y]) => window.__probe.free(x, y), [x, y])) continue;
      await visit('plaza', {x, y, facing: 'down'}); await page.waitForTimeout(260);
      const s = await read(); if (s.area !== 'plaza' || s.battle) continue;
      const seen = await page.evaluate(() => window.__play3d.sight()); if (seen.hidden > .9) hidden.push({x: s.x, y: s.y, facing: 'down', by: seen.by.join()});
    }
    const perf = {};
    for (const [area, spot] of [['bedroom'], ['kitchen'], ['plaza', clearSpot], ['park'], ['school'], ['classroom'], ['arcade']]) {
      await visit(area, spot); await page.waitForTimeout(700);
      perf[area] = await page.evaluate(() => new Promise(done => { const t = []; let last = performance.now(); const tick = now => { t.push(now - last); last = now; if (t.length < 180) requestAnimationFrame(tick); else { t.shift(); t.sort((a, b) => a - b); const d = window.__play3d.draw(); done(`median ${t[90].toFixed(1)} p95 ${t[170].toFixed(1)} ms, ${d.calls} calls, ${Math.round(d.triangles / 1000)}k tris`); } }; requestAnimationFrame(tick); }));
    }
    say('spots that still hide Fae', hidden.map(spot => `${spot.by} ${Math.round(spot.x)},${Math.round(spot.y)}`));
    say('frames', perf); assert.deepEqual(errors, []);
  },
  async chapter() {
    await open();
    for (let i = 0; i < 8 && (await read()).title !== null; i++) { await press('Enter'); await page.waitForTimeout(250); }
    await probe(); await clear(); const started = Date.now(), flag = name => ask('flag', name);
    const steps = [
      ['breakfast with Mom', async () => { await travel('kitchen'); await visitThing('mom', ['Eat a pancake']); assert.equal(await flag('ate_breakfast'), true); }],
      ['notice board and hood sighting', async () => { await travel('plaza'); await visitThing('notice_board'); assert.equal(await flag('read_notice'), true); }],
      ['errands on the notice board', async () => { const heard = []; await visitThing('notice_board', ['Step back'], heard); assert.ok(heard.some(line => line.includes('errands')), heard.join(' / ')); }],
      ['calm the Fountain Frog', () => calm('fountain-frog')],
      ['shops', async () => { for (const shop of ['cafe', 'market', 'parlor', 'playground', 'lane', 'plaza']) if (shop !== 'lane') { await travel(shop); await travel('plaza'); } }],
      ['hall pass from Nurse Holly', async () => { await travel('school'); await visitThing('nurse', ['Can I help']); assert.equal(await flag('hall_pass'), true); }],
      ['calm the plaza raccoon', async () => { await travel('plaza'); await calm('school-raccoon'); await visitThing('school-raccoon').catch(() => {}); assert.equal(await flag('knows_password'), true); }],
      ['tree house password', async () => { await travel('park'); await visitThing('tree-house'); assert.equal(await flag('club_open'), true); }],
      ['calm Mr. Pip', async () => { await travel('arcade'); await calm('arcade-keeper'); }],
      ['calm Mr. Bell', async () => { await travel('school'); await visitThing('megaphone'); await calm('principal'); }],
      ['story time', async () => { await visitThing('teacher'); assert.equal(await flag('story_time'), true); }],
      ['Rosie and the hood glimpse', async () => { await travel('classroom'); await visitThing('teacher'); await visitThing('rosie'); await travel('school'); await visitThing('hooded-kid'); assert.equal(await flag('saw_hood'), true); }],
      ['PE time', async () => { await travel('classroom'); await visitThing('teacher'); assert.equal(await flag('pe_time'), true); }],
      ['gym pup, lasso, clipboard', async () => { await travel('gym'); await visitThing('coach', ['get them back']); await calm('gym-pup'); await visitThing('hoop'); await visitThing('coach'); await visitThing('hoop'); await visitThing('coach'); assert.equal(await flag('music_time'), true); }],
      ['bluebird, xylophone, flute', async () => { await travel('music'); await visitThing('music-teacher', ['get it back']); await calm('music-bird'); if (!await flag('heard_bird')) await visitThing('music-bird'); await visitThing('xylophone', ['Red', 'Yellow', 'Blue', 'Red']); assert.equal(await flag('has_flute'), true); }],
      ['squirrel, creek swing, stash', async () => { await travel('field'); await calm('oak-squirrel'); await visitThing('oak-branch'); await visitThing('stash'); assert.equal(await flag('stash_found'), true); await visitThing('lever'); }],
      ['calm Ms. Rowan', async () => { await travel('east-hall'); await visitThing('art-room'); await calm('art-teacher'); if (!await flag('art_open')) await visitThing('art-teacher'); assert.equal(await flag('art_open'), true); }],
      ['calm Caretaker Bramble', async () => { await travel('school-basement'); await calm('custodian'); }],
      ['mill creek swing', async () => { await travel('mill-yard'); await go(1102, 690, s => Math.hypot(s.x - 1102, s.y - 690) < 26); await press('KeyW'); await press('KeyR');
        await until(() => window.__cloverhollow.getState().player.y < 400, null, 6000); await travel('mill-gearhouse'); }],
      ['mill bell, brake plate, loft lever', async () => {
        await go(475, 800, s => Math.hypot(s.x - 475, s.y - 775) < 60); await press('Space');
        await until(() => window.__cloverhollow.getState().puzzleArea?.fluteWheel !== undefined, null, 4000);
        for (const code of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) { await press(code); await page.waitForTimeout(250); }
        await until(() => window.__cloverhollow.getState().puzzleArea?.fluteWheel === undefined, null, 6000);
        await go(745, 800, s => Math.hypot(s.x - 745, s.y - 775) < 50); await press('Space'); await page.waitForTimeout(200);
        await go(960, 800, s => Math.hypot(s.x - 960, s.y - 800) < 30); await press('KeyR'); await page.waitForTimeout(1500); await clear();
        assert.equal(await flag('mill_gears_solved'), true); }],
      ['calm Millkeeper Bram, ring the bell', async () => { await travel('mill-loft'); await calm('mill-keeper'); await visitThing('mill-brass-bell'); assert.equal(await flag('mill_bell_keepsake'), true); }],
      ['swing home over the creek', async () => {
        await travel('mill-yard'); await go(1102, 290, s => Math.hypot(s.x - 1102, s.y - 290) < 20); await press('KeyS', 30); await press('KeyR');
        await until(() => window.__cloverhollow.getState().player.y > 600, null, 6000); }],
      ['calm Chef Mateo', async () => { await travel('hills'); await visitThing('taco-flyer'); await calm('taco-chef'); if (!await flag('bay_road_open')) await visitThing('taco-chef'); assert.equal(await flag('bay_road_open'), true); }],
      ['east road opens', async () => { await travel('lane'); }],
      ['save and Continue', async () => {
        await page.waitForTimeout(1500); const saved = await read(); await open(); assert.equal((await read()).title, 'continue');
        for (let i = 0; i < 8 && (await read()).title !== null; i++) { await press('Enter'); await page.waitForTimeout(250); }
        const back = await read(); await probe();
        assert.deepEqual([back.area, back.xp, back.coins, back.stickers.length], [saved.area, saved.xp, saved.coins, saved.stickers.length]); }],
    ];
    let done = 0;
    try {
      for (const [name, run] of steps) {
        const goal = await ask('goal'), at = Date.now(), before = fights.length;
        await run(); done += 1; assert.deepEqual(errors, []);
        say(name, {objectiveBefore: goal.label, seconds: Math.round((Date.now() - at) / 1000), fights: fights.slice(before).map(f => `${f.id} ${f.seconds.toFixed(1)}s hits ${f.hits} dodges ${f.dodges} hearts ${f.hearts}`)});
      }
    } catch (error) { throw new Error(`step ${done + 1} "${steps[done][0]}": ${error.message.split('\n')[0]}`); }
    finally {
      console.log('  rests', JSON.stringify(rests)); console.log('  minutes', ((Date.now() - started) / 60000).toFixed(1), 'level xp', (await read()).xp, 'discovery cards', cards);
      console.log('  Fae hidden while walking', JSON.stringify([...sight].map(([area, t]) => `${area} ${t.samples}: partly ${Math.round(100 * t.partly / t.samples)}% mostly ${Math.round(100 * t.mostly / t.samples)}%`)));
      console.log('  prompts seen', JSON.stringify(await page.evaluate(() => [...window.__prompts])));
      console.log('  sounds', JSON.stringify(await page.evaluate(() => { const log = window.__cloverhollow.sound.effects(); return Array.isArray(log) ? log.slice(-12) : log; }).catch(e => e.message)));
    }
  },

  async areas() {
    await open(); const report = [], bad = [];
    for (const id of AREA_IDS) {
      errors.length = 0; const started = Date.now();
      try {
        await visit(id); const loaded = Date.now() - started, from = await read(); let best = 0;
        for (const code of ['KeyD', 'KeyA', 'KeyW', 'KeyS']) {
          if (best > 12) break;
          await press(code, 260); const now = await read();
          best = now.area === id ? Math.max(best, Math.hypot(now.x - from.x, now.y - from.y)) : 99;
        }
        const look = await pixels(), info = await page.evaluate(() => ({draw: window.__play3d.draw(), marks: window.__play3d.marks(), actors: window.__play3d.actors()}));
        assert.ok(best > 12, `moved only ${best.toFixed(1)}`); assert.deepEqual(errors, []);
        assert.deepEqual(info.marks.missing, [], 'every prompt has a thing to point at');
        assert.deepEqual(authored(id).triggers.filter(t => !info.marks.at[`exit:${t.id}`]).map(t => t.id), [], 'every way out is drawn');
        assert.ok(look.tones > 24 && look.spread > 8, `looks blank ${JSON.stringify(look)}`);
        report.push([id, loaded, info.draw.calls, info.draw.triangles, look.mean, look.spread, info.actors.party.length, info.actors.npcs.length].join(' '));
      } catch (error) { bad.push(`${id}: ${error.message.split('\n')[0]} ${errors[0] ?? ''}`); }
    }
    console.log('  area loadMs calls triangles mean spread party npcs'); for (const line of report) console.log(`  ${line}`);
    assert.deepEqual(bad, []); say('areas', AREA_IDS.length);
  },

  async route() {
    await open(); await page.evaluate(() => localStorage.clear()); await open(); // an earlier check may have saved
    assert.equal((await read()).title, 'fresh');
    await page.waitForTimeout(500); say('title', await drawn('title'));
    for (let i = 0; i < 8 && (await read()).title !== null; i++) { await press('Enter'); await page.waitForTimeout(250); }
    assert.equal((await read()).title, null, 'Start leaves the title');
    await settle(); await talk();
    for (let i = 0; i < 100 && (await read()).cutscene; i++) { await press('Space'); await page.waitForTimeout(100); }
    const start = await read();
    assert.equal(start.area, 'bedroom'); say('bedroom', await drawn('bedroom'));

    await walkTo(525, 325); await page.keyboard.down('KeyW');
    try { await until(() => window.__cloverhollow.getState().area === 'kitchen'); } finally { await page.keyboard.up('KeyW'); }
    await settle(); say('kitchen', await drawn('kitchen'));
    await page.keyboard.down('KeyW');
    try { await until(() => /TALK/.test(document.querySelector('.sticker-prompt')?.textContent ?? '')); } finally { await page.keyboard.up('KeyW'); }
    await press('Space'); await until(() => window.__cloverhollow.getState().dialogue !== null);
    say('Mom', (await read()).dialogue.text.slice(0, 40)); await talk();
    await route([[650, 555], [720, 520], [900, 520], [1050, 555]], {tolerance: 14});
    await page.keyboard.down('KeyD');
    try { await until(() => window.__cloverhollow.getState().area === 'plaza'); } finally { await page.keyboard.up('KeyD'); }
    await settle(); say('plaza', await drawn('plaza'));

    // Orbit, then walk by screen directions: the core must still head for the target.
    await press('KeyQ', 700);
    const turned = (await read()).camera.yaw; assert.ok(turned > .5, `Q orbits the camera, yaw ${turned}`);
    assert.equal(await page.locator('.qa-menu').isVisible().catch(() => false), false, 'Q does not open the QA menu');
    const before = await read(); await press('KeyS', 400); const after = await read();
    assert.ok(Math.abs(after.x - before.x) > 5, 'south on screen follows the orbited camera'); say('orbit', {yaw: turned});
    await press('KeyE', 700);

    await route([[470, 640], [520, 770], [680, 800], [850, 830], [980, 825]]);
    await until(() => window.__cloverhollow.getState().battle !== null);
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.arena-hud').isVisible(), true);
    assert.equal(await page.locator('.battle-hud').isVisible(), false, 'the turn-based panel stays hidden');
    say('arena', await drawn('arena'));
    say('Fountain Frog', await winBattle()); await talk();
    const calm = await read();
    assert.equal(calm.critters['fountain-frog'], 'calm'); assert.ok(calm.xp > 0 && calm.stickers.length > 0);
    await route([[900, 875], [600, 880], [520, 940], [360, 1000], [300, 1024]], {tolerance: 20});
    await until(() => window.__cloverhollow.getState().area === 'school'); await settle();
    say('school', await drawn('school'));

    // The shell's own save, read back by a fresh page.
    await page.waitForTimeout(1500); const saved = await read();
    await open(); assert.equal((await read()).title, 'continue');
    for (let i = 0; i < 8 && (await read()).title !== null; i++) { await press('Enter'); await page.waitForTimeout(250); }
    const restored = await read();
    assert.equal(restored.area, 'school'); assert.equal(restored.critters['fountain-frog'], 'calm');
    assert.deepEqual(restored.stickers, saved.stickers); assert.equal(restored.xp, saved.xp);
    say('Continue', {area: restored.area, stickers: restored.stickers, xp: restored.xp});
  },
};

let failed = 0;
for (const [name, run] of Object.entries(checks)) {
  if (!wanted.has(name)) continue;
  console.log(name); errors.length = 0;
  try { await run(); assert.deepEqual(errors, []); console.log(`${name} passed`); }
  catch (error) {
    failed += 1; console.error(`${name} FAILED: ${error.message}`);
    const stuck = await page.evaluate(async () => {
      const at = window.__cloverhollow.getState().tick; await new Promise(done => setTimeout(done, 400));
      return {ticks: window.__cloverhollow.getState().tick - at, paused: window.__cloverhollow.isPaused(), flags: {...document.documentElement.dataset},
        focus: document.activeElement?.className, open: [...document.querySelectorAll('[role=dialog]')].filter(e => e.checkVisibility()).map(e => `${e.className}: ${e.textContent.slice(0, 90)}`)};
    }).catch(() => null);
    console.error('  controls', JSON.stringify(stuck));
    console.error('  state', JSON.stringify(await read().catch(() => null))?.slice(0, 900), errors.slice(0, 6));
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
