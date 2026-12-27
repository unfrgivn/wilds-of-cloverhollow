import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';

const base = process.argv[2] ?? 'http://127.0.0.1:5198';
// STORY_NO_RENDER=1 keeps the full real core/HUD loop but skips WebGL draws;
// use it for headless route checks on software renderers or busy hosts.
const noRender = process.env.STORY_NO_RENDER === '1';
const storyUrl = (...params) => `${base}/story.html?${[...params, ...(noRender ? ['no-render'] : [])].join('&')}`;
const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: noRender ? {width: 400, height: 225} : {width: 800, height: 450}});
// A file saved mid-run must not reload the page.
await page.routeWebSocket(/.*/, () => {});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') console.error(message.text()); });
const stats = () => page.evaluate(() => window.__storyStats);
async function capture(name) {
  const s = await stats();
  console.log(name, JSON.stringify({
    area: s.area, x: Math.round(s.x), y: Math.round(s.y), facing: s.facing, tick: s.tick,
    objective: s.objective.label, prompt: s.prompt?.id ?? null, battle: s.battle,
    battlePhase: s.battleView?.phase ?? null, calm: s.battleView ? `${s.battleView.calm}/${s.battleView.calmMax}` : null,
    dialogue: s.dialogue ? s.dialogue.text.slice(0, 42) : null, high: s.high, yaw: Number(s.yaw.toFixed(2)),
  }));
  if (!noRender) await page.screenshot({path: `art/scratch/story-${name}.jpg`, quality: 91});
}
async function hold(wanted, held) {
  for (const code of wanted) if (!held.has(code)) { await page.keyboard.down(code); held.add(code); }
  for (const code of [...held]) if (!wanted.has(code)) { await page.keyboard.up(code); held.delete(code); }
}
async function walkTo(tx, ty, {tolerance = 20, timeout = 60000} = {}) {
  const started = Date.now(), held = new Set(), startArea = (await stats()).area;
  try {
    for (;;) {
      const s = await stats();
      if (s.area !== startArea || s.dialogue || s.transition || s.battle) return s;
      const dx = tx - s.x, dy = ty - s.y;
      if (Math.hypot(dx, dy) <= tolerance) return s;
      if (Date.now() - started > timeout) throw new Error(`walk timeout toward ${tx},${ty} in ${s.area} at ${Math.round(s.x)},${Math.round(s.y)}`);
      const wanted = new Set();
      if (dx > 7) wanted.add('KeyD'); else if (dx < -7) wanted.add('KeyA');
      if (dy > 7) wanted.add('KeyS'); else if (dy < -7) wanted.add('KeyW');
      if (wanted.size === 0) wanted.add(Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'KeyD' : 'KeyA') : (dy >= 0 ? 'KeyS' : 'KeyW'));
      await hold(wanted, held);
      await page.waitForTimeout(35);
    }
  } finally {
    for (const code of held) await page.keyboard.up(code);
  }
}
async function nudge(code, ms = 80) {
  await page.keyboard.down(code); await page.waitForTimeout(ms);
  await page.keyboard.up(code); await page.waitForTimeout(70);
}
async function talkThrough(expected, max = 10) {
  await page.keyboard.press('f');
  await page.waitForFunction(text => window.__storyStats.dialogue?.text.includes(text), expected, {polling: 50, timeout: 8000});
  for (let i = 0; i < max && (await stats()).dialogue; i++) {
    await page.keyboard.press('f');
    await page.waitForTimeout(180);
  }
  assert.equal((await stats()).dialogue, null);
}

try {
  await page.goto(storyUrl('inspect'), {waitUntil: 'commit', timeout: 60000});
  await page.waitForFunction(() => window.__storyStats?.checkpoint === 'new-game', null, {polling: 100, timeout: 90000});
  const start = await stats();
  assert.equal(start.area, 'bedroom');
  assert.equal(start.objective.label, 'Kitchen Breakfast');
  assert.ok(Math.abs(start.x - 500) < 1 && Math.abs(start.y - 410) < 1);
  assert.equal(await page.evaluate(() => window.__story.checkpointId), 'new-game');
  await capture('bedroom');

  // Real keys: jump, overhead camera, orbit and reset.
  await page.keyboard.down('Space');
  await page.waitForFunction(() => window.__storyStats.jumpY > 0.25 && !window.__storyStats.grounded, null, {polling: 50, timeout: 5000});
  await page.keyboard.up('Space');
  await page.waitForFunction(() => window.__storyStats.grounded && window.__storyStats.jumpY === 0, null, {polling: 50, timeout: 8000});
  await page.keyboard.press('c');
  await page.waitForFunction(() => window.__storyStats.high === true, null, {polling: 50, timeout: 8000});
  await capture('bedroom-high');
  await page.keyboard.press('c');
  await page.waitForFunction(() => window.__storyStats.high === false, null, {polling: 50, timeout: 8000});
  await page.keyboard.press('r');
  await page.waitForFunction(() => Math.abs(window.__storyStats.x - 500) < 2 && window.__storyStats.high === false, null, {polling: 50, timeout: 8000});
  await page.waitForTimeout(200);

  // Bedroom window: real Ink dialogue with a choice.
  await walkTo(617, 415, {tolerance: 16});
  if ((await stats()).prompt?.id !== 'window') {
    await page.keyboard.down('KeyW');
    try { await page.waitForFunction(() => window.__storyStats.prompt?.id === 'window' || window.__storyStats.dialogue !== null, null, {polling: 20, timeout: 6000}); }
    finally { await page.keyboard.up('KeyW'); await page.waitForTimeout(80); }
  }
  await page.waitForFunction(() => window.__storyStats.prompt?.id === 'window', null, {polling: 50, timeout: 8000});
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__storyStats.dialogue?.text.includes('Morning sun'), null, {polling: 50, timeout: 8000});
  assert.equal((await stats()).dialogue.speaker, 'Fae');
  await capture('window-dialogue');
  for (let i = 0; i < 10 && (await stats()).dialogue; i++) {
    await page.keyboard.press('f');
    await page.waitForTimeout(180);
  }
  assert.equal((await stats()).dialogue, null);

  // Bedroom hall door -> real kitchen area.
  await walkTo(525, 325, {tolerance: 18});
  for (let i = 0; i < 5; i++) {
    const s = await stats();
    if (s.transition || s.area === 'kitchen') break;
    await nudge('KeyW');
  }
  await page.waitForFunction(() => window.__storyStats.area === 'kitchen' && window.__storyStats.transition === null, null, {polling: 50, timeout: 12000});
  assert.equal((await stats()).objective.label, 'Kitchen Breakfast');
  await capture('kitchen');

  // Mom's breakfast line updates the real objective. Hold north until her prompt
  // appears; her real solid footprint stops Fae safely under it.
  await page.keyboard.down('KeyW');
  try { await page.waitForFunction(() => window.__storyStats.prompt?.id === 'npc:mom' || window.__storyStats.dialogue !== null, null, {polling: 20, timeout: 12000}); }
  finally { await page.keyboard.up('KeyW'); await page.waitForTimeout(80); }
  await page.waitForFunction(() => window.__storyStats.prompt?.id === 'npc:mom', null, {polling: 50, timeout: 8000});
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__storyStats.dialogue?.text.includes('Blueberry pancakes'), null, {polling: 50, timeout: 8000});
  assert.equal((await stats()).dialogue.speaker, 'Mom');
  await capture('mom-dialogue');
  for (let i = 0; i < 10 && (await stats()).dialogue; i++) {
    await page.keyboard.press('f');
    await page.waitForTimeout(180);
  }
  assert.equal((await stats()).objective.label, 'Town Plaza Fountain');

  // Kitchen front door -> real plaza.
  for (const [x, y] of [[650, 555], [720, 520], [900, 520]]) await walkTo(x, y, {tolerance: 22});
  await walkTo(1050, 555, {tolerance: 11});
  for (let i = 0; i < 6; i++) {
    const s = await stats();
    if (s.transition || s.area === 'plaza') break;
    await nudge('KeyD');
  }
  await page.waitForFunction(() => window.__storyStats.area === 'plaza' && window.__storyStats.transition === null, null, {polling: 50, timeout: 12000});
  assert.equal((await stats()).objective.label, 'Town Plaza Fountain');
  await capture('plaza-arrival');
  assert.equal((await stats()).frog?.mood, 'chaos');

  // Follow the real objective into the Fountain Frog; core starts the battle.
  for (const [x, y] of [[470, 640], [520, 770], [680, 800], [850, 830], [980, 825]]) {
    await walkTo(x, y, {tolerance: 20});
    if ((await stats()).battle) break;
  }
  await page.waitForFunction(() => window.__storyStats.battle === true, null, {polling: 50, timeout: 10000});
  assert.equal(await page.locator('#card').isVisible(), false);
  assert.equal(await page.locator('#battlePanel').isVisible(), true);
  assert.equal((await stats()).frog?.visible, true, 'Fizzy Frog is present during battle');
  await capture('encounter');

  const initial = (await stats()).action;
  await page.keyboard.down('j');
  await nudge('a', 200);
  assert.ok((await stats()).action.x < initial.x);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__storyStats.jumpY > .1);
  await page.waitForFunction(() => window.__storyStats.action?.charge >= 1, null, {timeout:45000});
  assert.ok((await stats()).action.shots > 1);
  await page.keyboard.press('k');
  await page.waitForFunction(() => window.__storyStats.action?.specials > 0);
  await capture('chorus');
  await page.waitForFunction(() => !window.__storyStats.battle, null, {timeout:90000});
  await page.keyboard.up('j');
  assert.equal((await stats()).battle, false, 'the real Fountain Frog battle should finish');
  await page.waitForFunction(() => window.__storyStats.battle === false && window.__storyStats.transition === null, null, {polling: 50, timeout: 12000});
  assert.equal(await page.locator('#battlePanel').isVisible(), false);
  assert.equal((await stats()).critters['fountain-frog'], 'calm');
  assert.equal((await stats()).frog?.visible, true, 'Fountain Frog stays in the plaza');
  assert.equal((await stats()).frog?.mood, 'calm');
  await capture('frog-soothed');
  console.log('frog battle resolved; objective:', (await stats()).objective.label);

  // Continue the real objective from the plaza into School Hallway.
  for (const [x, y] of [[900, 875], [600, 880], [520, 940], [360, 1000], [300, 1024]]) {
    const s = await walkTo(x, y, {tolerance: 20});
    if (s.area === 'school' || s.transition) break;
  }
  await page.waitForFunction(() => window.__storyStats.area === 'school' && window.__storyStats.transition === null, null, {polling: 50, timeout: 15000});
  assert.equal((await stats()).area, 'school');
  assert.equal(await page.locator('#card').isVisible(), false);
  await capture('school-arrival');
  console.log('school arrival passed; objective:', (await stats()).objective.label);

  await page.keyboard.press('r');
  await page.waitForFunction(() => window.__storyStats.area === 'bedroom' && Math.abs(window.__storyStats.x - 500) < 2, null, {polling: 50, timeout: 8000});
  assert.equal(await page.locator('#card').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('opening route passed');
} catch (error) {
  console.error('Last state:', await stats().catch(() => null), errors);
  throw error;
} finally {
  await browser.close();
}
