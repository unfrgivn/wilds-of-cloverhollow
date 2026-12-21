import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const url = new URL('/roam.html?inspect', process.argv[2] ?? process.env.BASE_URL ?? 'http://127.0.0.1:5173');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
  if (message.type() === 'error') console.error(message.text());
});
const stats = () => page.evaluate(() => window.roamStats);
async function capture(name) {
  console.log(name, JSON.stringify(await stats()));
  await page.screenshot({ path: `art/scratch/quest-${name}.jpg`, quality: 90 });
}

// Release on the crossing frame, before a slow browser round trip can overshoot.
async function walk(axis, target) {
  const delta = target - (await stats())[axis];
  if (Math.abs(delta) < 0.2) return;
  const code = axis === 'x' ? (delta > 0 ? 'KeyD' : 'KeyA') : (delta > 0 ? 'KeyS' : 'KeyW');
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down(code);
  try {
    await page.waitForFunction(({ axis, target, delta, code }) => {
      if ((target - window.roamStats[axis]) * Math.sign(delta) > 0.18) return false;
      window.dispatchEvent(new KeyboardEvent('keyup', { code }));
      return true;
    }, { axis, target, delta, code }, { timeout: 60000 });
  } finally {
    await page.keyboard.up(code);
    await page.keyboard.up('ShiftLeft');
  }
  assert.ok(Math.abs((await stats())[axis] - target) < 0.4, `Walking to ${axis}=${target}`);
}
const x = target => walk('x', target);
const z = target => walk('z', target);

async function interact(name, phase, notes) {
  await page.locator('#prompt').waitFor({ state: 'visible' });
  assert.ok((await page.locator('#action').innerText()).includes(name), `Expected ${name}`);
  await page.keyboard.press('Space');
  await page.waitForFunction(([phase, notes]) => window.roamStats.phase === phase &&
    window.roamStats.notes === notes, [phase, notes]);
}

async function beat(hit) {
  // Read and strike on the same animation frame, without changing the game clock.
  const sample = await page.waitForFunction(hit => {
    const { needle } = window.roamStats;
    if (hit ? Math.abs(needle - 0.5) > 0.08 : needle < 0.9) return false;
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' }));
    }
    return needle;
  }, hit);
  console.log(hit ? 'hit' : 'miss', await sample.jsonValue());
}

try {
  await page.goto(url.href);
  await page.waitForFunction(() => window.roamStats?.phase === 'talk');
  await capture('plaza');
  await page.keyboard.press('c');
  await page.waitForFunction(() => window.roamStats.blend > 0.98);
  await capture('high');
  await page.keyboard.press('c');
  await page.waitForFunction(() => window.roamStats.blend < 0.02);

  await z(3.2);
  await interact('Fountain Frog', 'bells', 0);
  await capture('frog');
  await x(-3.2);
  await z(-4);
  await x(0);
  await z(-17);
  assert.equal(await page.locator('#area').innerText(), 'Clover Crossing');
  await capture('bridge');
  await z(-29);
  assert.equal(await page.locator('#area').innerText(), 'Meadow Park');
  await capture('meadow');

  await x(4.5);
  await z(-33);
  await interact('Sun bell', 'bells', 0);
  await page.waitForFunction(() => document.querySelector('#voice').textContent.includes('Start with Rose'));
  await capture('wrong');
  await x(-5.5);
  await interact('Rose bell', 'bells', 1);
  await capture('rose');
  await x(4.5);
  await interact('Sun bell', 'bells', 2);
  await x(-1.5);
  await z(-40);
  await interact('Sky bell', 'meet', 3);
  await capture('sky');

  await x(2);
  await z(-42);
  await interact('Raccoon', 'calm', 3);
  await capture('raccoon');
  await beat(false);
  await page.waitForFunction(() => document.querySelector('#voice').textContent.includes('green part'));
  assert.equal((await stats()).hits, 0);
  await capture('miss');
  for (let hits = 1; hits <= 3; hits++) {
    await beat(true);
    await page.waitForFunction(hits => window.roamStats.hits === hits, hits);
  }
  assert.equal((await stats()).phase, 'home');
  await capture('home');
  await x(0);
  await z(-3.5);
  await interact('Fountain Frog', 'done', 3);
  assert.match(await page.locator('#goal').innerText(), /Star Gem earned/);
  await capture('done');
  assert.deepEqual(errors, []);
} catch (error) {
  console.error('Last state:', await stats().catch(() => null), errors);
  throw error;
} finally {
  await browser.close();
}
