import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

// Plays the wool playtest's opening route with real keys: title, bedroom,
// kitchen, plaza, Fountain Frog, then the school path nobody has knitted yet.
const base = process.argv[2] ?? 'http://127.0.0.1:5173', shots = process.env.WOOL_SHOTS ?? 'art/scratch';
const browser = await chromium.launch({args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 1280, height: 720}}), errors = [], pace = [];
await page.routeWebSocket(/.*/, () => {}); // a file saved mid-run must not reload the page
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 400)); });
const stats = () => page.evaluate(() => window.__storyStats), until = (test, arg, timeout = 15000) => page.waitForFunction(test, arg, {polling: 40, timeout});
const shot = async name => { const s = await stats(); pace.push({name, ...s.paint}); await page.screenshot({path: `${shots}/wool-${name}.jpg`, quality: 90}); };
const settled = () => until(() => !window.__storyStats.busy && window.__storyStats.transition === null);
async function walk(points, tolerance = 20) {
  const held = new Set(), area = (await stats()).area;
  const hold = async want => { for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); } for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); } };
  try {
    for (const [x, y] of points) for (const start = Date.now(); ;) {
      const s = await stats(); if (s.area !== area || s.dialogue || s.transition || s.battle) return;
      const dx = x - s.x, dy = y - s.y; if (Math.hypot(dx, dy) <= tolerance) break;
      assert.ok(Date.now() - start < 40000, `stuck walking to ${x},${y} from ${Math.round(s.x)},${Math.round(s.y)}`);
      const want = new Set(); if (dx > 7) want.add('KeyD'); else if (dx < -7) want.add('KeyA'); if (dy > 7) want.add('KeyS'); else if (dy < -7) want.add('KeyW'); await hold(want); await page.waitForTimeout(30);
    }
  } finally { await hold(new Set()); }
}
async function lean(key, test, arg) { await page.keyboard.down(key); try { await until(test, arg); } finally { await page.keyboard.up(key); } }
async function chat(words, name) {
  await page.keyboard.press('f'); await until(text => window.__storyStats.dialogue?.text.includes(text), words); await page.waitForTimeout(1300); await shot(name);
  for (let i = 0; i < 12 && (await stats()).dialogue; i++) { await page.keyboard.press('f'); await page.waitForTimeout(150); } assert.equal((await stats()).dialogue, null);
}
async function hop() { await page.keyboard.press('Space'); await until(() => !window.__storyStats.grounded); await until(() => window.__storyStats.grounded); }

try {
  await page.goto(`${base}/wool.html`); await until(() => window.__storyStats?.mode === 'title', null, 60000); await page.waitForTimeout(4500); await shot('title');
  await page.keyboard.press('Space'); await until(() => window.__storyStats.mode === 'field'); await settled();
  let s = await stats(); assert.deepEqual([s.area, s.objective.label], ['bedroom', 'Kitchen Breakfast']); await page.waitForTimeout(500); await shot('bedroom');
  await hop(); await page.keyboard.press('c'); await until(() => window.__storyStats.high); await page.waitForTimeout(1200); await shot('bedroom-high'); await page.keyboard.press('c');
  await walk([[617, 415]], 16); await lean('KeyW', () => window.__storyStats.prompt?.id === 'window'); await chat('Morning sun', 'window');
  await walk([[525, 345]], 14); await lean('KeyW', () => window.__storyStats.area === 'kitchen'); await settled(); await page.waitForTimeout(500); await shot('kitchen');
  await lean('KeyW', () => window.__storyStats.prompt?.id === 'npc:mom'); await chat('Blueberry pancakes', 'mom'); assert.equal((await stats()).objective.label, 'Town Plaza Fountain');
  await walk([[650, 555], [720, 520], [900, 520], [1000, 555]], 18); await lean('KeyD', () => window.__storyStats.area === 'plaza'); await settled(); await page.waitForTimeout(700);
  s = await stats(); assert.equal(s.frog?.mood, 'chaos'); await shot('plaza');
  await walk([[470, 640], [515, 735]]); await page.waitForTimeout(900); await shot('behind-buster'); const before = (await stats()).flowers; for (let i = 0; i < 4; i++) await hop(); await page.waitForTimeout(500);
  assert.ok((await stats()).flowers > before, 'hopping wakes flowers'); await shot('hop');
  await page.keyboard.press('l'); await page.waitForTimeout(1500); await shot('morning'); await page.keyboard.press('l');
  await page.keyboard.press('c'); await page.waitForTimeout(1500); await shot('plaza-high'); await page.keyboard.press('c');
  await walk([[640, 800], [780, 810], [980, 825]]); await until(() => window.__storyStats.mode === 'fight'); await settled(); await page.waitForTimeout(400); await shot('fight');
  const began = await stats(); await page.keyboard.down('j'); await page.keyboard.down('a'); await page.waitForTimeout(250); await page.keyboard.up('a'); assert.ok((await stats()).action.x < began.action.x);
  await until(() => window.__storyStats.action?.pulse?.phase === 'telegraph' && window.__storyStats.action.pulse.progress > .55); await shot('ring');
  await until(() => window.__storyStats.action?.charge >= 1, null, 45000); assert.ok((await stats()).action.shots > 1); await page.keyboard.press('k'); await until(() => window.__storyStats.action?.specials > 0); await page.waitForTimeout(330); await shot('chorus');
  await until(() => window.__storyStats.mode === 'field', null, 120000); await page.keyboard.up('j'); await page.waitForTimeout(1500); await shot('calm-wave'); await settled();
  s = await stats(); assert.equal(s.critters['fountain-frog'], 'calm'); assert.equal(s.frog?.mood, 'calm'); assert.equal(s.objective.label, 'School Hallway'); await page.waitForTimeout(1500); await shot('calm');
  await walk([[900, 875], [600, 880], [520, 940], [360, 1000], [300, 1024]]); await until(() => window.__storyStats.area === 'school' && window.__storyStats.transition === null); assert.equal(await page.locator('#card').isVisible(), true); await shot('school-card');
  await page.keyboard.press('f'); await until(() => window.__storyStats.area === 'plaza'); assert.equal(await page.locator('#card').isVisible(), false); await page.waitForTimeout(600); assert.equal((await stats()).area, 'plaza');
  await page.keyboard.press('r'); await until(() => window.__storyStats.area === 'bedroom' && Math.abs(window.__storyStats.x - 500) < 2);
  assert.deepEqual(errors, []); console.table(pace.map(({name, ms, quality, hairs, calls, triangles}) => ({name, ms: +ms.toFixed(1), quality, hairs, calls, triangles}))); console.log('wool route passed');
} catch (error) { const s = await stats().catch(() => null); console.error('Last state:', JSON.stringify(s)?.slice(0, 900), errors); await page.screenshot({path: `${shots}/wool-failed.jpg`}).catch(() => {}); throw error; } finally { await browser.close(); }
