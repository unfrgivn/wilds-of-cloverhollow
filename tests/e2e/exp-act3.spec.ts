import { expect, test, type Page } from "@playwright/test";
import {
  longFlowTimeout,
  openHarness,
  readState,
  renderInfo,
  resetPaused,
  step,
  walk,
} from "./helpers";

test.describe.configure({ timeout: longFlowTimeout });

async function seedAct3State(
  page: Page,
  options: {
    area: string;
    x: number;
    y: number;
    facing?: "up" | "down" | "left" | "right";
    variables: Record<string, boolean>;
    puzzles?: Record<string, boolean>;
  },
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
    for (const [k, v] of Object.entries(opts.variables)) {
      vars[k] = v;
    }
    st.ink = JSON.stringify(inkObj);
    st.area = opts.area;
    st.player = { x: opts.x, y: opts.y };
    st.facing = opts.facing ?? "down";
    st.wild = [];
    const makeFriend = (id: string, dx: number): Record<string, unknown> => ({
      id,
      xp: 360,
      x: opts.x + dx,
      y: opts.y,
      facing: st.facing,
      motion: { distance: 0, moving: false },
      stillTicks: 0,
      trail: [],
    });
    st.party = [makeFriend("maddie", -20), makeFriend("sue", -40), makeFriend("jordan", -60)];
    if (opts.puzzles !== undefined) st.puzzles = opts.puzzles;
    const res = await window.__cloverhollow?.save.importBackup?.(JSON.stringify(payload));
    return res === true;
  }, options);
  expect(ok).toBe(true);
  await step(page, 4);
}

async function finishTransition(page: Page): Promise<void> {
  for (let i = 0; i < 45; i += 1) {
    const st = await readState(page);
    if (st.transition === null) break;
    await step(page, 2);
  }
  await step(page, 3);
}

test.describe("Act 3 Expansion: 4-Room Crystal Cavern, Hot Springs & Ancient Hollow", () => {
  test("real keys: traverses cavern -> cavern-mirrors -> cavern-resonance -> cavern-heart", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "cavern");

    await seedAct3State(page, {
      area: "cavern",
      x: 1300,
      y: 455,
      facing: "right",
      variables: {
        has_lantern: true,
        has_lasso: true,
        has_flute: true,
        sue_joined: true,
        jordan_joined: true,
        cavern_bridge_lit: true,
        cavern_mirrors_solved: true,
        cavern_resonance_solved: true,
      },
      puzzles: { "cavern-resonance-vault": true },
    });

    // Walk into Hall of UV Prisms via cavern's deep-cavern archway.
    await walk(page, "x", 1365);
    await finishTransition(page);
    const mirrorsState = await readState(page);
    expect(mirrorsState.area).toBe("cavern-mirrors");
    const mirrorsInfo = await renderInfo(page);
    expect(mirrorsInfo.area).toBe("cavern-mirrors");
    expect(mirrorsInfo.atmosphereParticles).toBeGreaterThan(0);

    // Toggle Blacklight Lantern with real key 'l' to light the UV prism emitters.
    await page.keyboard.down("l");
    await step(page, 2);
    await page.keyboard.up("l");
    await step(page, 3);
    const litInfo = await renderInfo(page);
    expect(litInfo.lantern.on).toBe(true);

    // Save a visual review screenshot of cavern-mirrors for vision inspection.
    await page.screenshot({
      path: "art/review/exp-act3-cavern-mirrors-e2e.jpg",
      type: "jpeg",
      quality: 88,
    });

    // Walk across Hall of UV Prisms into Chime Waterfall Vault (cavern-resonance).
    await walk(page, "x", 1235);
    await walk(page, "y", 385);
    await finishTransition(page);
    const resState = await readState(page);
    expect(resState.area).toBe("cavern-resonance");
    const resInfo = await renderInfo(page);
    expect(resInfo.area).toBe("cavern-resonance");
    expect(resInfo.atmosphereParticles).toBeGreaterThan(0);

    // Walk into Geode Heart Chamber (cavern-heart) and confirm Quartz Guardian Stag renders.
    await walk(page, "y", 900);
    await walk(page, "x", 1475);
    await finishTransition(page);
    const heartState = await readState(page);
    expect(heartState.area).toBe("cavern-heart");
    const heartInfo = await renderInfo(page);
    expect(heartInfo.area).toBe("cavern-heart");
    expect(heartInfo.critters.some((c) => c.kind === "quartz-guardian")).toBe(true);
  });

  test("real keys: traverses pass -> hot-springs and woods -> ancient-hollow (§1.2 safe)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "pass");

    // Enter Pinecone Hot Springs from Pinecone Pass with lodge_open = true.
    await seedAct3State(page, {
      area: "pass",
      x: 1385,
      y: 880,
      facing: "down",
      variables: {
        has_lantern: true,
        has_lasso: true,
        has_flute: true,
        sue_joined: true,
        jordan_joined: true,
        lodge_open: true,
      },
    });
    await walk(page, "y", 945);
    await finishTransition(page);
    const springsState = await readState(page);
    expect(springsState.area).toBe("hot-springs");
    const springsInfo = await renderInfo(page);
    expect(springsInfo.area).toBe("hot-springs");
    expect(springsInfo.critters.some((c) => c.kind === "ski-captain")).toBe(true);

    // Enter The Ancient Hollow from Whispering Woods with clubhouse_claimed = true.
    await seedAct3State(page, {
      area: "woods",
      x: 300,
      y: 505,
      facing: "up",
      variables: {
        has_lantern: true,
        has_lasso: true,
        has_flute: true,
        sue_joined: true,
        jordan_joined: true,
        clubhouse_claimed: true,
      },
    });
    await walk(page, "y", 445);
    await finishTransition(page);
    const hollowState = await readState(page);
    expect(hollowState.area).toBe("ancient-hollow");
    const hollowInfo = await renderInfo(page);
    expect(hollowInfo.area).toBe("ancient-hollow");
    expect(hollowInfo.atmosphereParticles).toBeGreaterThan(0);

    // Walk west out of the entrance lane, then south-west to the origami rocket clue.
    await walk(page, "x", 1120);
    await walk(page, "y", 780);
    await walk(page, "x", 555);
    await page.keyboard.down("ArrowLeft");
    await step(page, 2);
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.down("Enter");
    await step(page, 2);
    await page.keyboard.up("Enter");
    await step(page, 6);
    const clueState = await readState(page);
    expect(clueState.dialogue?.knot).toBe("hollow_origami_rocket");
    expect((clueState.dialogue?.text ?? "").toLowerCase()).not.toContain("milo");
  });
});
