import { execFile } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { PortraitExpression } from "../../src/ui/portraits";
import type { SpeakerSide } from "../../src/ui/sticker";
import {
  longFlowTimeout,
  openHarness,
  readHash,
  readState,
  renderInfo,
  resetPaused,
  resume,
  step,
  walk,
} from "./helpers";

const firstLine = "Morning sun... and something sparkly over the plaza.";
const secondLine = "The fountain is fizzing pink bubbles. That's not normal.";
const laterLine = "Backpack, socks, teeth. Then I'll investigate.";
const walkPerTick = 4;
const underWindow = { x: 612, y: 338 };

type ContrastItem = { label: string; ratio: number };

type BunPlazaHoodOutput = {
  hash: string;
  tick: number;
  seen: boolean;
};

type ShowcaseEntry = {
  speaker: string;
  castId: string;
  expression: PortraitExpression;
  accent: "fae" | "family" | "friend" | "school" | "town";
  side: SpeakerSide;
  text: string;
};

const EXPRESSION_SHOWCASE: readonly ShowcaseEntry[] = [
  {
    speaker: "Fae",
    castId: "fae",
    expression: "neutral",
    accent: "fae",
    side: "center",
    text: "Morning sun over {color:teal}Cloverhollow{/color}.",
  },
  {
    speaker: "Maddie",
    castId: "maddie",
    expression: "happy",
    accent: "family",
    side: "left",
    text: "{wave}Purr!{/wave} Look at that {color:gold}{pop}golden{/pop}{/color} sparkle!",
  },
  {
    speaker: "Sue",
    castId: "sue",
    expression: "worried",
    accent: "friend",
    side: "right",
    text: "{whisper}Wait...{/whisper}{pause:10} did the {color:lavender}mist{/color} move?",
  },
  {
    speaker: "Jordan",
    castId: "jordan",
    expression: "determined",
    accent: "friend",
    side: "left",
    text: "Let's {pop}team up{/pop} and calm this {color:berry}fizz{/color}!",
  },
  {
    speaker: "Grandpa Barnaby",
    castId: "barnaby",
    expression: "surprised",
    accent: "town",
    side: "right",
    text:
      "{shake}Whoa!{/shake} A {color:gold}Star Gem{/color} right by the cafe! " +
      "<img src=x onerror=alert(1)>",
  },
];

async function hold(page: Page, key: string, ticks: number): Promise<void> {
  await page.keyboard.down(key);
  await step(page, ticks);
  await page.keyboard.up(key);
}

async function press(page: Page, key = "z"): Promise<void> {
  await page.keyboard.press(key);
  await step(page, 2);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function walkToWindow(page: Page): Promise<void> {
  const start = await readState(page);
  await hold(page, "ArrowRight", Math.round((underWindow.x - start.player.x) / walkPerTick));
  const below = await readState(page);
  await hold(page, "ArrowUp", Math.round((below.player.y - underWindow.y) / walkPerTick));
}

function dialogueParts(page: Page): {
  box: Locator;
  speaker: Locator;
  text: Locator;
  choices: Locator;
  prompt: Locator;
} {
  return {
    box: page.locator(".sticker-dialogue"),
    speaker: page.locator(".sticker-speaker"),
    text: page.locator(".sticker-text-revealed"),
    choices: page.locator(".sticker-choice"),
    prompt: page.locator(".sticker-prompt"),
  };
}

async function renderShowcaseLine(
  page: Page,
  entry: ShowcaseEntry,
  revealed = 999,
  choices: { text: string }[] = [],
): Promise<void> {
  await page.evaluate(
    async ({ item, rev, choiceList }) => {
      const response = await fetch("assets/portraits/portraits.json");
      const sheet: {
        frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
        meta: { image: string; size: { w: number; h: number } };
      } = await response.json();
      const frameName = `${item.castId}_${item.expression}`;
      const rect = sheet.frames[frameName]?.frame;
      if (rect === undefined) throw new Error(`Missing portrait frame ${frameName}`);
      const src = `assets/portraits/${sheet.meta.image}`;
      const img = new Image();
      img.src = src;
      await img.decode();
      window.__stickerGallery.render({
        speaker: item.speaker,
        text: item.text,
        revealed: rev,
        choices: choiceList,
        selected: choiceList.length > 0 ? 0 : -1,
        canAdvance: choiceList.length === 0,
        accent: item.accent,
        expression: item.expression,
        speakerSide: item.side,
        portrait: {
          src,
          frame: rect,
          atlas: sheet.meta.size,
        },
      });
    },
    { item: entry, rev: revealed, choiceList: choices },
  );
}

function isBunPlazaHoodOutput(value: unknown): value is BunPlazaHoodOutput {
  return (
    typeof value === "object" &&
    value !== null &&
    "hash" in value &&
    typeof value.hash === "string" &&
    "tick" in value &&
    typeof value.tick === "number" &&
    "seen" in value &&
    typeof value.seen === "boolean"
  );
}

function runBunPlazaHoodSim(): Promise<BunPlazaHoodOutput> {
  return new Promise((resolve, reject) => {
    execFile(
      "bun",
      ["tools/sim/cutscene-plaza-hood.ts", "--json"],
      { encoding: "utf8" },
      (error, stdout, stderr) => {
        if (error !== null) {
          reject(new Error(stderr || error.message));
          return;
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(stdout);
        } catch (err: unknown) {
          reject(err instanceof Error ? err : new Error(String(err)));
          return;
        }
        if (!isBunPlazaHoodOutput(parsed)) {
          reject(new Error(`Unexpected sim output: ${stdout}`));
          return;
        }
        resolve(parsed);
      },
    );
  });
}

async function playCutscene(page: Page, id: string): Promise<boolean> {
  return page.evaluate(async (cutsceneId) => {
    const fn = window.__cloverhollow?.cutscene?.play;
    if (fn === undefined) throw new Error("cutscene hook unavailable");
    return fn(cutsceneId);
  }, id);
}

async function stepUntilCutsceneStep(
  page: Page,
  targetStepIndex: number,
  maxTicks = 400,
): Promise<void> {
  for (let i = 0; i < maxTicks; i += 1) {
    const state = await readState(page);
    if (state.cutscene === undefined) {
      throw new Error(`Cutscene ended before stepIndex ${targetStepIndex}`);
    }
    if (state.cutscene.stepIndex >= targetStepIndex) return;
    await step(page, 1);
  }
  throw new Error(`Cutscene did not reach stepIndex ${targetStepIndex}`);
}

async function stepUntilCutsceneEnds(page: Page, maxTicks = 500): Promise<void> {
  for (let i = 0; i < maxTicks; i += 1) {
    const state = await readState(page);
    if (state.cutscene === undefined) return;
    await step(page, 1);
  }
  throw new Error("Cutscene did not finish within tick budget");
}

async function setInkFlags(
  page: Page,
  flags: Record<string, boolean | number | string>,
): Promise<void> {
  const backup = await page.evaluate((nextFlags) => {
    const isObj = (value: unknown): value is Record<string, unknown> =>
      typeof value === "object" && value !== null && !Array.isArray(value);
    const raw = window.__cloverhollow?.save.exportBackup?.();
    if (raw === undefined) return null;
    const env: unknown = JSON.parse(raw);
    if (!isObj(env) || typeof env.save !== "string") return null;
    const payload: unknown = JSON.parse(env.save);
    if (!isObj(payload) || !isObj(payload.state)) return null;
    const st = payload.state;
    if (typeof st.ink !== "string") return null;
    const inkObj: unknown = JSON.parse(st.ink);
    if (!isObj(inkObj) || !isObj(inkObj.variablesState)) return null;
    for (const [key, value] of Object.entries(nextFlags)) {
      inkObj.variablesState[key] = value;
    }
    st.ink = JSON.stringify(inkObj);
    return JSON.stringify(payload);
  }, flags);
  expect(backup).not.toBeNull();
  const imported = await page.evaluate(async (saveJson) => {
    const hook = window.__cloverhollow;
    if (hook?.save.importBackup === undefined || saveJson === null) return false;
    return hook.save.importBackup(saveJson);
  }, backup);
  expect(imported).toBe(true);
  await step(page, 2);
}

async function readDialogueToEnd(
  page: Page,
  choiceMatch?: RegExp,
): Promise<{ lines: string[]; speakers: string[] }> {
  const lines: string[] = [];
  const speakers: string[] = [];
  for (let guard = 0; guard < 120; guard += 1) {
    const state = await readState(page);
    const dlg = state.dialogue;
    if (dlg === null) break;
    if (dlg.revealed < dlg.text.length) {
      await tapKey(page, "Enter");
      continue;
    }
    if (lines[lines.length - 1] !== dlg.text) {
      lines.push(dlg.text);
      if (dlg.speaker !== null) speakers.push(dlg.speaker);
    }
    if (dlg.choices.length > 0) {
      let desired = 0;
      if (choiceMatch !== undefined) {
        const idx = dlg.choices.findIndex((text) => choiceMatch.test(text));
        if (idx >= 0) desired = idx;
      }
      while ((await readState(page)).dialogue?.selected !== desired) {
        await tapKey(page, "ArrowDown");
      }
      await tapKey(page, "Enter");
      continue;
    }
    await tapKey(page, "Enter");
  }
  return { lines, speakers };
}

test.describe("dialogue and cutscenes", () => {
  test.setTimeout(longFlowTimeout);

  test(
    "real keys drive runtime modular Ink dialogue, choices, dismiss, and journal note",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const storyResponses: { url: string; status: number }[] = [];
      const bundledStoryChunks: string[] = [];
      page.on("response", (response) => {
        const url = response.url();
        if (url.includes("assets/story/main.ink.json")) {
          storyResponses.push({ url, status: response.status() });
        }
        if (/story-content[^/]*\.js/.test(url)) {
          bundledStoryChunks.push(url);
        }
      });

      const { box, speaker, text, choices, prompt } = dialogueParts(page);
      await openHarness(page);
      expect(storyResponses.length).toBeGreaterThanOrEqual(1);
      expect(storyResponses.every((item) => item.status === 200)).toBe(true);
      expect(bundledStoryChunks).toEqual([]);

      await resetPaused(page, "new-game");
      await walkToWindow(page);
      await expect(prompt).toBeVisible();
      await expect(prompt.locator("span")).toHaveText("LOOK");

      await press(page);
      await expect(box).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.dataset.dialogue)).toBe("open");
      await expect(speaker).toHaveText("FAE", { useInnerText: true });
      await step(page, 10);
      await expect(text).not.toHaveText(firstLine);
      await press(page);
      await expect(text, "one press shows the whole line").toHaveText(firstLine);

      await press(page);
      await step(page, 10);
      await expect(choices, "no choices while the line types").toHaveCount(0);
      await step(page, 100);
      await expect(text).toHaveText(secondLine);
      await expect(choices).toHaveText([
        "Go see right now!",
        "School first, then investigate.",
      ]);
      await expect(choices.nth(0)).toHaveAttribute("aria-selected", "true");
      if (testInfo.project.name === "chromium") {
        await expect(page).toHaveScreenshot("dialogue-choices.png");
      }

      await hold(page, "ArrowDown", 1);
      await expect(choices.nth(1)).toHaveAttribute("aria-selected", "true");
      await press(page);
      await step(page, 100);
      await expect(text).toHaveText(laterLine);
      await expect(choices).toHaveCount(0);
      await press(page);
      await expect(box).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.dataset.dialogue)).toBeUndefined();

      // Open Journal via real J key and confirm the choice recorded a note.
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeVisible();
      await expect(page.locator(".journal-notes")).toContainText(
        "Check the fizzing fountain after school.",
      );
      await press(page, "j");
      await expect(page.locator(".journal-book")).toBeHidden();
    },
  );

  test("expression portraits and kinetic rich text render cleanly without overflow", async ({
    page,
  }) => {
    const viewports: readonly {
      width: number;
      height: number;
      touch: boolean;
      insets: string;
    }[] = [
      { width: 1280, height: 720, touch: false, insets: "0,0,0,0" },
      { width: 874, height: 402, touch: true, insets: "0,62,21,62" },
    ];

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const touchParam = viewport.touch ? "&touch=1" : "";
      await page.goto(
        `/cloverhollow/ui-gallery.html?state=short&insets=${viewport.insets}${touchParam}`,
      );
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );

      for (const entry of EXPRESSION_SHOWCASE) {
        await renderShowcaseLine(
          page,
          entry,
          999,
          entry.expression === "determined"
            ? [{ text: "Lead the way!" }, { text: "Check the journal first" }]
            : [],
        );

        const box = page.locator(".sticker-dialogue");
        const portrait = page.locator(".sticker-portrait");
        await expect(box).toBeVisible();
        await expect(box).toHaveClass(/has-portrait/);
        await expect(box).toHaveAttribute("data-tail", entry.side);
        await expect(portrait).toBeVisible();
        await expect(portrait).toHaveAttribute("data-expression", entry.expression);
        await expect(page.locator(".sticker-tail")).toBeVisible();

        const portraitBg = await page
          .locator(".sticker-portrait-img")
          .evaluate((el) => getComputedStyle(el).backgroundImage);
        expect(portraitBg).toContain("portraits.webp");

        const revealedText = await page.locator(".sticker-text-revealed").textContent();
        expect(revealedText).not.toContain("{shake}");
        expect(revealedText).not.toContain("{wave}");
        expect(revealedText).not.toContain("{pause:");
        expect(revealedText).not.toContain("{color:");
        await expect(page.locator(".sticker-dialogue img")).toHaveCount(0);

        const overflow = await page.evaluate(() => {
          const el = document.querySelector(".sticker-dialogue");
          if (!(el instanceof HTMLElement)) return true;
          const r = el.getBoundingClientRect();
          return r.left < 0 || r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1;
        });
        expect(overflow).toBe(false);

        if (viewport.touch) {
          const overlaps = await page.evaluate(() => {
            const intersects = (a: DOMRect, b: DOMRect): boolean =>
              a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
            const boxRect = document.querySelector(".sticker-dialogue")?.getBoundingClientRect();
            const portraitRect = document
              .querySelector(".sticker-portrait")
              ?.getBoundingClientRect();
            const buttons = [...document.querySelectorAll(".touch-menu")].map((el) =>
              el.getBoundingClientRect(),
            );
            return (
              (boxRect !== undefined && buttons.some((btn) => intersects(boxRect, btn))) ||
              (portraitRect !== undefined && buttons.some((btn) => intersects(portraitRect, btn)))
            );
          });
          expect(overlaps).toBe(false);
        }
      }

      const kineticLine: ShowcaseEntry = {
        speaker: "Fae",
        castId: "fae",
        expression: "happy",
        accent: "fae",
        side: "left",
        text:
          "{shake}Ooh!{/shake} {wave}Magic{/wave} {pop}stars{/pop} {whisper}glow{/whisper} " +
          "{color:berry}berry{/color} {color:teal}teal{/color} {color:gold}gold{/color} " +
          "{color:lavender}lavender{/color}",
      };
      await renderShowcaseLine(page, kineticLine, 999);
      await expect(page.locator(".sticker-text-revealed .rt-shake")).not.toHaveCount(0);
      await expect(page.locator(".sticker-text-revealed .rt-wave")).not.toHaveCount(0);
      await expect(page.locator(".sticker-text-revealed .rt-pop")).not.toHaveCount(0);
      await expect(page.locator(".sticker-text-revealed .rt-whisper")).toHaveCount(1);

      const contrasts = await page.evaluate((): ContrastItem[] => {
        const parse = (colour: string): number[] =>
          colour.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [0, 0, 0];
        const chan = (v: number): number => {
          const p = v / 255;
          return p <= 0.03928 ? p / 12.92 : ((p + 0.055) / 1.055) ** 2.4;
        };
        const lum = (colour: string): number => {
          const [r = 0, g = 0, b = 0] = parse(colour);
          return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
        };
        const bgEl = document.querySelector(".sticker-dialogue");
        if (bgEl === null) return [];
        const bgLum = lum(getComputedStyle(bgEl).backgroundColor);
        const selectors = [
          ".sticker-text-revealed",
          ".sticker-text-revealed .rt-whisper",
          ".sticker-text-revealed .rt-color-berry",
          ".sticker-text-revealed .rt-color-teal",
          ".sticker-text-revealed .rt-color-gold",
          ".sticker-text-revealed .rt-color-lavender",
        ];
        return selectors.map((selector) => {
          const el = document.querySelector(selector);
          const fgLum = el === null ? bgLum : lum(getComputedStyle(el).color);
          return {
            label: selector,
            ratio: (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05),
          };
        });
      });
      for (const item of contrasts) {
        expect(item.ratio, `${item.label} contrast >= 7`).toBeGreaterThanOrEqual(7);
      }
    }
  });

  test("cutscenes run deterministically matching Bun sim and skip cleanly on hold-cancel", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "plaza");

    expect(await playCutscene(page, "plaza-hood-sighting")).toBe(true);
    await stepUntilCutsceneStep(page, 2);
    await step(page, 6);

    expect(await page.evaluate(() => document.documentElement.dataset.cutscene)).toBe("open");
    const info = await renderInfo(page);
    expect(info.cutscene?.id).toBe("plaza-hood-sighting");
    expect(info.cutscene?.letterboxPx).toBe(24);
    expect(info.cutscene?.tempActors.some((actor) => actor.id === "hooded-kid")).toBe(true);
    expect(info.cutscene?.effects.some((effect) => effect.kind === "purple-fizz")).toBe(true);
    expect(info.cutscene?.emotes.some((emote) => emote.kind === "sparkle")).toBe(true);

    await stepUntilCutsceneEnds(page);
    const done = await readState(page);
    expect(done.cutscene).toBeUndefined();
    expect(done.cutscenesSeen).toContain("plaza-hood-sighting");
    expect(await page.evaluate(() => document.documentElement.dataset.cutscene)).toBeUndefined();

    const bunSim = await runBunPlazaHoodSim();
    expect(bunSim.seen).toBe(true);
    expect(await readHash(page)).toBe(bunSim.hash);
    expect(done.tick).toBe(bunSim.tick);

    // Reduced Motion snaps letterbox immediately and holding real X skips cleanly.
    await resetPaused(page, "new-game");
    await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(true));
    expect(await playCutscene(page, "dawn-wakeup")).toBe(true);
    await step(page, 1);
    expect((await renderInfo(page)).cutscene?.letterboxPx).toBe(24);
    await page.evaluate(() => window.__cloverhollow?.settings.setReducedMotion(false));

    await page.keyboard.down("x");
    await step(page, 35);
    await page.keyboard.up("x");
    const skipped = await readState(page);
    expect(skipped.cutscene).toBeUndefined();
    expect(skipped.cutscenesSeen).toContain("dawn-wakeup");
    expect(errors).toEqual([]);
  });

  test("Heart-to-Heart triggers with warm heart prompt and records its Journal memory", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await openHarness(page);
    await resetPaused(page, "new-game");
    await setInkFlags(page, { ate_breakfast: true });

    const before = await readState(page);
    expect(before.area).toBe("bedroom");

    await walk(page, "y", 485);
    await walk(page, "x", 700);
    await tapKey(page, "ArrowLeft");

    const prompt = page.locator(".sticker-prompt");
    await expect(prompt).toBeVisible();
    await expect(prompt).toHaveClass(/is-heart/);
    await expect(prompt).toHaveAttribute("data-tone", "heart");
    await expect(prompt).toContainText("HEART");

    await tapKey(page, "Enter");
    expect((await readState(page)).dialogue?.knot).toBe("h2h_fae_maddie");

    const talk = await readDialogueToEnd(page, /star cape/i);
    const joined = talk.lines.join(" ");
    expect(joined).toContain("Baby Oliver");
    expect(joined).toContain("star cape");
    expect(talk.speakers).toContain("Fae");
    expect(talk.speakers).toContain("Maddie");

    const after = await readState(page);
    expect(after.coins).toBe(before.coins + 10);
    expect(after.snacks).toBe(before.snacks + 2);

    await tapKey(page, "j");
    await expect(
      page.locator(".journal-note").filter({ hasText: /Heart-to-Heart Memory:.*Oliver/ }),
    ).toBeVisible();
    await tapKey(page, "j");
    expect(errors).toEqual([]);
  });

  test("mashing Enter through live dialogue stops at the choices", async ({ page }) => {
    const { box, text, choices } = dialogueParts(page);
    await openHarness(page);
    await resetPaused(page, "new-game");
    await walkToWindow(page);
    await tapKey(page, "Enter");
    await expect(box).toBeVisible();
    await resume(page);
    for (let count = 0; count < 25; count += 1) {
      await page.keyboard.press("Enter", { delay: 40 });
      await page.waitForTimeout(60);
    }
    await expect(text).toHaveText(secondLine);
    await expect(choices).toHaveCount(2);

    await page.waitForTimeout(600);
    await page.keyboard.press("Enter", { delay: 40 });
    await expect(choices).toHaveCount(0);
    await expect(text).not.toHaveText(secondLine);
  });

  test(
    "Storybook dialogue box exposes advance hover tooltips and clears title on choices and hide",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.setViewportSize({ width: 1280, height: 720 });
      await openHarness(page);
      await resetPaused(page, "new-game");
      await walkToWindow(page);

      const { box, choices } = dialogueParts(page);
      const advanceTap = page.locator(".dialogue-advance-tap");
      const advanceIcon = page.locator(".sticker-advance");

      // Open window dialogue with real Enter key.
      await tapKey(page, "Enter");
      await expect(box).toBeVisible();
      await expect(advanceTap).toHaveAttribute("title", "Click or press Enter to continue");
      await expect(advanceIcon).toHaveAttribute("title", "Ready to advance (Enter / Space / Z)");
      await expect(box).toHaveAttribute("title", "Click or press Enter to continue");

      // Advance with real Enter presses until choices appear; title clears on choice screen.
      for (let i = 0; i < 16; i += 1) {
        if ((await choices.count()) > 0) break;
        await tapKey(page, "Enter");
      }
      await expect(choices.first()).toBeVisible();
      await expect(box).not.toHaveAttribute("title");
      await expect(advanceTap).toBeHidden();

      // Choose the first option and finish dialogue; box hides with no lingering title.
      await tapKey(page, "Enter");
      for (let i = 0; i < 16; i += 1) {
        if (!(await box.isVisible())) break;
        await tapKey(page, "Enter");
      }
      await expect(box).toBeHidden();
      await expect(box).not.toHaveAttribute("title");
      expect(errors).toEqual([]);
    },
  );
});
