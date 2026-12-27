// Pays for and plays every minigame with real keys on story.html, then walks away.
//   node arcade-check.mjs [base]
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from '@playwright/test';

const base = process.argv[2] ?? 'http://127.0.0.1:5198';
const browser = await chromium.launch({channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']});
const context = await browser.newContext({viewport: {width: 1280, height: 720}});
await context.routeWebSocket(/.*/, () => {});
const page = await context.newPage(), errors = [];
page.on('pageerror', error => errors.push(error.stack ?? error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
const read = () => page.evaluate(() => { const {x, y, arcade, coins, prompt, dialogue} = window.__storyStats; return {x, y, arcade, coins, prompt, dialogue}; });
const press = async (key, hold = 60, wait = 120) => { await page.keyboard.down(key); await page.waitForTimeout(hold); await page.keyboard.up(key); await page.waitForTimeout(wait); };
const shown = () => page.evaluate(() => [...document.querySelectorAll('[role=dialog][aria-modal=true]')].some(el => el.checkVisibility() && el.getBoundingClientRect().width > 400));
async function until(name, test, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(80)) if (await test()) return;
  assert.fail(`${name}: ${JSON.stringify(await read())}`);
}
async function free(name) {
  await until(`${name} still open after Escape`, async () => (await read()).arcade === null, 3000);
  const from = await read(); await press('s', 400);
  const to = await read(); assert(Math.hypot(to.x - from.x, to.y - from.y) > 20, `${name}: Fae cannot walk after leaving`);
}
async function open(checkpoint) {
  await page.goto(`${base}/story.html?checkpoint=${checkpoint}`);
  await page.waitForFunction(() => window.__storyStats, null, {timeout: 60000}); await page.waitForTimeout(600);
}

const {interactables} = JSON.parse(readFileSync(new URL('./content/areas/arcade.json', import.meta.url)));
for (const [id, game] of [['claw-machine', 'claw'], ['skee-ball', 'skee'], ['boop-a-mole', 'mole'], ['comet-cruise', 'comet']]) {
  const {point} = interactables.find(item => item.id === id);
  await open('arcade');
  for (let i = 0; i < 120 && (await read()).prompt?.id !== id; i++) {
    const s = await read(), dx = point.x - s.x, dy = point.y - s.y;
    await press((i % 5 === 4) !== (Math.abs(dx) > Math.abs(dy)) ? (dx > 0 ? 'd' : 'a') : (dy > 0 ? 's' : 'w'), 80, 40);
  }
  const {coins} = await read();
  for (let i = 0; i < 10 && !(await read()).arcade; i++) await press('KeyF', 60, 350);
  assert.equal((await read()).arcade?.game, game, `${id} did not open`);
  assert.equal((await read()).coins, coins - 2);
  await until(`${game} is never drawn`, shown); await press('KeyF', 500); await press('ArrowRight');
  await page.screenshot({path: `art/scratch/game-${game}.jpg`, type: 'jpeg', quality: 88});
  assert((await read()).arcade, `${game} closed by itself`);
  await press('Escape'); await free(game); console.log(`${game}: paid, drawn, played, left`);
}
for (const [checkpoint, id] of [['clubhouse', 'cook-nuggets'], ['clubhouse', 'cook-mac'], ['bay', 'fish'], ['hills', 'taco']]) {
  await open(checkpoint); await page.evaluate(game => window.__story.play(game), id);
  await until(`${id} is never drawn`, shown); await press('KeyF', 400);
  await page.screenshot({path: `art/scratch/game-${id}.jpg`, type: 'jpeg', quality: 88});
  await press('Escape'); await free(id); console.log(`${id}: drawn, played, left`);
}
// The button on screen leaves too, and a whole round pays out and closes.
await open('arcade'); await page.evaluate(() => window.__story.play('mole')); await until('mole drawn', shown);
await page.locator('.arcade-leave').click(); await free('mole by button');
await page.evaluate(() => window.__story.play('mole')); await until('mole result', async () => (await read()).arcade?.phase === 'result', 90000);
for (let i = 0; i < 6 && (await read()).arcade; i++) await press('KeyF', 60, 300);
await free('mole to the end'); console.log('mole: whole round, result, closed');
assert.deepEqual(errors, []);
await browser.close();
