import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const url = new URL('/roam.html?inspect', process.argv[2] ?? process.env.BASE_URL ?? 'http://127.0.0.1:5198');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 720, height: 405 } });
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

function assertCombatStats(s) {
  assert.equal(typeof s.y, 'number', 'Stats y');
  assert.equal(typeof s.grounded, 'boolean', 'Stats grounded');
  assert.equal(typeof s.charge, 'number', 'Stats charge');
  assert.ok(s.charge >= 0 && s.charge <= 2, `Charge ${s.charge}`);
  assert.equal(typeof s.calm, 'number', 'Stats calm');
  assert.ok(s.calm >= 0 && s.calm <= 100, `Calm ${s.calm}`);
  assert.ok(Number.isFinite(s.shots) && s.shots >= 0, `Shots ${s.shots}`);
  assert.ok(Number.isFinite(s.specials) && s.specials >= 0, `Specials ${s.specials}`);
  assert.ok(Number.isFinite(s.hitsTaken) && s.hitsTaken >= 0, `Hits taken ${s.hitsTaken}`);
  assert.equal(typeof s.specialPose, 'number', 'Stats specialPose');
  assert.ok(s.specialPose >= 0 && s.specialPose <= 1, `Special pose ${s.specialPose}`);
}

// Hold a real key across two frames so both keydown and per-frame readers see it.
async function pressKey(code) {
  await page.keyboard.down(code);
  try {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  } finally {
    await page.keyboard.up(code);
  }
}

// Walk with real keys in a closed loop, stopping short of the target and
// correcting any overrun from the keyboard round trip.
async function walk(axis, target) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const delta = target - (await stats())[axis];
    if (Math.abs(delta) <= 0.12) return;
    const forward = Math.sign(delta);
    const code = axis === 'x'
      ? (forward > 0 ? 'KeyD' : 'KeyA')
      : (forward > 0 ? 'KeyS' : 'KeyW');
    const sprint = Math.abs(delta) > 1.6;
    const margin = sprint ? 0.6 : 0.06;
    if (sprint) await page.keyboard.down('ShiftLeft');
    await page.keyboard.down(code);
    try {
      await page.waitForFunction(({ axis, target, forward, margin }) =>
        (target - window.roamStats[axis]) * forward <= margin,
        { axis, target, forward, margin },
        { timeout: 30000 });
    } finally {
      await page.keyboard.up(code);
      if (sprint) await page.keyboard.up('ShiftLeft');
    }
  }
  assert.ok(Math.abs((await stats())[axis] - target) < 0.4, `Walking to ${axis}=${target}`);
}
const x = target => walk('x', target);
const z = target => walk('z', target);

async function interact(name, phase, notes) {
  await page.locator('#prompt').waitFor({ state: 'visible' });
  assert.ok((await page.locator('#action').innerText()).includes(name), `Expected ${name}`);
  await pressKey('KeyF');
  await page.waitForFunction(([phase, notes]) => window.roamStats.phase === phase &&
    window.roamStats.notes === notes, [phase, notes]);
}

try {
  await page.goto(url.href);
  await page.waitForFunction(() => window.roamStats?.phase === 'talk');
  await capture('plaza');

  // Space jumps and lands; F is the interaction key now.
  await page.keyboard.down('Space');
  try {
    await page.waitForFunction(() => {
      const s = window.roamStats;
      return !s.grounded && s.y > 0.1;
    }, null, { timeout: 5000 });
  } finally {
    await page.keyboard.up('Space');
  }
  const airborne = await stats();
  assert.equal(airborne.grounded, false);
  assert.ok(airborne.y > 0.1, `Jump height ${airborne.y}`);
  assert.equal(airborne.phase, 'talk');
  await capture('jump');
  await page.waitForFunction(() => window.roamStats.grounded && Math.abs(window.roamStats.y) < 0.01);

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
  const calmStart = await stats();
  assert.equal(calmStart.phase, 'calm');
  assertCombatStats(calmStart);

  // Hold J while moving, then spend two charges on K while J stays held.
  await page.keyboard.down('KeyJ');
  try {
    const beforeMove = await stats();
    await page.keyboard.down('KeyD');
    try {
      await page.waitForFunction(({ x, shots }) =>
        window.roamStats.shots > shots && window.roamStats.x > x + 0.2,
        { x: beforeMove.x, shots: beforeMove.shots },
        { timeout: 20000 });
      await capture('fight');
      assertCombatStats(await stats());
    } finally {
      await page.keyboard.up('KeyD');
    }

    await page.keyboard.down('KeyA');
    try {
      await page.waitForFunction(targetX => window.roamStats.x <= targetX,
        beforeMove.x, { timeout: 10000 });
    } finally {
      await page.keyboard.up('KeyA');
    }

    for (let specials = 1; specials <= 2; specials++) {
      await page.waitForFunction(() => window.roamStats.charge >= 1, null, { timeout: 30000 });
      const ready = await stats();
      assert.ok(ready.charge >= 1 && ready.charge <= 2, `Charge before special ${ready.charge}`);
      assertCombatStats(ready);
      const target = ready.specials + 1;
      await page.keyboard.down('KeyK');
      try {
        await page.waitForFunction(target => {
          const s = window.roamStats;
          return s.specials >= target && s.specialPose > 0.15 && s.specialPose <= 1;
        }, target, { timeout: 10000 });
        if (specials === 1) await capture('special');
        const after = await stats();
        assert.ok(after.specials >= target, `Special ${target} fired`);
        assertCombatStats(after);
      } finally {
        await page.keyboard.up('KeyK');
      }
    }

    await page.waitForFunction(() => window.roamStats.phase === 'home', null, { timeout: 30000 });
  } finally {
    await page.keyboard.up('KeyJ');
  }

  const home = await stats();
  assert.equal(home.phase, 'home');
  assert.ok(home.specials >= calmStart.specials + 2, `Specials ${home.specials}`);
  assert.ok(home.shots > calmStart.shots, `Shots ${home.shots}`);
  assert.ok(home.calm > calmStart.calm, `Calm ${calmStart.calm} -> ${home.calm}`);
  assertCombatStats(home);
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
