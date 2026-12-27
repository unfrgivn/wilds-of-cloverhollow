import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function tapKey(page: Page, key: string, waitAfter = 2): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  if (waitAfter > 0) await step(page, waitAfter);
}

async function walkTo(page: Page, tx: number, ty: number): Promise<void> {
  for (let iter = 0; iter < 120; iter += 1) {
    const state = await readState(page);
    if (state.transition !== null || state.playground?.active !== undefined) return;
    const dx = tx - state.player.x;
    const dy = ty - state.player.y;
    if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;

    const keys: string[] = [];
    if (Math.abs(dx) > 8) keys.push(dx > 0 ? "ArrowRight" : "ArrowLeft");
    if (Math.abs(dy) > 8) keys.push(dy > 0 ? "ArrowDown" : "ArrowUp");
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const ticks = Math.max(1, Math.min(18, Math.floor(dist / 4)));

    for (const key of keys) await page.keyboard.down(key);
    await step(page, ticks);
    for (const key of keys) await page.keyboard.up(key);
  }
}

async function expectNoOverlap(a: Locator, b: Locator, label: string): Promise<void> {
  const boxA = await a.boundingBox();
  const boxB = await b.boundingBox();
  if (boxA === null || boxB === null) {
    throw new Error(`Expected bounding boxes for ${label}`);
  }
  const overlaps =
    boxA.x < boxB.x + boxB.width - 0.5 &&
    boxA.x + boxA.width > boxB.x + 0.5 &&
    boxA.y < boxB.y + boxB.height - 0.5 &&
    boxA.y + boxA.height > boxB.y + 0.5;
  expect(overlaps, `${label} must not overlap`).toBe(false);
}

async function expectInsideViewport(page: Page, locator: Locator, label: string): Promise<void> {
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  if (box === null || viewport === null) {
    throw new Error(`Expected bounding box and viewport for ${label}`);
  }
  expect(box.x, `${label} left inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${label} top inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${label} right inside viewport`).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height, `${label} bottom inside viewport`).toBeLessThanOrEqual(
    viewport.height,
  );
}

async function seedCavernHeartAfterStag(page: Page): Promise<void> {
  const ok = await page.evaluate(async () => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    const vars = inkObj.variablesState;
    for (const [k, v] of Object.entries({
      has_lantern: true,
      has_lasso: true,
      has_flute: true,
      sue_joined: true,
      jordan_joined: true,
      cavern_bridge_lit: true,
      cavern_mirrors_solved: true,
      cavern_resonance_solved: true,
      cavern_deep_cleared: true,
      prism_tuning_fork: false,
    })) {
      vars[k] = v;
    }
    st.ink = JSON.stringify(inkObj);
    st.area = "cavern-heart";
    st.player = { x: 730, y: 465 };
    st.facing = "left";
    st.wild = [];
    if (isObj(st.critters)) {
      st.critters["quartz-guardian"] = "calm";
    }
    const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
      id,
      xp: 360,
      x: 730 + dx,
      y: 465 + dy,
      facing: "left",
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    st.party = [
      makeFriend("maddie", 38, 12),
      makeFriend("sue", 78, 22),
      makeFriend("jordan", 118, 32),
    ];
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  });
  expect(ok).toBe(true);
  await step(page, 12);
}

async function dismissDialogue(page: Page): Promise<void> {
  for (let i = 0; i < 16; i += 1) {
    const st = await readState(page);
    if (st.dialogue === null) return;
    await page.keyboard.down("Enter");
    await step(page, 2);
    await page.keyboard.up("Enter");
    await step(page, 4);
  }
}

async function finishTransition(page: Page): Promise<void> {
  for (let i = 0; i < 45; i += 1) {
    const st = await readState(page);
    if (st.transition === null) break;
    await step(page, 2);
  }
  await step(page, 3);
}

async function seedCavernResonance(
  page: Page,
  options: { x: number; y: number; facing: "up" | "down" | "left" | "right" },
): Promise<void> {
  const ok = await page.evaluate(async (opts) => {
    const isObj = (v: unknown): v is Record<string, unknown> =>
      typeof v === "object" && v !== null && !Array.isArray(v);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return false;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return false;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return false;
    const st = payload.state;
    if (typeof st.ink !== "string") return false;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
    const vars = inkObj.variablesState;
    vars.has_lantern = true;
    vars.has_lasso = false;
    vars.has_flute = true;
    vars.sue_joined = true;
    vars.jordan_joined = true;
    vars.cavern_bridge_lit = true;
    vars.cavern_mirrors_solved = true;
    vars.cavern_resonance_solved = false;
    st.ink = JSON.stringify(inkObj);
    st.area = "cavern-resonance";
    st.player = { x: opts.x, y: opts.y };
    st.facing = opts.facing;
    st.wild = [];
    const makeFriend = (id: string, dx: number): Record<string, unknown> => ({
      id,
      xp: 360,
      x: opts.x + dx,
      y: opts.y,
      facing: opts.facing,
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    st.party = [makeFriend("maddie", -24), makeFriend("sue", -48), makeFriend("jordan", -72)];
    st.puzzles = {};
    delete st.puzzleArea;
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, options);
  expect(ok).toBe(true);
  await step(page, 4);
}

async function waitForBoulderStop(
  page: Page,
  boulderId: string,
): Promise<{ x: number; y: number }> {
  for (let i = 0; i < 60; i += 1) {
    const st = await readState(page);
    const live = st.puzzleArea?.pushables?.[boulderId];
    if (live !== undefined && live.sliding === undefined) return { x: live.x, y: live.y };
    await step(page, 4);
  }
  const finalState = await readState(page);
  const live = finalState.puzzleArea?.pushables?.[boulderId];
  return live === undefined ? { x: 0, y: 0 } : { x: live.x, y: live.y };
}

test.describe("Overworld Tools, Puzzles, Playground, and Wayfinder", () => {
  test("Lantern, Lasso, and Flute solve Misty Path seal ritual and touch omits Dash", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 874, height: 402 });
    await page.goto("./classic.html?touch=1");
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "mist");

    await expect(page.locator(".touch-dash")).toHaveCount(0);
    const lassoBtn = page.locator(".touch-lasso");
    await expect(lassoBtn).toBeVisible();
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-loop")).toHaveCount(1);
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-knot")).toHaveCount(1);
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-tail")).toHaveCount(1);
    await expect(lassoBtn.locator("svg.lasso-icon .lasso-icon-star")).toHaveCount(1);

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "mist");

    const beforeInfo = await renderInfo(page);
    expect(beforeInfo.props.find((prop) => prop.id === "seal-open")?.hidden).toBe(true);

    // Beat 1: Blacklight Lantern reveals and crosses the mist stepping stones.
    await walk(page, "x", 320);
    await walk(page, "y", 575);
    await tapKey(page, "l", 2);
    await walk(page, "x", 600);
    expect((await readState(page)).puzzles?.["mist-lantern-ritual"]).toBe(true);
    await tapKey(page, "l", 2);

    // Beat 2: Rainbow Lasso latches onto the gully post to extend the rope bridge.
    await walk(page, "x", 765);
    await walk(page, "y", 580);
    await tapKey(page, "ArrowRight", 1);
    await page.keyboard.down("r");
    await step(page, 1);
    await page.keyboard.up("r");
    let sawLasso = false;
    for (let tick = 0; tick < 14; tick += 1) {
      await step(page, 1);
      if ((await renderInfo(page)).puzzles.lassoActive) sawLasso = true;
    }
    expect(sawLasso).toBe(true);
    expect((await readState(page)).puzzles?.["mist-lasso-ritual"]).toBe(true);

    // Beat 3: Flute wheel chimes Up-Right-Left at the shrine to unseal the forest gate.
    await walk(page, "x", 1235);
    await walk(page, "y", 535);
    await tapKey(page, "f", 2);
    expect((await renderInfo(page)).puzzles.fluteWheelOpen).toBe(true);
    await expect(page.locator(".flute-wheel")).toBeVisible();
    await tapKey(page, "ArrowUp", 2);
    await tapKey(page, "ArrowRight", 2);
    await tapKey(page, "ArrowLeft", 28);

    const afterState = await readState(page);
    const afterInfo = await renderInfo(page);
    expect(afterState.puzzles?.["mist-flute-ritual"]).toBe(true);
    expect(afterState.puzzles?.["mist-forest-seal"]).toBe(true);
    expect(afterInfo.props.find((prop) => prop.id === "rope-bridge")?.state).toBe("across");
    expect(afterInfo.props.find((prop) => prop.id === "seal-open")?.state).toBe("open");
    expect(afterInfo.props.find((prop) => prop.id === "seal-open")?.hidden).toBe(false);
  });

  test("Playground swing, companion seesaw, slide, and sandbox play with real keys", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "playground");

    // Swing: mount, pump rhythmically, dismount.
    await walkTo(page, 620, 620);
    await walkTo(page, 535, 472);
    const swingPrompt = (await renderInfo(page)).prompt;
    expect(swingPrompt.visible).toBe(true);
    expect(swingPrompt.label).toBe("SWING");

    await tapKey(page, "z", 12);
    expect((await renderInfo(page)).playground.activeKind).toBe("swing");
    await tapKey(page, "z", 8);
    await tapKey(page, "ArrowUp", 6);
    expect((await renderInfo(page)).playground.pumps).toBeGreaterThanOrEqual(2);
    await tapKey(page, "x", 4);
    expect((await renderInfo(page)).playground.activeKind).toBeNull();

    // Seesaw: step onto the left plank with a companion, bounce, dismount.
    await walkTo(page, 898, 440);
    await page.keyboard.down("ArrowRight");
    await step(page, 18);
    await page.keyboard.up("ArrowRight");
    await step(page, 18);
    const onSeesaw = await renderInfo(page);
    expect(onSeesaw.playground.activeKind).toBe("seesaw");
    expect(onSeesaw.playground.partnerId).toBeTruthy();
    await tapKey(page, "z", 10);
    expect((await renderInfo(page)).playground.bounces).toBeGreaterThanOrEqual(1);
    await tapKey(page, "x", 4);
    expect((await renderInfo(page)).playground.activeKind).toBeNull();

    // Slide and sandbox dig.
    await walkTo(page, 470, 660);
    expect((await renderInfo(page)).prompt.label).toBe("SLIDE");
    await tapKey(page, "z", 64);
    expect((await renderInfo(page)).playground.activeKind).toBeNull();

    await walkTo(page, 1015, 662);
    const coinsBefore = (await readState(page)).coins;
    expect((await renderInfo(page)).prompt.label).toBe("DIG");
    await tapKey(page, "z", 40);
    expect((await readState(page)).coins).toBeGreaterThan(coinsBefore);
  });

  test("KeyH Ask Maddie story hint and Guiding Golden Butterfly respect toggles", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "new-game");

    const hint = page.locator(".maddie-hint");
    await expect(hint).toBeHidden();
    expect((await renderInfo(page)).wayfinder).toBeNull();

    await step(page, 1);
    const idleHash = await readHash(page);

    await resetPaused(page, "new-game");
    await page.keyboard.press("KeyH");
    await step(page, 1);

    await expect(hint).toBeVisible();
    await expect(hint).toHaveAttribute("role", "status");
    await expect(hint).toHaveAttribute("aria-live", "polite");
    await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
    await expect(hint.locator(".maddie-hint-chapter")).toHaveText("Act 1");
    await expect(hint.locator(".maddie-hint-text")).toContainText("kitchen");
    await expect(hint.locator(".maddie-hint-where .maddie-hint-tag")).toHaveText("WHERE");
    await expect(hint.locator(".maddie-hint-where .maddie-hint-detail")).toContainText(
      "Head to Kitchen",
    );
    await expect(hint.locator(".maddie-hint-try .maddie-hint-tag")).toHaveText("TRY");
    await expect(hint.locator(".maddie-hint-try .maddie-hint-detail")).toContainText(
      /Mom|breakfast/i,
    );
    await expect(hint.locator("svg text")).toHaveCount(0);

    const bedroomInfo = await renderInfo(page);
    expect(bedroomInfo.wayfinder?.active).toBe(true);
    expect(bedroomInfo.wayfinder?.area).toBe("bedroom");
    expect(bedroomInfo.wayfinder?.targetArea).toBe("kitchen");
    expect(bedroomInfo.wayfinder?.reducedMotion).toBe(false);
    expect(await readHash(page)).toBe(idleHash);
    await expectInsideViewport(page, hint, "desktop bedroom hint");
    await expectNoOverlap(hint, page.locator(".overworld-vitals"), "desktop hint/vitals");

    // Plaza objective via Key Hints paw-compass pill.
    await resetPaused(page, "plaza");
    await expect(hint).toBeHidden();
    await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(true));
    await step(page, 1);
    const askPill = page.locator('.hud-hints [data-hint="ask-maddie"]');
    await expect(askPill).toBeVisible();
    await expect(askPill.locator(".hud-hint-key")).toHaveText("H");
    await askPill.click();
    await step(page, 1);
    await expect(hint).toBeVisible();
    await expect(hint.locator(".maddie-hint-text")).toContainText("fountain");
    expect((await renderInfo(page)).wayfinder?.targetArea).toBe("plaza");

    // Toggle Guiding Butterfly OFF in Journal OPTIONS and confirm reload persistence.
    await page.keyboard.press("j");
    await step(page, 2);
    await expect(hint).toBeHidden();
    await page.locator(".journal-options-tab").click();
    await expect(page.locator(".journal-book")).toHaveAttribute("data-journal-page", "options");
    const wayfinderBtn = page.locator(".journal-option-wayfinder");
    await expect(wayfinderBtn).toHaveText("on");
    await wayfinderBtn.click();
    await expect(wayfinderBtn).toHaveText("off");
    await expect(page.locator("html")).toHaveAttribute("data-wayfinder", "off");

    await page.reload();
    await page.waitForFunction(() => Boolean(window.__cloverhollow));
    await resetPaused(page, "new-game");
    await expect(page.locator("html")).toHaveAttribute("data-wayfinder", "off");
    await page.keyboard.press("KeyH");
    await step(page, 1);
    await expect(hint).toBeHidden();
    expect((await renderInfo(page)).wayfinder).toBeNull();

    // Re-enable wayfinder + Reduced Motion -> stationary golden beacon.
    await page.keyboard.press("j");
    await step(page, 2);
    await page.locator(".journal-options-tab").click();
    await page.locator(".journal-option-wayfinder").click();
    await page.locator(".journal-option-reduced-motion").click();
    await page.keyboard.press("Escape");
    await step(page, 2);

    await page.keyboard.press("KeyH");
    await step(page, 1);
    const reducedA = await renderInfo(page);
    expect(reducedA.wayfinder?.active).toBe(true);
    expect(reducedA.wayfinder?.reducedMotion).toBe(true);
    const posA = { x: reducedA.wayfinder?.x ?? 0, y: reducedA.wayfinder?.y ?? 0 };
    await page.waitForTimeout(300);
    await step(page, 1);
    const reducedB = await renderInfo(page);
    expect(reducedB.wayfinder?.x).toBeCloseTo(posA.x, 3);
    expect(reducedB.wayfinder?.y).toBeCloseTo(posA.y, 3);

    await page.evaluate(() => {
      window.__cloverhollow?.settings.setReducedMotion(false);
      window.__cloverhollow?.settings.setKeyHints(false);
    });

    // Petting Maddie with Z/Enter stays a pure pet and never summons the hint/wayfinder.
    await resetPaused(page, "clubhouse");
    await page.keyboard.down("ArrowLeft");
    await step(page, 2);
    await page.keyboard.up("ArrowLeft");
    await step(page, 1);
    for (const key of ["z", "Enter"] as const) {
      await page.keyboard.down(key);
      await step(page, 1);
      await page.keyboard.up(key);
      await step(page, 4);
      const petInfo = await renderInfo(page);
      expect(petInfo.petting).toBe("maddie");
      expect(petInfo.wayfinder).toBeNull();
      await expect(hint).toBeHidden();
    }

    expect(pageErrors).toEqual([]);
  });

  test("phone landscape Ask Maddie paw-compass pill clears HUD and shows WHERE/TRY", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 874, height: 402 },
      hasTouch: true,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    try {
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        document.documentElement.style.setProperty("--safe-right", "62px");
        document.documentElement.style.setProperty("--safe-bottom", "21px");
        document.documentElement.style.setProperty("--safe-left", "62px");
        window.__cloverhollow?.settings.setKeyHints(true);
      });
      await step(page, 1);

      const touchPill = page.locator('.hud-wayfinder-touch[data-hint="ask-maddie-touch"]');
      await expect(touchPill).toBeVisible();
      const pillBox = await touchPill.boundingBox();
      if (pillBox === null) throw new Error("Expected touch paw-compass pill bounding box");
      expect(pillBox.width).toBeGreaterThanOrEqual(44);
      expect(pillBox.height).toBeGreaterThanOrEqual(44);
      await expectNoOverlap(touchPill, page.locator(".touch-menu"), "phone pill/menu");
      await expectNoOverlap(touchPill, page.locator(".overworld-vitals"), "phone pill/vitals");

      await touchPill.tap();
      await step(page, 1);

      const hint = page.locator(".maddie-hint");
      await expect(hint).toBeVisible();
      await expect(hint.locator(".maddie-hint-speaker")).toHaveText("MADDIE");
      await expect(hint.locator(".maddie-hint-where .maddie-hint-detail")).toContainText(
        "Right here in",
      );
      await expect(hint.locator(".maddie-hint-try .maddie-hint-detail")).toContainText(
        /Chaos Frog|fountain/i,
      );
      await expectInsideViewport(page, hint, "phone plaza hint");
      await expectNoOverlap(hint, page.locator(".overworld-vitals"), "phone hint/vitals");
      await expectNoOverlap(hint, page.locator(".touch-menu"), "phone hint/menu");
      await expectNoOverlap(hint, touchPill, "phone hint/paw-compass");

      await page.evaluate(() => window.__cloverhollow?.settings.setKeyHints(false));
      expect(pageErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test("Boss-room keepsake chest visuals and post-boss exit guards with real keys", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "cavern");
    await seedCavernHeartAfterStag(page);
    await step(page, 10);

    // Walk up to the chest and confirm the prompt shows OPEN when facing it.
    await walk(page, "x", 640);
    await walk(page, "y", 455);
    await page.keyboard.down("ArrowUp");
    await step(page, 2);
    await page.keyboard.up("ArrowUp");
    await step(page, 6);

    const readyInfo = await renderInfo(page);
    expect(readyInfo.area).toBe("cavern-heart");
    expect(readyInfo.prompt.visible).toBe(true);
    expect(readyInfo.prompt.label).toBe("OPEN");
    expect(readyInfo.drawOrder.some((entry) => entry.label === "boss-chest:0")).toBe(true);

    // Attempting to leave via the south door before opening the chest triggers the guard knot.
    await walk(page, "x", 770);
    await walk(page, "y", 890);
    const southGuard = await readState(page);
    expect(southGuard.area).toBe("cavern-heart");
    expect(southGuard.dialogue?.knot).toBe("cavern_heart_grab_keepsake");
    await dismissDialogue(page);

    // Attempting to leave via the northeast crystal warp also reminds Fae about the chest.
    await walk(page, "y", 440);
    await walk(page, "x", 1095);
    await walk(page, "y", 355);
    const warpGuard = await readState(page);
    expect(warpGuard.area).toBe("cavern-heart");
    expect(warpGuard.dialogue?.knot).toBe("cavern_warp_locked");
    expect(warpGuard.dialogue?.text).toContain("treasure chest");
    await dismissDialogue(page);

    // Walk back to the chest, press Enter to open it and claim the Prism Tuning Fork.
    await walk(page, "y", 440);
    await walk(page, "x", 640);
    await walk(page, "y", 455);
    await page.keyboard.down("ArrowUp");
    await step(page, 2);
    await page.keyboard.up("ArrowUp");
    await page.keyboard.down("Enter");
    await step(page, 2);
    await page.keyboard.up("Enter");
    await step(page, 4);
    const openState = await readState(page);
    expect(openState.dialogue?.knot).toBe("cavern_tuning_fork");
    await dismissDialogue(page);

    // Now the crystal warp unlocks and returns Fae cleanly to Crystal Cavern.
    await walk(page, "x", 1095);
    await walk(page, "y", 355);
    await finishTransition(page);
    const afterWarp = await readState(page);
    expect(afterWarp.area).toBe("cavern");
  });

  test("Pushable softlock recovery in cavern-resonance with real keys", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "cavern");

    // Position Fae directly above resonance-boulder-2 (home: 740, 965).
    await seedCavernResonance(page, { x: 740, y: 930, facing: "down" });
    expect((await readState(page)).area).toBe("cavern-resonance");

    // 1. Kick resonance-boulder-2 down to the bottom walkable edge (y ≈ 997).
    await page.keyboard.down("ArrowDown");
    await step(page, 6);
    await page.keyboard.up("ArrowDown");
    const afterDown = await waitForBoulderStop(page, "resonance-boulder-2");
    expect(afterDown.x).toBeCloseTo(740, 0);
    expect(afterDown.y).toBeGreaterThan(990);

    // Walk around to the left of the boulder and kick it right into the bottom-right corner.
    await walk(page, "x", 690);
    await walk(page, "y", 997);
    await page.keyboard.down("ArrowRight");
    await step(page, 8);
    await page.keyboard.up("ArrowRight");
    const trapped = await waitForBoulderStop(page, "resonance-boulder-2");
    expect(trapped.x).toBeGreaterThan(1235);
    expect(trapped.y).toBeGreaterThan(990);

    // 2. Walk beside the trapped boulder and verify the "Reset" prompt renders.
    await walk(page, "x", 1210);
    await step(page, 2);
    const promptInfo = await renderInfo(page);
    expect(promptInfo.prompt.visible).toBe(true);
    expect(promptInfo.prompt.label).toBe("RESET");
    const promptEl = page.locator(".sticker-prompt");
    await expect(promptEl).toBeVisible();
    await expect(promptEl).toContainText("RESET");

    // 3. Press real Enter to reset resonance-boulder-2 back to home (740, 965).
    await page.keyboard.down("Enter");
    await step(page, 2);
    await page.keyboard.up("Enter");
    await step(page, 2);
    const afterReset = await readState(page);
    expect(afterReset.puzzleArea?.pushables?.["resonance-boulder-2"]).toBeUndefined();

    // 4. Route above both boulders to the left of resonance-boulder-2, then kick it right
    //    so it slides cleanly onto resonance-flow-2 at (920, 965).
    await walk(page, "y", 850);
    await walk(page, "x", 690);
    await walk(page, "y", 965);
    await page.keyboard.down("ArrowRight");
    await step(page, 8);
    await page.keyboard.up("ArrowRight");
    const snapped = await waitForBoulderStop(page, "resonance-boulder-2");
    expect(snapped.x).toBe(920);
    expect(snapped.y).toBe(965);
  });

  test(
    "Harmony Flute Shrine Wheel exposes ARIA 1.2 role=progressbar & live melody progress pill",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // Desktop 1280x720: Starlight Island Seashell Shrine (Up -> Right -> Left)
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "island");
      await walkTo(page, 470, 560);
      await tapKey(page, "f", 2);

      const wheel = page.locator(".flute-wheel");
      const clue = wheel.locator(".flute-wheel-clue");
      const orbs = wheel.locator(".flute-wheel-orbs");
      const pill = wheel.locator(".flute-wheel-progress-pill");
      await expect(wheel).toBeVisible();
      await expect(wheel.locator('.flute-wheel-btn[data-note="up"]')).toHaveAttribute(
        "title",
        "Play Red (1 / ↑ / W)",
      );
      await expect(wheel.locator('.flute-wheel-btn[data-note="right"]')).toHaveAttribute(
        "title",
        "Play Yellow (2 / → / D)",
      );
      await expect(wheel.locator('.flute-wheel-btn[data-note="down"]')).toHaveAttribute(
        "title",
        "Play Green (3 / ↓ / S)",
      );
      await expect(wheel.locator('.flute-wheel-btn[data-note="left"]')).toHaveAttribute(
        "title",
        "Play Blue (4 / ← / A)",
      );
      await expect(clue).toHaveAttribute("title", /.+/);
      await expect(orbs).toHaveAttribute("role", "progressbar");
      await expect(orbs).toHaveAttribute("aria-valuemin", "0");
      await expect(orbs).toHaveAttribute("aria-valuemax", "3");
      await expect(orbs).toHaveAttribute("aria-valuenow", "0");
      await expect(orbs).toHaveAttribute(
        "title",
        "Harmony Flute melody progress: 0 of 3 notes played",
      );
      await expect(pill).toHaveText("♪ 0/3");

      // Play first matching note (Up / Red) -> live 1/3 update
      await tapKey(page, "ArrowUp", 2);
      await expect(orbs).toHaveAttribute("aria-valuenow", "1");
      await expect(orbs).toHaveAttribute("aria-valuetext", "♪ 1/3");
      await expect(orbs).toHaveAttribute(
        "title",
        "Harmony Flute melody progress: 1 of 3 notes played",
      );
      await expect(pill).toHaveText("♪ 1/3");
      await expectInsideViewport(page, wheel, "desktop flute wheel");

      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
        await page.waitForFunction(() => {
          const el = document.querySelector(".flute-wheel");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m540-flute-progress-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Complete melody -> golden Matched! pill & 3/3 progressbar
      await tapKey(page, "ArrowRight", 2);
      await tapKey(page, "ArrowLeft", 2);
      await expect(orbs).toHaveAttribute("aria-valuenow", "3");
      await expect(pill).toHaveText("♪ Matched!");
      await expect(pill).toHaveClass(/is-matched/);

      // Milestone 646: Solve Whispering Woods Resonance Bell from clear vantage (102 px away ->
      // inside 130 px flute radius, clear of 72 px PLAY prompt & companion overlap) and verify
      // solved-bell warm-gold double resonance halo + normal & Reduced-Motion solve burst!
      const seededWoods = await page.evaluate(async () => {
        const isObj = (v: unknown): v is Record<string, unknown> =>
          typeof v === "object" && v !== null && !Array.isArray(v);
        const raw = window.__cloverhollow?.save.exportBackup?.();
        if (typeof raw !== "string") return false;
        const env: unknown = JSON.parse(raw);
        if (!isObj(env) || typeof env.save !== "string") return false;
        const payload: unknown = JSON.parse(env.save);
        if (!isObj(payload) || !isObj(payload.state)) return false;
        const st = payload.state;
        st.area = "woods";
        st.player = { x: 440, y: 800 };
        st.facing = "left";
        st.wild = [];
        st.puzzles = {};
        delete st.puzzleArea;
        const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
          id, xp: 360, x: 440 + dx, y: 800 + dy, facing: "left",
          motion: { distance: 0, moving: false }, stillTicks: 0, trail: [],
        });
        st.party = [
          makeFriend("maddie", 40, 8),
          makeFriend("sue", 82, 16),
          makeFriend("jordan", 122, 10),
        ];
        const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
        return res === true;
      });
      expect(seededWoods).toBe(true);
      await step(page, 4);

      await tapKey(page, "f", 2);
      await expect(wheel).toBeVisible();
      await tapKey(page, "ArrowUp", 2);
      await tapKey(page, "ArrowDown", 2);
      await tapKey(page, "ArrowRight", 2);
      await expect(pill).toHaveText("♪ Matched!");
      await tapKey(page, "Escape", 2);
      await expect(wheel).toBeHidden();

      const solvedState = await readState(page);
      expect(solvedState.puzzles?.["woods-vine-harmony"]).toBe(true);
      expect(solvedState.puzzleArea?.solvedBells).toContain("woods-bell");
      expect(solvedState.puzzleArea?.lastSolved?.id).toBe("woods-vine-harmony");
      const solvedInfo = await renderInfo(page);
      expect(solvedInfo.puzzles.fluteWheelOpen).toBe(false);
      expect(solvedInfo.puzzles.solved).toContain("woods-vine-harmony");
      expect(solvedInfo.prompt.visible).toBe(false);

      await step(page, 8);
      try {
        await page.evaluate(() => window.__cloverhollow?.resume());
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m646-solved-flute-bell-halo-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }
        await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        expect((await renderInfo(page)).puzzles.solved).toContain("woods-vine-harmony");
      } finally {
        await page.evaluate(() => {
          window.__cloverhollow?.settings.setReducedMotion(false);
          window.__cloverhollow?.pause();
        });
      }
      expect(errors).toEqual([]);

      // Phone touch 874x402: verify compact pill & clean clearance
      const context = await browser.newContext({
        viewport: { width: 874, height: 402 },
        hasTouch: true,
      });
      const phone = await context.newPage();
      const phoneErrors: string[] = [];
      phone.on("pageerror", (error) => phoneErrors.push(error.message));
      try {
        await phone.goto("./classic.html?touch=1");
        await phone.waitForFunction(() => Boolean(window.__cloverhollow));
        await resetPaused(phone, "island");
        await walkTo(phone, 470, 560);
        await tapKey(phone, "f", 2);
        const phoneWheel = phone.locator(".flute-wheel");
        await expect(phoneWheel).toBeVisible();
        await tapKey(phone, "ArrowUp", 2);
        await expect(phoneWheel.locator(".flute-wheel-orbs")).toHaveAttribute("aria-valuenow", "1");
        await expect(phoneWheel.locator(".flute-wheel-progress-pill")).toHaveText("♪ 1/3");
        await expectInsideViewport(phone, phoneWheel, "phone flute wheel");
        const overflowX = await phone.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflowX).toBe(false);

        if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
          await phone.waitForFunction(() => {
            const el = document.querySelector(".flute-wheel");
            return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
          });
          await phone.screenshot({
            path: "art/review/m540-flute-progress-874.jpg",
            type: "jpeg",
            quality: 90,
          });
        }
        expect(phoneErrors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );

  test(
    "Cozy Rest Plaque renders live 4-friend watercolor portrait stack on desktop and phone touch",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const seedPlazaFullPartyAtBench = async (target: Page): Promise<void> => {
        await resetPaused(target, "clubhouse");
        const ok = await target.evaluate(async () => {
          const isObj = (v: unknown): v is Record<string, unknown> =>
            typeof v === "object" && v !== null && !Array.isArray(v);
          const raw = window.__cloverhollow?.save.exportBackup?.();
          if (typeof raw !== "string") return false;
          const env: unknown = JSON.parse(raw);
          if (!isObj(env) || typeof env.save !== "string") return false;
          const payload: unknown = JSON.parse(env.save);
          if (!isObj(payload) || !isObj(payload.state)) return false;
          const st = payload.state;
          st.area = "plaza";
          st.player = { x: 690, y: 650 };
          st.facing = "up";
          st.wild = [];
          const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
            id,
            xp: 360,
            x: 690 + dx,
            y: 650 + dy,
            facing: "up",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          });
          st.party = [
            makeFriend("maddie", -34, 18),
            makeFriend("sue", 36, 16),
            makeFriend("jordan", 72, 24),
          ];
          const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
          return res === true;
        });
        expect(ok).toBe(true);
        await step(target, 6);
        // Press real Enter to sit on Fountain Bench (plaza-sw-bench).
        await tapKey(target, "Enter", 4);
      };

      const verifyPlaque = async (
        target: Page,
        capturePath: string,
        checkTouch: boolean,
      ): Promise<void> => {
        const plaque = target.locator(".rest-plaque");
        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("data-spot", "plaza-sw-bench");
        await expect(plaque).toHaveAttribute("data-biome", "town");
        await expect(plaque).toHaveAttribute("data-party-count", "4");
        const expectedRestSummary =
          "Fountain Bench — Resting together · Fae, Maddie, Sue & Jordan. Rested and refreshed.";
        await expect(plaque).toHaveAttribute("aria-label", expectedRestSummary);
        await expect(plaque).toHaveAttribute("title", expectedRestSummary);
        await expect(plaque.locator(".rest-plaque-title")).toHaveText("RESTING · Fountain Bench");
        await expect(plaque.locator(".rest-plaque-sub")).toHaveText(
          "Resting together · Fae, Maddie, Sue & Jordan",
        );

        const medallions = plaque.locator(".rest-plaque-stack .portrait-medallion");
        await expect(medallions).toHaveCount(4);
        const expectedCast = ["fae", "maddie", "sue", "jordan"] as const;
        for (let i = 0; i < expectedCast.length; i += 1) {
          const item = medallions.nth(i);
          await expect(item).toHaveAttribute("data-cast", expectedCast[i]!);
          await expect(item).toHaveAttribute("data-expression", "happy");
          await expect(item).toHaveAttribute("data-portrait-loaded", "true");
        }

        await expectInsideViewport(
          target,
          plaque,
          checkTouch ? "phone rest plaque" : "rest plaque",
        );
        if (checkTouch) {
          for (const sel of [".touch-pad", ".touch-actions", ".touch-menu", ".overworld-vitals"]) {
            const ctrl = target.locator(sel);
            if (await ctrl.isVisible()) {
              await expectNoOverlap(plaque, ctrl, `rest plaque vs ${sel}`);
            }
          }
          const overflowX = await target.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
          );
          expect(overflowX).toBe(false);
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.waitForFunction(() => {
            const el = document.querySelector(".rest-plaque");
            return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
          });
          await step(target, 16);
          await target.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }

        // Real movement stands up cleanly and hides the rest plaque.
        await target.keyboard.down("ArrowDown");
        await step(target, 6);
        await target.keyboard.up("ArrowDown");
        await expect(plaque).toBeHidden();
        expect(await plaque.getAttribute("aria-label")).toBeNull();
        expect(await plaque.getAttribute("title")).toBeNull();
      };

      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      try {
        // 1. Desktop 1280x720
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await seedPlazaFullPartyAtBench(page);
        await verifyPlaque(page, "art/review/m547-rest-plaque-party-1280.jpg", false);
        expect(errors).toEqual([]);

        // 2. Phone touch 874x402
        const context = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phone = await context.newPage();
        const phoneErrors: string[] = [];
        phone.on("pageerror", (error) => phoneErrors.push(error.message));
        try {
          await phone.goto("./classic.html?touch=1");
          await phone.waitForFunction(() => Boolean(window.__cloverhollow));
          await seedPlazaFullPartyAtBench(phone);
          await verifyPlaque(phone, "art/review/m547-rest-plaque-party-874.jpg", true);
          expect(phoneErrors).toEqual([]);
        } finally {
          await context.close();
        }
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "Playground Activity Plaque renders touch-aware hints & live 0..3 soaring momentum progressbar",
    { tag: "@smoke" },
    async ({ page, browser }, testInfo) => {
      const rideMeadowSwingsToSoaring = async (target: Page): Promise<void> => {
        await resetPaused(target, "playground");
        // Mark the one-shot swing memory beat seen so pumping 3x stays soaring on the swing.
        const seeded = await target.evaluate(async () => {
          const isObj = (v: unknown): v is Record<string, unknown> =>
            typeof v === "object" && v !== null && !Array.isArray(v);
          const raw = window.__cloverhollow?.save.exportBackup?.();
          if (typeof raw !== "string") return false;
          const env: unknown = JSON.parse(raw);
          if (!isObj(env) || typeof env.save !== "string") return false;
          const payload: unknown = JSON.parse(env.save);
          if (!isObj(payload) || !isObj(payload.state)) return false;
          const st = payload.state;
          if (typeof st.ink !== "string") return false;
          const inkObj: unknown = JSON.parse(st.ink);
          if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
          inkObj.variablesState.playground_swing_memory_seen = true;
          st.ink = JSON.stringify(inkObj);
          const imported = await window.__cloverhollow?.save.importBackup?.(
            JSON.stringify(payload),
          );
          return imported === true;
        });
        expect(seeded).toBe(true);
        await step(target, 4);

        await walkTo(target, 620, 620);
        await walkTo(target, 535, 472);
        expect((await renderInfo(target)).prompt.label).toBe("SWING");

        // Mount swing -> 0/3 progressbar, not soaring yet.
        await tapKey(target, "z", 6);
        const plaque = target.locator(".playground-plaque");
        const meter = plaque.locator(".playground-plaque-meter");
        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("aria-label", "Meadow Swings: Ready to Pump!");
        await expect(plaque).not.toHaveClass(/is-soaring/);
        await expect(meter).toBeVisible();
        await expect(meter).toHaveAttribute("role", "progressbar");
        await expect(meter).toHaveAttribute("aria-valuemin", "0");
        await expect(meter).toHaveAttribute("aria-valuemax", "3");
        await expect(meter).toHaveAttribute("aria-valuenow", "0");
        await expect(meter).toHaveAttribute("title", "Swing momentum: 0 of 3 pumps");

        // Pump 3 times -> soaring golden state at 3/3!
        await tapKey(target, "z", 8);
        await expect(meter).toHaveAttribute("aria-valuenow", "1");
        await tapKey(target, "z", 8);
        await expect(meter).toHaveAttribute("aria-valuenow", "2");
        await tapKey(target, "z", 8);
        await expect(meter).toHaveAttribute("aria-valuenow", "3");
      };

      const verifySwingPlaque = async (
        target: Page,
        capturePath: string,
        isTouch: boolean,
      ): Promise<void> => {
        const plaque = target.locator(".playground-plaque");
        const meter = plaque.locator(".playground-plaque-meter");
        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("data-kind", "swing");
        await expect(plaque).toHaveAttribute(
          "aria-label",
          "Meadow Swings: ★ Soaring High! (3 pumps)",
        );
        await expect(plaque).toHaveClass(/is-soaring/);
        await expect(plaque.locator(".playground-plaque-title")).toHaveText(
          "PLAYING · Meadow Swings",
        );
        await expect(plaque.locator(".playground-plaque-chip")).toHaveText(
          "★ Soaring High! (3 pumps)",
        );
        await expect(meter).toHaveAttribute("role", "progressbar");
        await expect(meter).toHaveAttribute("aria-valuenow", "3");
        await expect(meter).toHaveAttribute("aria-valuemax", "3");
        await expect(meter).toHaveAttribute("aria-label", "Swing momentum: 3 of 3 pumps");
        await expect(meter).toHaveAttribute("title", "Swing momentum: 3 of 3 pumps");

        const kbdHint = plaque.locator(".playground-plaque-hint-kbd");
        const touchHint = plaque.locator(".playground-plaque-hint-touch");
        if (isTouch) {
          await expect(kbdHint).toBeHidden();
          await expect(touchHint).toBeVisible();
          await expect(touchHint).toHaveText("Tap Pump · Tap Off");
        } else {
          await expect(touchHint).toBeHidden();
          await expect(kbdHint).toBeVisible();
          await expect(kbdHint).toHaveText("Z Pump · X Hop Off");
        }

        await expectInsideViewport(
          target,
          plaque,
          isTouch ? "phone swing plaque" : "desktop swing plaque",
        );
        const textCheck = await target.evaluate(() => {
          const selectors = [
            ".playground-plaque-title",
            ".playground-plaque-chip",
            ".playground-plaque-hint",
          ];
          const truncated: string[] = [];
          for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (el instanceof HTMLElement && el.scrollWidth > el.clientWidth + 1) {
              truncated.push(`${sel}:${el.scrollWidth}>${el.clientWidth}`);
            }
          }
          return {
            docOverflow:
              document.documentElement.scrollWidth > document.documentElement.clientWidth,
            truncated,
          };
        });
        expect(textCheck).toEqual({ docOverflow: false, truncated: [] });

        if (isTouch) {
          await expect(target.locator(".touch-ride-pump")).toHaveAttribute(
            "title",
            "Pump swing or seesaw (Space / Enter)",
          );
          await expect(target.locator(".touch-ride-exit")).toHaveAttribute(
            "title",
            "Hop off (Esc / X)",
          );
          await expect(target.locator(".touch-cutscene-skip")).toHaveAttribute(
            "title",
            "Hold to skip cutscene (Esc / X)",
          );
          await expect(target.locator(".touch-reach-up")).toHaveAttribute("title", "reach up");
          for (const sel of [
            ".touch-stick",
            ".touch-ride-bar",
            ".touch-menu",
            ".overworld-vitals",
          ]) {
            const ctrl = target.locator(sel);
            if (await ctrl.isVisible()) {
              await expectNoOverlap(plaque, ctrl, `swing plaque vs ${sel}`);
            }
          }
        }

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await target.waitForFunction(() => {
            const el = document.querySelector(".playground-plaque");
            const meter = document.querySelector(".playground-plaque-meter");
            const fill = document.querySelector(".playground-plaque-meter-fill");
            return (
              el instanceof HTMLElement &&
              parseFloat(getComputedStyle(el).opacity) >= 0.99 &&
              meter instanceof HTMLElement &&
              fill instanceof HTMLElement &&
              fill.getBoundingClientRect().width >= meter.clientWidth - 1
            );
          });
          await step(target, 6);
          await target.screenshot({ path: capturePath, type: "jpeg", quality: 90 });
        }

        // Hop off -> plaque hides cleanly.
        await tapKey(target, "x", 4);
        await expect(plaque).toBeHidden();
        expect(await plaque.getAttribute("aria-label")).toBeNull();
        expect(await meter.getAttribute("title")).toBeNull();
      };

      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      try {
        // 1. Desktop 1280x720
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await rideMeadowSwingsToSoaring(page);
        await verifySwingPlaque(
          page,
          "art/review/m549-playground-swing-soaring-1280.jpg",
          false,
        );

        // Milestone 652: Full-party Playground Seesaw (Fae + Maddie, Sue, Jordan) with
        // altitude-tracked companion joy sparkles & hearts framing both Fae & seesaw partner.
        const consoleErrors: string[] = [];
        const onConsole = (msg: { type: () => string; text: () => string }): void => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        };
        page.on("console", onConsole);
        try {
          const seededParty = await page.evaluate(async () => {
            const isObj = (v: unknown): v is Record<string, unknown> =>
              typeof v === "object" && v !== null && !Array.isArray(v);
            const raw = window.__cloverhollow?.save.exportBackup?.();
            if (typeof raw !== "string") return false;
            const env: unknown = JSON.parse(raw);
            if (!isObj(env) || typeof env.save !== "string") return false;
            const payload: unknown = JSON.parse(env.save);
            if (!isObj(payload) || !isObj(payload.state)) return false;
            const st = payload.state;
            if (typeof st.ink !== "string") return false;
            const inkObj: unknown = JSON.parse(st.ink);
            if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return false;
            inkObj.variablesState.sue_joined = true;
            inkObj.variablesState.jordan_joined = true;
            st.ink = JSON.stringify(inkObj);
            st.area = "playground";
            st.player = { x: 898, y: 440 };
            st.facing = "right";
            const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
              id, xp: 360, x: 898 + dx, y: 440 + dy, facing: "right",
              motion: { distance: 0, moving: false }, stillTicks: 0, trail: [],
            });
            st.party = [
              makeFriend("maddie", -36, 14),
              makeFriend("sue", -74, 22),
              makeFriend("jordan", -112, 18),
            ];
            return (await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload)))
              === true;
          });
          expect(seededParty).toBe(true);
          await step(page, 4);
          await page.keyboard.down("ArrowRight");
          await step(page, 18);
          await page.keyboard.up("ArrowRight");
          await step(page, 18);
          const seesawInfo = await renderInfo(page);
          expect(seesawInfo.playground.activeKind).toBe("seesaw");
          expect(seesawInfo.playground.partnerId).toBeTruthy();
          await tapKey(page, "z", 8);
          await tapKey(page, "z", 8);
          expect((await renderInfo(page)).playground.bounces).toBeGreaterThanOrEqual(2);
          const seesawPlaque = page.locator(".playground-plaque");
          await expect(seesawPlaque).toBeVisible();
          await expect(seesawPlaque).toHaveAttribute("data-kind", "seesaw");
          await expectInsideViewport(page, seesawPlaque, "desktop seesaw plaque");
          await expectNoOverlap(
            seesawPlaque,
            page.locator(".overworld-vitals"),
            "seesaw plaque vs vitals",
          );
          if (
            process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
            testInfo.project.name === "chromium"
          ) {
            await page.waitForFunction(() => {
              const el = document.querySelector(".playground-plaque");
              return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
            });
            await step(page, 8);
            await page.screenshot({
              path: "art/review/m652-playground-party-joy-1280.jpg",
              type: "jpeg",
              quality: 90,
            });
          }
          await tapKey(page, "x", 4);
          expect((await renderInfo(page)).playground.activeKind).toBeNull();
          expect(consoleErrors).toEqual([]);
        } finally {
          page.off("console", onConsole);
        }
        expect(errors).toEqual([]);

        // 2. Phone touch 874x402
        const context = await browser.newContext({
          viewport: { width: 874, height: 402 },
          hasTouch: true,
        });
        const phone = await context.newPage();
        const phoneErrors: string[] = [];
        phone.on("pageerror", (error) => phoneErrors.push(error.message));
        try {
          await phone.goto("./classic.html?touch=1");
          await phone.waitForFunction(() => Boolean(window.__cloverhollow));
          await rideMeadowSwingsToSoaring(phone);
          await verifySwingPlaque(
            phone,
            "art/review/m549-playground-swing-soaring-874.jpg",
            true,
          );
          expect(phoneErrors).toEqual([]);
        } finally {
          await context.close();
        }
      } finally {
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "Scenic rest bench eases camera pullback zoom and shows warm companion chatter",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "clubhouse");
        const seeded = await page.evaluate(async () => {
          const isObj = (v: unknown): v is Record<string, unknown> =>
            typeof v === "object" && v !== null && !Array.isArray(v);
          const raw = window.__cloverhollow?.save.exportBackup?.();
          if (typeof raw !== "string") return false;
          const env: unknown = JSON.parse(raw);
          if (!isObj(env) || typeof env.save !== "string") return false;
          const payload: unknown = JSON.parse(env.save);
          if (!isObj(payload) || !isObj(payload.state)) return false;
          const st = payload.state;
          st.area = "hot-springs";
          st.player = { x: 845, y: 555 };
          st.facing = "up";
          st.wild = [];
          const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
            id,
            xp: 360,
            x: 845 + dx,
            y: 555 + dy,
            facing: "up",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          });
          st.party = [
            makeFriend("maddie", -42, 22),
            makeFriend("sue", 42, 20),
            makeFriend("jordan", 80, 26),
          ];
          const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
          return res === true;
        });
        expect(seeded).toBe(true);
        await step(page, 6);

        // Press real Enter to sit on hot-springs-bench, then settle for 48 ticks.
        await tapKey(page, "Enter", 4);
        const plaque = page.locator(".rest-plaque");
        await expect(plaque).toBeVisible();
        await expect(plaque).toHaveAttribute("data-spot", "hot-springs-bench");

        await step(page, 48);
        const info = await renderInfo(page);
        expect(info.resting).toBe("hot-springs-bench");
        expect(info.restingMotes).toBe(12);
        expect(info.microDelights.scenicZoom).toBeLessThan(0.95);
        expect(info.microDelights.scenicZoom).toBeGreaterThanOrEqual(0.9);

        const chatter = page.locator(".npc-chatter");
        await expect(chatter).toBeVisible();
        await expect(chatter.locator(".npc-chatter-speaker")).toHaveText("Maddie");
        await expect(chatter.locator(".npc-chatter-text")).toHaveText(
          "Mrrp... toasty cedar bench and cozy misty mountain air.",
        );
        await expect(
          chatter.locator('.portrait-medallion[data-portrait-loaded="true"]'),
        ).toBeVisible();
        await expectInsideViewport(page, chatter, "scenic bench chatter");
        await expectNoOverlap(plaque, chatter, "rest plaque vs scenic bench chatter");

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.waitForFunction(() => {
            const el = document.querySelector(".npc-chatter");
            return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.95;
          });
          await step(page, 8);
          await page.screenshot({
            path: "art/review/m651-party-rest-motes-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Stand up cleanly via real movement -> resets zoom and hides chatter & plaque.
        await page.keyboard.down("ArrowDown");
        await step(page, 6);
        await page.keyboard.up("ArrowDown");
        await expect(plaque).toBeHidden();
        await expect(chatter).toBeHidden();
        const stoodInfo = await renderInfo(page);
        expect(stoodInfo.microDelights.scenicZoom).toBe(1);
        expect(stoodInfo.restingMotes).toBe(0);

        // Reduced Motion keeps scenic zoom strictly at 1 while preserving whole-party rest motes.
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.keyboard.down("ArrowUp");
        await step(page, 6);
        await page.keyboard.up("ArrowUp");
        await tapKey(page, "Enter", 4);
        await step(page, 48);
        const rmInfo = await renderInfo(page);
        expect(rmInfo.microDelights.scenicZoom).toBe(1);
        expect(rmInfo.restingMotes).toBe(12);
        await expect(chatter).toBeVisible();
        expect(errors).toEqual([]);
      } finally {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );

  test(
    "Valley pebble skipping at Willowbrook Crossing skips stones and ripples across painted water",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      try {
        await page.setViewportSize({ width: 1280, height: 720 });
        await openHarness(page);
        await resetPaused(page, "clubhouse");
        const seeded = await page.evaluate(async () => {
          const isObj = (v: unknown): v is Record<string, unknown> =>
            typeof v === "object" && v !== null && !Array.isArray(v);
          const raw = window.__cloverhollow?.save.exportBackup?.();
          if (typeof raw !== "string") return false;
          const env: unknown = JSON.parse(raw);
          if (!isObj(env) || typeof env.save !== "string") return false;
          const payload: unknown = JSON.parse(env.save);
          if (!isObj(payload) || !isObj(payload.state)) return false;
          const st = payload.state;
          st.area = "crossing";
          st.player = { x: 885, y: 685 };
          st.facing = "right";
          st.wild = [];
          const makeFriend = (id: string, dx: number, dy: number): Record<string, unknown> => ({
            id,
            xp: 360,
            x: 885 + dx,
            y: 685 + dy,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          });
          st.party = [
            makeFriend("sue", -58, -16),
            makeFriend("jordan", -98, 22),
          ];
          const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
          return res === true;
        });
        expect(seeded).toBe(true);
        await step(page, 6);

        const readyInfo = await renderInfo(page);
        expect(readyInfo.area).toBe("crossing");
        expect(readyInfo.prompt.visible).toBe(true);
        expect(readyInfo.prompt.label).toBe("SKIP");
        expect(readyInfo.microDelights.activeSkips).toBe(0);
        const promptEl = page.locator(".sticker-prompt");
        await expect(promptEl).toBeVisible();
        await expect(promptEl).toContainText("SKIP");
        await expect(promptEl).toHaveAttribute("role", "button");
        await expect(promptEl).toHaveAttribute("tabindex", "0");
        await expect(promptEl).toHaveAttribute("title", "SKIP — Click or press Enter");

        // Verify SKIP prompt floats cleanly above Fae's crown/torso (tip lifted 144 world px
        // above feet; pill bottom sits at least 40 CSS px above the lifted arrow tip).
        const promptBox = await promptEl.boundingBox();
        if (promptBox === null) throw new Error("Expected SKIP prompt bounding box");
        expect(promptBox.y + promptBox.height).toBeLessThan(readyInfo.prompt.y - 38);

        // Press real Enter to skip a flat stone across Willowbrook, then step 23 ticks.
        await tapKey(page, "Enter", 2);
        await step(page, 23);
        const midInfo = await renderInfo(page);
        expect(midInfo.microDelights.activeSkips).toBeGreaterThanOrEqual(1);

        if (
          process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
          testInfo.project.name === "chromium"
        ) {
          await page.screenshot({
            path: "art/review/m636-pebble-skip-polish-1280.jpg",
            type: "jpeg",
            quality: 90,
          });
        }

        // Complete the 54-tick skip cleanly and verify focused .sticker-prompt Space activation
        // plus Reduced Motion calm ripple emission.
        await step(page, 40);
        expect((await renderInfo(page)).microDelights.activeSkips).toBe(0);

        await page.emulateMedia({ reducedMotion: "reduce" });
        await promptEl.focus();
        await page.keyboard.press("Space");
        await step(page, 14);
        expect((await renderInfo(page)).microDelights.activeSkips).toBeGreaterThanOrEqual(1);
        expect(errors).toEqual([]);
      } finally {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.evaluate(() => window.__cloverhollow?.save.clear());
      }
    },
  );
});
