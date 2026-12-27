import { inflateSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  playBattleCheck,
  readBattle,
  readState,
  renderInfo,
  resetPaused,
  resume,
  step,
  walk,
} from "./helpers";

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function press(page: Page, key = "Enter"): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function pressZ(page: Page): Promise<void> {
  await page.keyboard.press("z");
  await step(page, 2);
}

async function countDomExitMarkers(page: Page): Promise<number> {
  return page.evaluate(() => {
    return document.querySelectorAll(".exit-markers, .exit-marker-pill").length;
  });
}

function relativeLuminance(rgb: [number, number, number]): number {
  const channel = (value: number): number => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

function contrastRatio(fg: [number, number, number], bg: [number, number, number]): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseRgb(color: string): [number, number, number] {
  const match = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(color);
  if (match === null) throw new Error(`Could not parse color: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

async function advanceToFinalTravelLine(page: Page, choice = 0): Promise<void> {
  for (let count = 0; count < 80; count += 1) {
    const dialogue = (await readState(page)).dialogue;
    if (dialogue === null) throw new Error("dialogue closed before travel line");
    if (dialogue.revealed < dialogue.text.length) {
      await pressZ(page);
      continue;
    }
    if (dialogue.choices.length > 0) {
      for (let down = 0; down < choice; down += 1) {
        await page.keyboard.press("ArrowDown");
        await step(page, 1);
      }
      await pressZ(page);
      continue;
    }
    return;
  }
  throw new Error("timed out reaching final travel line");
}

async function waitForVignetteOpen(
  page: Page,
  expectedId: string,
  expectedCaption: string,
): Promise<void> {
  const overlay = page.locator(".travel-overlay");
  await expect(page.locator("html")).toHaveAttribute("data-travel-vignette", "open", {
    timeout: 8000,
  });
  await expect(overlay).toHaveAttribute("data-vignette-id", expectedId);
  await expect(overlay.locator(".travel-caption")).toHaveText(expectedCaption);
  await page.waitForFunction(() => {
    const img = document.querySelector(".travel-art");
    if (!(img instanceof HTMLImageElement)) return false;
    return img.complete && img.naturalWidth === 800 && img.naturalHeight === 450;
  });
}

async function calmActiveBattle(page: Page): Promise<void> {
  for (let action = 0; action < 140; action += 1) {
    const battle = await readBattle(page);
    if (battle === null) break;
    if (battle.phase === "check" && battle.check !== null) {
      await playBattleCheck(page);
      await step(page, 1);
      continue;
    }
    await press(page, "Enter");
  }
  await step(page, 2);
  for (let notices = 0; notices < 6; notices += 1) {
    if (!(await page.locator(".sticker-dialogue").isVisible())) break;
    await press(page, "Enter");
  }
}

function meanPngRgb(png: Buffer): [number, number, number] {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const colorType = png.readUInt8(25);
  const bpp = colorType === 6 ? 4 : 3;
  const idatChunks: Buffer[] = [];
  let offset = 8;
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const kind = png.subarray(offset + 4, offset + 8).toString("ascii");
    if (kind === "IDAT") idatChunks.push(png.subarray(offset + 8, offset + 8 + length));
    if (kind === "IEND") break;
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idatChunks));
  const stride = width * bpp;
  const prev = new Uint8Array(stride);
  const cur = new Uint8Array(stride);
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart] ?? 0;
    for (let x = 0; x < stride; x += 1) {
      const byte = raw[rowStart + 1 + x] ?? 0;
      const a = x >= bpp ? (cur[x - bpp] ?? 0) : 0;
      const b = prev[x] ?? 0;
      const c = x >= bpp ? (prev[x - bpp] ?? 0) : 0;
      let val = byte;
      if (filter === 1) val = (byte + a) & 0xff;
      else if (filter === 2) val = (byte + b) & 0xff;
      else if (filter === 3) val = (byte + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        val = (byte + pr) & 0xff;
      }
      cur[x] = val;
    }
    for (let px = 0; px < width; px += 1) {
      rSum += cur[px * bpp] ?? 0;
      gSum += cur[px * bpp + 1] ?? 0;
      bSum += cur[px * bpp + 2] ?? 0;
    }
    prev.set(cur);
  }
  const total = Math.max(1, width * height);
  return [rSum / total, gSum / total, bSum / total];
}

async function sampleDecalClipsRgb(
  page: Page,
  points: readonly { x: number; y: number }[],
): Promise<[number, number, number][]> {
  const results: [number, number, number][] = [];
  for (const { x, y } of points) {
    const clip = { x: Math.max(0, x - 20), y: Math.max(0, y - 20), width: 40, height: 40 };
    const png = await page.screenshot({ clip });
    results.push(meanPngRgb(png));
  }
  return results;
}

function meanRgbDelta(
  before: readonly [number, number, number][],
  after: readonly [number, number, number][],
): number {
  let sum = 0;
  for (let i = 0; i < before.length; i += 1) {
    const a = before[i] ?? [0, 0, 0];
    const b = after[i] ?? [0, 0, 0];
    sum += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  }
  return sum / Math.max(1, before.length);
}

test.describe("overworld traversal and area effects", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "Bedroom, Kitchen, and Plaza doors traverse with real keys, clear banners, and real exits",
    { tag: "@smoke" },
    async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "new-game");

      // Walk animation responds to real keys and stops on idle.
      await hold(page, "ArrowDown", 8);
      const moving = await renderInfo(page);
      expect(moving.animation).toBe("walk_down");
      expect(moving.frame).toBeGreaterThan(0);
      await step(page, 1);
      const idle = await renderInfo(page);
      expect(idle.animation).toBe("idle_down");
      expect(idle.frame).toBe(0);
      expect(await countDomExitMarkers(page)).toBe(0);

      // Cross Bedroom -> Kitchen door and verify area banner clearance + texture cache.
      await resetPaused(page, "new-game");
      const banner = page.locator(".area-banner");
      await expect(banner).toBeHidden();

      await hold(page, "ArrowUp", 25);
      for (let i = 0; i < 60; i += 1) {
        const state = await readState(page);
        if (state.area === "kitchen" && state.transition === null) break;
        await step(page, 1);
      }
      expect((await readState(page)).area).toBe("kitchen");
      const kitchenInfo = await renderInfo(page);
      expect(kitchenInfo.cachedAreaTextures.some((url) => url.includes("bedroom"))).toBe(true);
      expect(kitchenInfo.cachedAreaTextures.some((url) => url.includes("kitchen"))).toBe(true);

      await step(page, 24);
      await expect(banner).toBeVisible();
      await expect(banner.locator(".area-banner-title")).toHaveText("Kitchen");
      await expect(banner.locator(".area-banner-region")).toHaveText("Cloverhollow");

      const styles = await banner.evaluate((node) => {
        const title = node.querySelector(".area-banner-title");
        const region = node.querySelector(".area-banner-region");
        const bannerStyle = getComputedStyle(node);
        return {
          bg: bannerStyle.backgroundColor,
          opacity: Number.parseFloat(bannerStyle.opacity),
          titleColor: title === null ? "" : getComputedStyle(title).color,
          regionColor: region === null ? "" : getComputedStyle(region).color,
        };
      });
      expect(styles.opacity).toBeGreaterThan(0.95);
      const bgRgb = parseRgb(styles.bg);
      expect(contrastRatio(parseRgb(styles.titleColor), bgRgb)).toBeGreaterThanOrEqual(8.5);
      expect(contrastRatio(parseRgb(styles.regionColor), bgRgb)).toBeGreaterThanOrEqual(8.5);

      const checkBannerClearsTouch = async (viewportWidth: number): Promise<void> => {
        const bannerBox = await banner.boundingBox();
        const menuBox = await page.locator(".touch-menu").boundingBox();
        if (bannerBox === null || menuBox === null) {
          throw new Error("Expected both .area-banner and .touch-menu bounding boxes");
        }
        expect(bannerBox.x).toBeGreaterThanOrEqual(0);
        expect(bannerBox.x + bannerBox.width).toBeLessThanOrEqual(viewportWidth);
        const overlaps =
          bannerBox.x < menuBox.x + menuBox.width &&
          bannerBox.x + bannerBox.width > menuBox.x &&
          bannerBox.y < menuBox.y + menuBox.height &&
          bannerBox.y + bannerBox.height > menuBox.y;
        expect(overlaps, `banner overlaps .touch-menu at width ${viewportWidth}`).toBe(false);
      };

      await checkBannerClearsTouch(1280);
      await page.setViewportSize({ width: 874, height: 402 });
      await checkBannerClearsTouch(874);
      await page.setViewportSize({ width: 1280, height: 720 });

      // Cross Kitchen -> Plaza front door with real keys.
      await walk(page, "x", 640);
      await walk(page, "y", 530);
      await walk(page, "x", 1060);
      for (let i = 0; i < 60; i += 1) {
        const state = await readState(page);
        if (state.area === "plaza" && state.transition === null) break;
        await step(page, 2);
      }
      expect((await readState(page)).area).toBe("plaza");
      expect(await countDomExitMarkers(page)).toBe(0);

      // Verify outdoor pathway exit transitions cleanly in Meadow Park <-> Milo's Loft.
      await resetPaused(page, "park");
      await step(page, 1);
      expect(await countDomExitMarkers(page)).toBe(0);
      await walk(page, "x", 500);
      await walk(page, "y", 478);
      await walk(page, "x", 138);
      for (let i = 0; i < 40; i += 1) {
        const state = await readState(page);
        if (state.area === "milo-house" && state.transition === null) break;
        await step(page, 3);
      }
      expect((await readState(page)).area).toBe("milo-house");

      await walk(page, "y", 507);
      await walk(page, "x", 164);
      for (let i = 0; i < 40; i += 1) {
        const state = await readState(page);
        if (state.area === "park" && state.transition === null) break;
        await step(page, 3);
      }
      expect((await readState(page)).area).toBe("park");
    },
  );

  test("Star-Line Bus fast-travel vignette plays, fits viewport, and skips cleanly", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);

    // Plaza bus stop stays locked until Fae discovers another town on foot.
    await resetPaused(page, "plaza");
    await walk(page, "y", 900);
    await walk(page, "x", 760);
    await walk(page, "y", 985);
    await walk(page, "x", 878);
    await hold(page, "ArrowUp", 1);
    await pressZ(page);
    const locked = await readState(page);
    expect(locked.dialogue?.knot).toBe("bus_stop");
    expect(locked.dialogue?.choices ?? []).toEqual([]);

    // Board Star-Line Bus from Pinecone Pass live: plays vignette naturally to Plaza.
    await resetPaused(page, "pass");
    await walk(page, "x", 1017);
    await walk(page, "y", 970);
    await hold(page, "ArrowUp", 2);
    await pressZ(page);
    expect((await readState(page)).dialogue?.knot).toBe("pass_bus_stop");
    await advanceToFinalTravelLine(page, 0);

    await resume(page);
    await page.keyboard.press("z");
    await waitForVignetteOpen(page, "bus-hills", "Next stop: Cloverhollow!");
    await expect(page.locator(".travel-badge-label")).toHaveText("Star-Line Bus");

    await page.waitForFunction(() => {
      const el = document.querySelector(".travel-overlay");
      return el instanceof HTMLElement && Number.parseFloat(getComputedStyle(el).opacity) >= 0.999;
    });
    const metrics = await page.evaluate(() => {
      const card = document.querySelector(".travel-card")?.getBoundingClientRect();
      const caption = document.querySelector(".travel-caption")?.getBoundingClientRect();
      const skip = document.querySelector(".travel-skip-btn")?.getBoundingClientRect();
      return { card, caption, skip };
    });
    expect(metrics.card).toBeDefined();
    expect(metrics.caption).toBeDefined();
    expect(metrics.skip).toBeDefined();
    if (
      metrics.card !== undefined &&
      metrics.caption !== undefined &&
      metrics.skip !== undefined
    ) {
      expect(metrics.card.left).toBeGreaterThanOrEqual(0);
      expect(metrics.card.right).toBeLessThanOrEqual(1281);
      expect(metrics.caption.right).toBeLessThanOrEqual(metrics.skip.left + 1);
    }

    await expect(page.locator("html")).not.toHaveAttribute("data-travel-vignette", "open", {
      timeout: 6000,
    });
    await page.waitForFunction(() => {
      const st = window.__cloverhollow?.getState();
      return st?.area === "plaza" && st.transition === null;
    });

    // Board again and verify real Z key skips cleanly with no dialogue leak on arrival.
    await resetPaused(page, "pass");
    await walk(page, "x", 1017);
    await walk(page, "y", 970);
    await hold(page, "ArrowUp", 2);
    await pressZ(page);
    await advanceToFinalTravelLine(page, 0);

    await resume(page);
    await page.keyboard.press("z");
    await waitForVignetteOpen(page, "bus-hills", "Next stop: Cloverhollow!");

    const beforeSkip = Date.now();
    await page.keyboard.press("z");
    await expect(page.locator("html")).not.toHaveAttribute("data-travel-vignette", "open", {
      timeout: 3000,
    });
    expect(Date.now() - beforeSkip).toBeLessThan(1200);
    await page.waitForFunction(() => {
      const st = window.__cloverhollow?.getState();
      return st?.area === "plaza" && st.transition === null;
    });
    expect((await readState(page)).dialogue).toBeNull();
  });

  test("Plaza watercolor restoration transitions cleanly when Fountain Frog is calmed", async ({
    page,
  }) => {
    const atlasResponses: { url: string; status: number }[] = [];
    page.on("response", (response) => {
      if (response.url().includes("restoration/")) {
        atlasResponses.push({ url: response.url(), status: response.status() });
      }
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "plaza");

    expect(
      atlasResponses.some((r) => r.url.endsWith("restoration.json") && r.status === 200),
    ).toBe(true);
    expect(
      atlasResponses.some((r) => r.url.endsWith("restoration.webp") && r.status === 200),
    ).toBe(true);

    await hold(page, "ArrowDown", 25);
    await hold(page, "ArrowLeft", 15);
    await hold(page, "ArrowDown", 50);

    const beforeState = await readState(page);
    expect(beforeState.area).toBe("plaza");
    expect(beforeState.critters["fountain-frog"]).toBe("chaos");

    const decalScreenPoints = [
      { x: 310, y: 430 },
      { x: 720, y: 390 },
      { x: 870, y: 450 },
      { x: 870, y: 180 },
    ];
    const beforeRgb = await sampleDecalClipsRgb(page, decalScreenPoints);

    await hold(page, "ArrowLeft", 35);
    await expect(page.locator("html")).toHaveAttribute("data-battle", "open");
    await calmActiveBattle(page);

    const afterState = await readState(page);
    expect(afterState.battle).toBeNull();
    expect(afterState.critters["fountain-frog"]).toBe("calm");

    await walk(page, "x", beforeState.player.x);
    await walk(page, "y", beforeState.player.y);
    await step(page, 2);

    const afterRgb = await sampleDecalClipsRgb(page, decalScreenPoints);
    expect(meanRgbDelta(beforeRgb, afterRgb)).toBeGreaterThan(8);
  });

  test(
    "collecting a Star Gem fires gem-found burst, pops 7-pip Gem Toast, and supports Enter dismiss",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      const seeded = await page.evaluate(async () => {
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
        inkObj.variablesState.ate_breakfast = true;
        inkObj.variablesState.has_lantern = true;
        inkObj.variablesState.sue_joined = true;
        inkObj.variablesState.jordan_joined = true;
        for (const key of [
          "gem_park", "gem_bay", "gem_trail", "gem_pass", "gem_cavern", "gem_woods", "gem_hills",
        ]) {
          inkObj.variablesState[key] = false;
        }
        st.ink = JSON.stringify(inkObj);
        st.area = "park";
        st.player = { x: 540, y: 342 };
        st.facing = "up";
        st.lantern = false;
        st.dialogue = null;
        st.wild = [];
        st.stickers = [];
        st.party = [
          {
            id: "maddie",
            xp: 0,
            x: 492,
            y: 356,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          },
          {
            id: "sue",
            xp: 0,
            x: 590,
            y: 356,
            facing: "left",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          },
          {
            id: "jordan",
            xp: 0,
            x: 642,
            y: 368,
            facing: "left",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          },
        ];
        const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
        return res === true;
      });
      expect(seeded).toBe(true);
      await step(page, 4);
      await page.evaluate(() => window.__cloverhollow?.settings.setTextSpeed("instant"));

      const startTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
      await page.evaluate(() => window.__cloverhollow?.resume());
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
        .toBeGreaterThanOrEqual(startTick + 5);

      const toast = page.locator(".gem-toast");
      await expect(toast).toBeHidden();

      await page.keyboard.down("KeyL");
      await page.waitForTimeout(45);
      await page.keyboard.up("KeyL");
      await expect.poll(() => page.evaluate(() => window.__cloverhollow?.getState().lantern)).toBe(
        true,
      );

      let sawGemBurst = false;
      for (let i = 0; i < 30; i += 1) {
        const info = await renderInfo(page);
        if (info.healBurst.active && info.healBurst.kind === "gem-found") {
          expect(info.healBurst).toMatchObject({ active: true, kind: "gem-found" });
          expect(info.healBurst.particles).toBeGreaterThanOrEqual(15);
          sawGemBurst = true;
          break;
        }
        await page.keyboard.down("Enter");
        await page.waitForTimeout(45);
        await page.keyboard.up("Enter");
        await page.waitForTimeout(60);
      }
      expect(sawGemBurst).toBe(true);
      const gemAudio = await page.evaluate(() => ({
        state: window.__cloverhollow?.sound.state(),
        effects: [...(window.__cloverhollow?.sound.effects() ?? [])],
      }));
      if (gemAudio.state === "running") expect(gemAudio.effects).toContain("gem-found");

      await expect(toast).toBeVisible();
      await expect(toast.locator(".gem-toast-eyebrow")).toHaveText("✦ STAR GEM FOUND");
      await expect(toast.locator(".gem-toast-count")).toHaveText("1/7");
      await expect(toast.locator(".gem-toast-title")).toHaveText("Amethyst Star Gem");
      await expect(toast.locator(".gem-toast-area")).toHaveText("Meadow Park");
      await expect(toast.locator(".gem-toast-pip")).toHaveCount(7);
      await expect(toast.locator(".gem-toast-pip.is-found")).toHaveCount(1);
      const pips = toast.locator('.gem-toast-pips[role="progressbar"]');
      await expect(pips).toBeVisible();
      await expect(pips).toHaveAttribute("aria-valuemin", "0");
      await expect(pips).toHaveAttribute("aria-valuemax", "7");
      await expect(pips).toHaveAttribute("aria-valuenow", "1");
      await expect(pips).toHaveAttribute("aria-valuetext", "1/7 Star Gems");
      await expect(pips).toHaveAttribute("aria-label", "Rainbow Star Gems collected");
      await expect(pips.locator('.gem-toast-pip[aria-hidden="true"]')).toHaveCount(7);
      await expect(toast.locator(".toast-pause-bar")).toBeVisible();
      await expect(toast.locator(".toast-pause-fill")).toHaveCount(1);

      // WCAG 2.2.1 hover pause + clean resume on celebration toast
      await toast.hover();
      await expect(toast).toHaveClass(/is-paused/);
      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
        await page.waitForFunction(() => {
          const el = document.querySelector(".gem-toast");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m540-toast-pause-bar-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
      await page.mouse.move(8, 8);
      await expect(toast).not.toHaveClass(/is-paused/);

      // WCAG 2.2.1 keyboard focus pause + Enter dismiss
      await toast.focus();
      await expect(toast).toHaveClass(/is-paused/);
      await page.keyboard.press("Enter");
      await expect(toast).toBeHidden();

      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
        await page.evaluate(() => window.__cloverhollow?.pause());
        const passSeeded = await page.evaluate(async () => {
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
          inkObj.variablesState.has_lasso = true;
          inkObj.variablesState.sue_joined = true;
          inkObj.variablesState.jordan_joined = true;
          inkObj.variablesState.gem_pass = false;
          st.ink = JSON.stringify(inkObj);
          st.area = "pass";
          st.player = { x: 680, y: 908 };
          st.facing = "down";
          st.lantern = false;
          st.dialogue = null;
          st.wild = [];
          delete st.cutscene;
          st.cutscenesSeen = ["milo-hood-drop", "sue-bay-intro", "jordan-pass-intro"];
          st.party = [
            {
              id: "maddie",
              xp: 0,
              x: 616,
              y: 888,
              facing: "down",
              motion: { distance: 0, moving: false },
              stillTicks: 0,
              trail: [],
            },
            {
              id: "sue",
              xp: 0,
              x: 550,
              y: 884,
              facing: "down",
              motion: { distance: 0, moving: false },
              stillTicks: 0,
              trail: [],
            },
            {
              id: "jordan",
              xp: 0,
              x: 484,
              y: 880,
              facing: "down",
              motion: { distance: 0, moving: false },
              stillTicks: 0,
              trail: [],
            },
          ];
          const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
          return res === true;
        });
        expect(passSeeded).toBe(true);
        await step(page, 2);
        await page.evaluate(() => window.__cloverhollow?.resume());
        let sawPassBurst = false;
        for (let i = 0; i < 30; i += 1) {
          const info = await renderInfo(page);
          const dlgOpen = await page.evaluate(
            () => window.__cloverhollow?.getState().dialogue !== null,
          );
          if (info.healBurst.active && info.healBurst.kind === "gem-found" && !dlgOpen) {
            expect(info.healBurst).toMatchObject({
              active: true,
              kind: "gem-found",
              particles: 19,
            });
            sawPassBurst = true;
            break;
          }
          await page.keyboard.down("Enter");
          await page.waitForTimeout(35);
          await page.keyboard.up("Enter");
          await page.waitForTimeout(45);
        }
        expect(sawPassBurst).toBe(true);
        await page.evaluate(() => window.__cloverhollow?.pause());
        await page.keyboard.down("ArrowUp");
        await step(page, 6);
        await page.keyboard.up("ArrowUp");
        await page.keyboard.down("ArrowDown");
        await step(page, 1);
        await page.keyboard.up("ArrowDown");
        await step(page, 2);
        const peakPassBurst = (await renderInfo(page)).healBurst;
        expect(peakPassBurst).toMatchObject({ active: true, kind: "gem-found", particles: 19 });
        await expect(toast).toBeVisible();
        await page.waitForFunction(() => {
          const el = document.querySelector(".gem-toast");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m653-party-star-gem-burst-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "recruiting Sue fires party-join burst, pops Party Toast, and supports Enter dismiss",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      const recruitSueOnDock = async (): Promise<void> => {
        await resetPaused(page, "bay");
        const seeded = await page.evaluate(async () => {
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
          inkObj.variablesState.sue_joined = false;
          st.ink = JSON.stringify(inkObj);
          st.area = "bay";
          st.player = { x: 1352, y: 242 };
          st.facing = "right";
          st.dialogue = null;
          delete st.cutscene;
          st.cutscenesSeen = ["sue-bay-intro"];
          if (Array.isArray(st.party)) {
            st.party = st.party
              .filter((m): m is Record<string, unknown> => isObj(m) && m.id === "maddie")
              .map((m) => ({ ...m, x: 1300, y: 278, trail: [] }));
          }
          const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
          return res === true;
        });
        expect(seeded).toBe(true);
        await step(page, 4);

        const startTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
        await page.evaluate(() => window.__cloverhollow?.resume());
        await expect
          .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
          .toBeGreaterThanOrEqual(startTick + 5);

        await expect(page.locator(".party-toast")).toBeHidden();

        let sawBurst = false;
        for (let i = 0; i < 40; i += 1) {
          const info = await renderInfo(page);
          if (info.healBurst.active && info.healBurst.kind === "party-join") {
            expect(info.healBurst).toMatchObject({ active: true, kind: "party-join" });
            sawBurst = true;
            expect(info.healBurst.particles).toBeGreaterThan(0);
            break;
          }
          // Choices ignore Enter until the presses that sped the text along stop.
          const { dialogue } = await readState(page);
          if (dialogue !== null && dialogue.choices.length > 0 &&
              dialogue.revealed >= dialogue.text.length) await page.waitForTimeout(400);
          await page.keyboard.down("Enter");
          await page.waitForTimeout(45);
          await page.keyboard.up("Enter");
          await page.waitForTimeout(55);
        }
        expect(sawBurst).toBe(true);
        const partyAudio = await page.evaluate(() => ({
          state: window.__cloverhollow?.sound.state(),
          effects: [...(window.__cloverhollow?.sound.effects() ?? [])],
        }));
        if (partyAudio.state === "running") expect(partyAudio.effects).toContain("party-join");

        if ((await page.locator("html").getAttribute("data-discovery")) === "open") {
          await page.keyboard.press("Enter");
          await expect(page.locator("html")).not.toHaveAttribute("data-discovery", "open");
        }
      };

      const toast = page.locator(".party-toast");

      // Desktop 1280x720: recruit Sue, verify toast content + medallion, Enter dismiss.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await recruitSueOnDock();

      await expect(toast).toBeVisible();
      await expect(toast).toHaveAttribute("data-party-id", "sue");
      const medallion = toast.locator(".party-toast-medallion");
      await expect(medallion).toHaveAttribute("data-cast", "sue");
      await expect(medallion).toHaveAttribute("data-expression", "happy");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(toast.locator(".party-toast-eyebrow")).toHaveText("★ FRIEND JOINED!");
      await expect(toast.locator(".party-toast-count")).toHaveText("3/4 Party");
      await expect(toast.locator(".party-toast-title")).toHaveText("Sue Joined the Party!");
      await expect(toast.locator(".party-toast-role")).toHaveText("Cast · Bubblegum Bay Swimmer");

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        process.env.CAPTURE_M473_REVIEW === "1"
      ) {
        await page.waitForFunction(() => {
          const el = document.querySelector(".party-toast");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m473-party-join-toast-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      await toast.focus();
      await page.keyboard.press("Enter");
      await expect(toast).toBeHidden();

      // Phone touch 874x402: verify clean clearance against .touch-menu & zero horizontal overflow.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await recruitSueOnDock();

      await expect(toast).toBeVisible();
      const phoneBox = await toast.boundingBox();
      const touchMenuBox = await page.locator(".touch-menu").boundingBox();
      if (phoneBox === null || touchMenuBox === null) {
        throw new Error("Expected both .party-toast and .touch-menu boxes at 874x402");
      }
      expect(phoneBox.x).toBeGreaterThanOrEqual(0);
      expect(phoneBox.x + phoneBox.width).toBeLessThanOrEqual(874);
      const overlapsMenu =
        phoneBox.x < touchMenuBox.x + touchMenuBox.width &&
        phoneBox.x + phoneBox.width > touchMenuBox.x &&
        phoneBox.y < touchMenuBox.y + touchMenuBox.height &&
        phoneBox.y + phoneBox.height > touchMenuBox.y;
      expect(overlapsMenu, ".party-toast overlaps .touch-menu at 874x402").toBe(false);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        process.env.CAPTURE_M473_REVIEW === "1"
      ) {
        await page.waitForFunction(() => {
          const el = document.querySelector(".party-toast");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m473-party-join-toast-874.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      await toast.focus();
      await page.keyboard.press("Enter");
      await expect(toast).toBeHidden();
      expect(errors).toEqual([]);
    },
  );

  test(
    "Ask Maddie fires wayfinder-ping VFX, updates expression & stops badge, and pauses on hover",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Desktop 1280x720 Bedroom: multi-stop route -> determined medallion, 1 Stop, pause.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "new-game");

      const hint = page.locator(".maddie-hint");
      await expect(hint).toBeHidden();

      await page.keyboard.press("KeyH");
      await step(page, 6);

      const bedroomBurst = (await renderInfo(page)).healBurst;
      expect(bedroomBurst.active).toBe(true);
      expect(bedroomBurst.kind).toBe("wayfinder-ping");
      expect(bedroomBurst.particles).toBeGreaterThan(0);

      await expect(hint).toBeVisible();
      const medallion = hint.locator(".maddie-hint-portrait");
      await expect(medallion).toHaveAttribute("data-cast", "maddie");
      await expect(medallion).toHaveAttribute("data-expression", "determined");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(hint.locator(".maddie-hint-stops")).toHaveText("1 Stop");
      await expect(hint.locator(".maddie-hint-stops")).not.toHaveClass(/is-here/);
      await expect(hint.locator(".maddie-hint-stops")).toHaveAttribute(
        "title",
        "1 Stop away along Fae's route",
      );

      // WCAG 2.2.1 hover pause + clean resume
      await hint.hover();
      await expect(hint).toHaveClass(/is-paused/);
      await page.mouse.move(8, 8);
      await expect(hint).not.toHaveClass(/is-paused/);

      // WCAG 2.2.1 keyboard focus pause + clean resume
      await hint.locator(".maddie-hint-close").focus();
      await expect(hint).toHaveClass(/is-paused/);
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
      await expect(hint).not.toHaveClass(/is-paused/);

      // 2. Desktop 1280x720 Plaza: same-area goal -> happy medallion, ★ Right Here, ping burst.
      await resetPaused(page, "plaza");
      await expect(hint).toBeHidden();
      await walk(page, "y", 900);
      await walk(page, "x", 960);
      await page.keyboard.press("KeyH");
      await step(page, 6);

      const plazaBurst = (await renderInfo(page)).healBurst;
      expect(plazaBurst.active).toBe(true);
      expect(plazaBurst.kind).toBe("wayfinder-ping");
      expect(plazaBurst.particles).toBeGreaterThan(0);

      await expect(hint).toBeVisible();
      await expect(medallion).toHaveAttribute("data-cast", "maddie");
      await expect(medallion).toHaveAttribute("data-expression", "happy");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(hint.locator(".maddie-hint-stops")).toHaveText("★ Right Here");
      await expect(hint.locator(".maddie-hint-stops")).toHaveClass(/is-here/);
      await expect(hint.locator(".maddie-hint-stops")).toHaveAttribute(
        "title",
        "Objective is right here in this area!",
      );

      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
        await page.waitForFunction(() => {
          const el = document.querySelector(".maddie-hint");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m537-ask-maddie-wayfinder-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // 3. Phone touch 874x402 Bedroom: multi-stop bubble clears .touch-menu & HUD (0 overflow).
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await resetPaused(page, "new-game");
      await hold(page, "ArrowDown", 10);
      await hold(page, "ArrowLeft", 16);
      await page.keyboard.press("KeyH");
      await step(page, 6);

      const phoneBurst = (await renderInfo(page)).healBurst;
      expect(phoneBurst.active).toBe(true);
      expect(phoneBurst.kind).toBe("wayfinder-ping");
      expect(phoneBurst.particles).toBeGreaterThan(0);

      await expect(hint).toBeVisible();
      await expect(medallion).toHaveAttribute("data-cast", "maddie");
      await expect(medallion).toHaveAttribute("data-expression", "determined");
      await expect(medallion).toHaveAttribute("data-portrait-loaded", "true");
      await expect(hint.locator(".maddie-hint-stops")).toHaveText("1 Stop");
      await expect(hint.locator(".maddie-hint-stops")).toHaveAttribute(
        "title",
        "1 Stop away along Fae's route",
      );

      const hintBox = await hint.boundingBox();
      const touchMenuBox = await page.locator(".touch-menu").boundingBox();
      const vitalsBox = await page.locator(".overworld-vitals").boundingBox();
      if (hintBox === null || touchMenuBox === null || vitalsBox === null) {
        throw new Error(
          "Expected .maddie-hint, .touch-menu, and .overworld-vitals boxes at 874x402",
        );
      }
      expect(hintBox.x).toBeGreaterThanOrEqual(0);
      expect(hintBox.x + hintBox.width).toBeLessThanOrEqual(874);
      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
      expect(overlaps(hintBox, touchMenuBox), ".maddie-hint overlaps .touch-menu at 874x402").toBe(
        false,
      );
      expect(
        overlaps(hintBox, vitalsBox),
        ".maddie-hint overlaps .overworld-vitals at 874x402",
      ).toBe(false);
      const overflowX = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflowX).toBe(false);

      if (process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1") {
        await page.waitForFunction(() => {
          const el = document.querySelector(".maddie-hint");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m537-ask-maddie-wayfinder-874.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      await page.keyboard.press("Escape");
      await expect(hint).toBeHidden();
      expect(errors).toEqual([]);
    },
  );

  test(
    "Overworld Heal Toast shows hairline countdown strip, pauses on hover/focus, and dismisses",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      const seeded = await page.evaluate(async () => {
        const isObj = (v: unknown): v is Record<string, unknown> =>
          typeof v === "object" && v !== null && !Array.isArray(v);
        const raw = window.__cloverhollow?.save.exportBackup?.();
        if (raw === undefined) return false;
        const env: unknown = JSON.parse(raw);
        if (!isObj(env) || typeof env.save !== "string") return false;
        const payload: unknown = JSON.parse(env.save);
        if (!isObj(payload) || !isObj(payload.state)) return false;
        const st = payload.state;
        st.area = "plaza";
        st.player = { x: 690, y: 640 };
        st.facing = "down";
        st.life = 3;
        st.magic = 1;
        st.dialogue = null;
        const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
        return res === true;
      });
      expect(seeded).toBe(true);
      await step(page, 2);

      const startTick = await page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0);
      await resume(page);
      await expect
        .poll(() => page.evaluate(() => window.__cloverhollow?.getState().tick ?? 0))
        .toBeGreaterThanOrEqual(startTick + 3);

      const toast = page.locator(".overworld-heal-toast");
      await expect(toast).toBeHidden();

      // Verify Overworld Vitals HUD exposes W3C ARIA 1.2 role="meter" on Life, Energy & Magic.
      const vitalMeters = page.locator(
        '.overworld-vitals .overworld-vitals-row[role="meter"][aria-valuetext]',
      );
      await expect(vitalMeters).toHaveCount(3);
      await expect(vitalMeters.nth(0)).toHaveAttribute("aria-valuetext", "3/5");
      await expect(vitalMeters.nth(0)).toHaveAttribute("aria-label", "Life 3 of 5");
      await expect(vitalMeters.nth(1)).toHaveAttribute("aria-valuetext", "5/5");
      await expect(vitalMeters.nth(1)).toHaveAttribute("aria-label", "Energy 5 of 5");
      await expect(vitalMeters.nth(2)).toHaveAttribute("aria-valuetext", "1/4");
      await expect(vitalMeters.nth(2)).toHaveAttribute("aria-label", "Magic 1 of 4");

      // Focus the toast in the frame it appears: that pauses its countdown, which a slow
      // CI runner could otherwise outlast while reading it.
      await Promise.all([
        page.waitForFunction(() => {
          const el = document.querySelector<HTMLElement>(".overworld-heal-toast");
          if (el === null || el.hidden) return false;
          el.focus();
          return el.classList.contains("is-paused");
        }, undefined, { polling: "raf", timeout: 30_000 }),
        page.keyboard.press("Enter", { delay: 45 }),
      ]);

      await expect(toast).toBeVisible();
      await expect(toast).toHaveText("Rested! Life & Magic full");
      await expect(vitalMeters.nth(0)).toHaveAttribute("aria-valuetext", "5/5");
      await expect(vitalMeters.nth(2)).toHaveAttribute("aria-valuetext", "4/4");
      await expect(toast).toHaveAttribute("tabindex", "0");
      await expect(toast).toHaveAttribute("title", "Click or press Enter to dismiss");
      await expect(toast.locator(".overworld-heal-toast-fae")).toHaveAttribute(
        "data-portrait-loaded",
        "true",
      );
      await expect(toast.locator(".toast-pause-bar")).toBeVisible();
      await expect(toast.locator(".toast-pause-fill")).toHaveCount(1);

      // WCAG 2.2.1 hover pause + clean resume on overworld heal toast
      await toast.hover();
      await toast.blur();
      await expect(toast).toHaveClass(/is-paused/);
      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForFunction(() => {
          const el = document.querySelector(".overworld-heal-toast");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m552-heal-toast-pause-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
      await page.mouse.move(8, 8);
      await expect(toast).not.toHaveClass(/is-paused/);

      // WCAG 2.2.1 focus pause + WCAG 2.1.1 Enter dismiss
      await toast.focus();
      await expect(toast).toHaveClass(/is-paused/);
      await page.keyboard.press("Enter");
      await expect(toast).toBeHidden();
      expect(errors).toEqual([]);
    },
  );

  test(
    "Area Arrival Banner shows live Wild Critters & Star Gem chips and hides Gem once found",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const enterBayFromCottage = async (opts: {
        gemFound: boolean;
        stickers: readonly string[];
      }): Promise<void> => {
        await resetPaused(page, "bay");
        const seeded = await page.evaluate(
          async ({ gemFound, stickers }) => {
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
            inkObj.variablesState.gem_bay = gemFound;
            inkObj.variablesState.sue_joined = true;
            st.ink = JSON.stringify(inkObj);
            st.area = "sue-cottage";
            st.player = { x: 255, y: 510 };
            st.facing = "left";
            st.dialogue = null;
            st.wild = [];
            st.stickers = [...stickers];
            st.cutscenesSeen = ["sue-bay-intro"];
            delete st.cutscene;
            const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
            return res === true;
          },
          { gemFound: opts.gemFound, stickers: opts.stickers },
        );
        expect(seeded).toBe(true);
        await step(page, 2);
        await hold(page, "ArrowLeft", 30);
        for (let i = 0; i < 60; i += 1) {
          const st = await readState(page);
          if (st.area === "bay" && st.transition === null) break;
          await step(page, 1);
        }
        expect((await readState(page)).area).toBe("bay");
        await step(page, 24);
      };

      const checkBannerBounds = async (viewportWidth: number): Promise<void> => {
        const banner = page.locator(".area-banner");
        const bannerBox = await banner.boundingBox();
        if (bannerBox === null) throw new Error("Expected .area-banner bounding box");
        expect(bannerBox.x).toBeGreaterThanOrEqual(0);
        expect(bannerBox.x + bannerBox.width).toBeLessThanOrEqual(viewportWidth);
        const overflowX = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflowX).toBe(false);

        const tagBoxes = await banner.locator(".area-banner-tag").evaluateAll((nodes) =>
          nodes.map((n) => {
            const r = n.getBoundingClientRect();
            return { x: r.x, right: r.right, width: r.width };
          }),
        );
        for (const tagBox of tagBoxes) {
          expect(tagBox.x).toBeGreaterThanOrEqual(bannerBox.x - 1);
          expect(tagBox.right).toBeLessThanOrEqual(bannerBox.x + bannerBox.width + 1);
        }

        const vitals = page.locator(".overworld-vitals");
        if (await vitals.isVisible()) {
          const vBox = await vitals.boundingBox();
          if (vBox !== null) {
            expect(overlaps(bannerBox, vBox), `banner overlaps vitals at ${viewportWidth}`).toBe(
              false,
            );
          }
        }
        const qaBadge = page.locator(".qa-badge");
        if (await qaBadge.isVisible()) {
          const qBox = await qaBadge.boundingBox();
          if (qBox !== null) {
            expect(overlaps(bannerBox, qBox), `banner overlaps .qa-badge at ${viewportWidth}`).toBe(
              false,
            );
          }
        }
        const touchMenu = page.locator(".touch-menu");
        if (await touchMenu.isVisible()) {
          const mBox = await touchMenu.boundingBox();
          if (mBox !== null) {
            expect(
              overlaps(bannerBox, mBox),
              `banner overlaps .touch-menu at ${viewportWidth}`,
            ).toBe(false);
          }
        }
      };

      const banner = page.locator(".area-banner");

      // 1. Desktop 1280x720: unfound Star Gem + 1/3 calmed critters -> all 5 chips visible.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await enterBayFromCottage({ gemFound: false, stickers: ["bay-bluebird"] });

      await expect(banner).toBeVisible();
      await expect(banner).toHaveAttribute("data-biome", "coast");
      await expect(banner.locator(".area-banner-title")).toHaveText("Bubblegum Bay");
      await expect(banner.locator('.area-banner-tag[data-tag-kind="rest"]')).toHaveText("☕ Rest");
      await expect(banner.locator('.area-banner-tag[data-tag-kind="bus"]')).toHaveText("🚌 Bus");
      const crittersChip = banner.locator('.area-banner-tag[data-tag-kind="critters"]');
      await expect(crittersChip).toHaveText("🐾 1/3 Critters");
      await expect(crittersChip).not.toHaveClass(/is-done/);
      await expect(banner.locator('.area-banner-tag[data-tag-kind="gem"]')).toHaveText(
        "💎 Star Gem",
      );
      await checkBannerBounds(1280);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForFunction(() => {
          const el = document.querySelector(".area-banner");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m573-area-banner-chips-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // 2. Desktop 1280x720 after Star Gem collected & all 3 Bay critters calmed: Gem vanishes!
      await enterBayFromCottage({
        gemFound: true,
        stickers: ["lifeguard", "bay-bluebird", "fountain-frog"],
      });
      await expect(banner).toBeVisible();
      await expect(banner.locator('.area-banner-tag[data-tag-kind="gem"]')).toHaveCount(0);
      await expect(crittersChip).toHaveText("✓ 3/3 Critters");
      await expect(crittersChip).toHaveClass(/is-done/);

      // 3. Phone touch 874x402: all 4 chips wrap cleanly without clipping or HUD/touch overlap.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await enterBayFromCottage({ gemFound: false, stickers: ["bay-bluebird"] });

      await expect(banner).toBeVisible();
      await expect(crittersChip).toHaveText("🐾 1/3 Critters");
      await expect(banner.locator('.area-banner-tag[data-tag-kind="gem"]')).toHaveText(
        "💎 Star Gem",
      );
      await checkBannerBounds(874);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForFunction(() => {
          const el = document.querySelector(".area-banner");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m573-area-banner-chips-874.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      expect(errors).toEqual([]);
    },
  );

  test(
    "petting befriended Pond Pup blooms sanctuary-pet heart burst and Maddie blooms maddie-pet",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");

      const seeded = await page.evaluate(async () => {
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
        inkObj.variablesState.pup_friend = true;
        inkObj.variablesState.pup_with_me = true;
        st.ink = JSON.stringify(inkObj);
        st.area = "plaza";
        st.player = { x: 845, y: 405 };
        st.facing = "right";
        st.dialogue = null;
        st.wild = [];
        if (isObj(st.critters)) st.critters["fountain-frog"] = "calm";
        st.party = [
          {
            id: "pond-pup",
            xp: 0,
            x: 902,
            y: 405,
            facing: "left",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          },
          {
            id: "maddie",
            xp: 0,
            x: 785,
            y: 405,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [],
          },
        ];
        const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
        return res === true;
      });
      expect(seeded).toBe(true);
      await step(page, 4);

      // Facing right -> pet Pond Pup -> blooms "sanctuary-pet" heart-and-sparkle burst!
      await press(page, "Enter");
      await step(page, 5);
      const pupBurst = (await renderInfo(page)).healBurst;
      expect(pupBurst.active).toBe(true);
      expect(pupBurst.kind).toBe("sanctuary-pet");
      expect(pupBurst.particles).toBeGreaterThan(0);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m576-companion-pet-burst-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Let burst finish, turn left to face Maddie, and verify "maddie-pet" burst still fires!
      await step(page, 40);
      await hold(page, "ArrowLeft", 3);
      await step(page, 1);
      await press(page, "Enter");
      await step(page, 5);
      const maddieBurst = (await renderInfo(page)).healBurst;
      expect(maddieBurst.active).toBe(true);
      expect(maddieBurst.kind).toBe("maddie-pet");
      expect(maddieBurst.particles).toBeGreaterThan(0);
      expect(errors).toEqual([]);
    },
  );

  test(
    "Enchanted Forest triggers starlight-gaze sky play under clear sky & stops on Reduced Motion",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-weather-mode");
        localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
      });

      const seeded = await page.evaluate(async () => {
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
        inkObj.variablesState.sue_joined = true;
        inkObj.variablesState.jordan_joined = true;
        inkObj.variablesState.seal_open = true;
        inkObj.variablesState.found_mist_way = true;
        st.ink = JSON.stringify(inkObj);
        st.area = "enchanted";
        st.tick = 12;
        st.player = { x: 760, y: 550 };
        st.facing = "down";
        st.dialogue = null;
        st.wild = [];
        delete st.cutscene;
        st.cutscenesSeen = ["milo-hood-drop", "sue-bay-intro", "jordan-pass-intro"];
        st.party = [
          {
            id: "sue",
            xp: 0,
            x: 708,
            y: 550,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 40,
            trail: [],
          },
          {
            id: "jordan",
            xp: 0,
            x: 656,
            y: 550,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 40,
            trail: [],
          },
          {
            id: "maddie",
            xp: 0,
            x: 604,
            y: 550,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 40,
            trail: [],
          },
        ];
        const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
        return res === true;
      });
      expect(seeded).toBe(true);

      // Step to tick 14 (peak of Maddie's starlight-gaze window in Enchanted Forest clear sky)
      await step(page, 2);
      const liveState = await readState(page);
      expect(liveState.area).toBe("enchanted");
      expect(liveState.tick).toBe(14);
      const liveInfo = await renderInfo(page);
      expect(liveInfo.microDelights.activeCompanionSkyPlays).toBeGreaterThanOrEqual(1);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m637-enchanted-starlight-gaze-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Under Reduced Motion (still inside tick 15 of Maddie's [0..27] window), sky play is 0!
      try {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await step(page, 1);
        const rmInfo = await renderInfo(page);
        expect(rmInfo.microDelights.activeCompanionSkyPlays).toBe(0);

        await page.emulateMedia({ reducedMotion: "no-preference" });
        await step(page, 1);
        const restoredInfo = await renderInfo(page);
        expect(restoredInfo.microDelights.activeCompanionSkyPlays).toBeGreaterThanOrEqual(1);
      } finally {
        await page.emulateMedia({ reducedMotion: "no-preference" });
      }
      expect(errors).toEqual([]);
    },
  );

  test(
    "all adopted animal companions snooze with staggered Zzz bubbles beside Maddie & wake on move",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "plaza");
      await page.evaluate(() => {
        localStorage.removeItem("cloverhollow-weather-mode");
        localStorage.removeItem("CapacitorStorage.cloverhollow-weather");
      });

      const seeded = await page.evaluate(async () => {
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
        inkObj.variablesState.ate_breakfast = true;
        inkObj.variablesState.club_open = true;
        inkObj.variablesState.pup_friend = true;
        inkObj.variablesState.pup_with_me = true;
        inkObj.variablesState.bunny_friend = true;
        inkObj.variablesState.bunny_with_me = true;
        st.ink = JSON.stringify(inkObj);
        st.area = "park";
        st.tick = 2;
        st.player = { x: 840, y: 690 };
        st.facing = "right";
        st.dialogue = null;
        st.wild = [];
        delete st.cutscene;
        st.party = [
          {
            id: "maddie",
            xp: 0,
            x: 780,
            y: 690,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [{ x: 780, y: 690 }, { x: 840, y: 690 }],
          },
          {
            id: "pond-pup",
            xp: 0,
            x: 720,
            y: 690,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [{ x: 720, y: 690 }, { x: 780, y: 690 }],
          },
          {
            id: "ribbon-bunny",
            xp: 0,
            x: 660,
            y: 690,
            facing: "right",
            motion: { distance: 0, moving: false },
            stillTicks: 0,
            trail: [{ x: 660, y: 690 }, { x: 720, y: 690 }],
          },
        ];
        const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
        return res === true;
      });
      expect(seeded).toBe(true);

      // Stand still for 280 ticks (> 4s settle + nap threshold) so all 3 pets drift off to nap.
      await step(page, 280);
      const napping = await readState(page);
      expect(napping.area).toBe("park");
      expect(napping.party.map((m) => m.id)).toEqual(["maddie", "pond-pup", "ribbon-bunny"]);
      for (const member of napping.party) {
        expect(member.stillTicks).toBeGreaterThanOrEqual(240);
      }
      const napInfo = await renderInfo(page);
      expect(napInfo.party.find((m) => m.id === "maddie")?.animation).toBe("pose_nap");
      expect(napInfo.microDelights.activeCompanionSkyPlays).toBe(0);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.screenshot({
          path: "art/review/m640-pet-companion-naps-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Real key movement wakes Fae and all napping animal companions immediately.
      await hold(page, "ArrowRight", 42);
      const awake = await readState(page);
      for (const member of awake.party) {
        expect(member.stillTicks).toBeLessThan(240);
      }
      const awakeInfo = await renderInfo(page);
      expect(awakeInfo.party.find((m) => m.id === "maddie")?.animation).not.toBe("pose_nap");
      expect(errors).toEqual([]);
    },
  );

  test(
    "Area Arrival Banner celebrates 100% mastered area with golden chip, role=status & tooltips",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const overlaps = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ): boolean =>
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;

      const enterMasteredBay = async (): Promise<void> => {
        await resetPaused(page, "bay");
        const seeded = await page.evaluate(async () => {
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
          inkObj.variablesState.gem_bay = true;
          inkObj.variablesState.sue_joined = true;
          st.ink = JSON.stringify(inkObj);
          st.area = "sue-cottage";
          st.player = { x: 255, y: 510 };
          st.facing = "left";
          st.dialogue = null;
          st.wild = [];
          st.stickers = ["lifeguard", "bay-bluebird", "fountain-frog"];
          st.cutscenesSeen = ["sue-bay-intro"];
          delete st.cutscene;
          const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
          return res === true;
        });
        expect(seeded).toBe(true);
        await step(page, 2);
        await hold(page, "ArrowLeft", 30);
        for (let i = 0; i < 60; i += 1) {
          const st = await readState(page);
          if (st.area === "bay" && st.transition === null) break;
          await step(page, 1);
        }
        expect((await readState(page)).area).toBe("bay");
        await step(page, 24);
      };

      const assertMasteredBanner = async (viewportWidth: number): Promise<void> => {
        const banner = page.locator('.area-banner[role="status"][aria-label]');
        await expect(banner).toBeVisible();
        await expect(banner).toHaveAttribute("aria-label", /Bubblegum Bay/);
        await expect(banner.locator('.area-banner-tag[data-tag-kind="gem"]')).toHaveCount(0);

        const expectedTooltips: readonly [string, string, string][] = [
          ["rest", "☕ Rest", "Cozy Rest Spot — press Z or Enter to sit & refresh"],
          ["bus", "🚌 Bus", "Star-Line Bus Stop — fast travel across Cloverhollow"],
          ["critters", "✓ 3/3 Critters", "All wild critters calmed in this area!"],
          [
            "mastered",
            "★ Area Mastered",
            "100% mastered! Every puzzle, critter & Star Gem in this area is complete.",
          ],
        ];
        for (const [kind, text, tip] of expectedTooltips) {
          const chip = banner.locator(`.area-banner-tag[data-tag-kind="${kind}"]`);
          await expect(chip).toHaveText(text);
          await expect(chip).toHaveAttribute("title", tip);
        }
        await expect(banner.locator('.area-banner-tag[data-tag-kind="mastered"]')).toHaveClass(
          /is-done/,
        );

        const bannerBox = await banner.boundingBox();
        if (bannerBox === null) throw new Error("Expected mastered .area-banner bounding box");
        expect(bannerBox.x).toBeGreaterThanOrEqual(0);
        expect(bannerBox.x + bannerBox.width).toBeLessThanOrEqual(viewportWidth);
        const overflowX = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(overflowX).toBe(false);

        const tagBoxes = await banner.locator(".area-banner-tag").evaluateAll((nodes) =>
          nodes.map((n) => {
            const r = n.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height };
          }),
        );
        expect(tagBoxes).toHaveLength(4);
        for (let i = 0; i < tagBoxes.length; i += 1) {
          const a = tagBoxes[i];
          if (a === undefined) continue;
          expect(a.x).toBeGreaterThanOrEqual(bannerBox.x - 1);
          expect(a.x + a.width).toBeLessThanOrEqual(bannerBox.x + bannerBox.width + 1);
          for (let j = i + 1; j < tagBoxes.length; j += 1) {
            const b = tagBoxes[j];
            if (b === undefined) continue;
            expect(overlaps(a, b), `chips ${i} & ${j} overlap at ${viewportWidth}`).toBe(false);
          }
        }
        for (const sel of [".overworld-vitals", ".qa-badge", ".touch-menu"]) {
          const other = page.locator(sel);
          if (await other.isVisible()) {
            const box = await other.boundingBox();
            if (box !== null) {
              expect(overlaps(bannerBox, box), `banner overlaps ${sel} at ${viewportWidth}`).toBe(
                false,
              );
            }
          }
        }
      };

      // 1. Desktop 1280x720: 100% mastered Bubblegum Bay banner + golden chip + tooltips.
      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await enterMasteredBay();
      await assertMasteredBanner(1280);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForFunction(() => {
          const el = document.querySelector(".area-banner");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m656-area-banner-mastered-1280.jpg",
          type: "jpeg",
          quality: 90,
        });
      }

      // Banner hides cleanly after ~150 ticks and removes aria-label.
      await step(page, 140);
      await expect(page.locator(".area-banner")).toBeHidden();
      await expect(page.locator(".area-banner")).not.toHaveAttribute("aria-label");

      // 2. Phone touch 874x402: golden chip wraps cleanly with zero HUD/touch overlap.
      await page.setViewportSize({ width: 874, height: 402 });
      await page.goto("./classic.html?touch=1");
      await page.waitForFunction(() => Boolean(window.__cloverhollow));
      await enterMasteredBay();
      await assertMasteredBanner(874);

      if (
        process.env.CLOVERHOLLOW_REVIEW_SHOTS === "1" &&
        testInfo.project.name === "chromium"
      ) {
        await page.waitForFunction(() => {
          const el = document.querySelector(".area-banner");
          return el instanceof HTMLElement && parseFloat(getComputedStyle(el).opacity) >= 0.99;
        });
        await page.screenshot({
          path: "art/review/m656-area-banner-mastered-874.jpg",
          type: "jpeg",
          quality: 90,
        });
      }
      expect(errors).toEqual([]);
    },
  );
});
