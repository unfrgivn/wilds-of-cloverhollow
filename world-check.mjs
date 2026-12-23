// Real-key / real-save scene smoke checks for the expanded campaign prototype.
// Usage (dev server on 5198): node world-check.mjs [base]
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {mkdirSync} from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:5198';
const noRender = process.env.WORLD_NO_RENDER === '1';
const query = noRender ? '&no-render' : '';
mkdirSync('art/scratch', {recursive: true});
const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: noRender ? {width: 400, height: 225} : {width: 960, height: 540}});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const stats = () => page.evaluate(() => window.__storyStats);
async function load(id) {
  await page.goto(`${base}/story.html?checkpoint=${id}${query}`, {waitUntil: 'commit', timeout: 60000});
  await page.waitForFunction(expected => window.__storyStats?.checkpoint === expected, id, {polling: 100, timeout: 90000});
  await page.waitForTimeout(400);
  return stats();
}
async function nudge(code, ms = 70) {
  await page.keyboard.down(code); await page.waitForTimeout(ms);
  await page.keyboard.up(code); await page.waitForTimeout(90);
}
let active = '';
const checkpoints = {
  'fountain-frog': 'plaza', 'tree-house': 'park', 'east-hall': 'east-hall', classroom: 'classroom',
  gym: 'gym', music: 'music', arcade: 'arcade', clubhouse: 'clubhouse', field: 'field',
  bay: 'bay', pass: 'pass', trail: 'trail', woods: 'woods', hills: 'hills',
};
try {
  for (const [id, area] of Object.entries(checkpoints)) {
    const s = await load(id);
    active = area;
    assert.equal(s.area, area, `${id} should load a real save in ${area}`);
    assert.ok(s.objective && typeof s.objective.label === 'string', `${id} objective`);
    if (!noRender) await page.screenshot({path: `art/scratch/scene-${id}.jpg`, quality: 91});
    // A real keypress must move the party on the current scene's floor.
    const before = {x: s.x, y: s.y};
    await nudge(id === 'east-hall' ? 'KeyA' : 'KeyS', 180);
    const after = await stats();
    assert.ok(Math.hypot(after.x - before.x, after.y - before.y) > 1 || after.area !== area,
      `${id} should respond to real movement keys`);
    console.log(`${id}: ${area} (${Math.round(before.x)},${Math.round(before.y)}) moved ${Math.round(Math.hypot(after.x - before.x, after.y - before.y))}`);
  }

  // Real route: East Hall's west door returns to the School hallway.
  await load('east-hall'); active = 'east-hall';
  await page.keyboard.down('KeyA');
  await page.waitForFunction(() => window.__storyStats.area === 'school' && window.__storyStats.transition === null, null, {polling: 50, timeout: 12000});
  await page.keyboard.up('KeyA');
  await page.waitForTimeout(500);
  assert.equal((await stats()).area, 'school');
  if (!noRender) await page.screenshot({path: 'art/scratch/scene-school.jpg', quality: 91});
  console.log('east-hall -> school transition passed');

  // Real route: classroom door leads back to school.
  await load('classroom'); active = 'classroom';
  await page.keyboard.down('KeyA');
  await page.waitForFunction(() => window.__storyStats.area === 'school' && window.__storyStats.transition === null, null, {polling: 50, timeout: 12000});
  await page.keyboard.up('KeyA');
  await page.waitForTimeout(400);
  assert.equal((await stats()).area, 'school');
  console.log('classroom -> school transition passed');

  // Full new-game opening route still works.
  await page.goto(`${base}/story.html${noRender ? '?no-render' : ''}`, {waitUntil: 'commit', timeout: 60000});
  await page.waitForFunction(() => window.__storyStats?.checkpoint === 'new-game', null, {polling: 50, timeout: 30000});
  assert.equal((await stats()).area, 'bedroom');
  assert.equal(await page.locator('#card').isVisible(), false);
  assert.ok((await page.evaluate(() => window.__story.supported.length)) >= 25);
  assert.deepEqual(errors, []);
  console.log('expanded scene world passed');
} catch (error) {
  console.error('Last state:', await stats().catch(() => null), errors);
  throw error;
} finally {
  await browser.close();
}
