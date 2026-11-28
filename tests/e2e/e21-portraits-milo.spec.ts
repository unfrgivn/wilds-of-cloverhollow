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
import type { PortraitExpression } from "../../src/ui/portraits";
import type { SpeakerSide } from "../../src/ui/sticker";

test.describe.configure({ timeout: longFlowTimeout });

async function openQaPaused(page: Page, pack: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`./?qa=${pack}`);
  await page.waitForFunction(() => Boolean(window.__cloverhollow));
  await page.evaluate(() => window.__cloverhollow?.pause());
  await step(page, 2);
}

async function tapKey(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await step(page, 1);
  await page.keyboard.up(key);
  await step(page, 1);
}

async function captureReview(
  page: Page,
  projectName: string,
  filename: string,
): Promise<void> {
  if (process.env.CLOVERHOLLOW_REVIEW_SHOTS !== "1" || projectName !== "chromium") return;
  await page.waitForTimeout(280);
  await page.screenshot({
    path: `captures/e2e-review/${filename}`,
    type: "jpeg",
    quality: 90,
  });
}

const WAVE_D_GALLERY_SHOWCASE: readonly {
  speaker: string;
  castId: string;
  expression: PortraitExpression;
  accent: "school" | "town" | "friend";
  side: SpeakerSide;
  text: string;
}[] = [
  {
    speaker: "Chef Mateo",
    castId: "taco-chef",
    expression: "happy",
    accent: "town",
    side: "right",
    text: "Fresh salsa, crisp shells, and not a drop of purple fizz!",
  },
  {
    speaker: "Mr. Bell",
    castId: "principal",
    expression: "determined",
    accent: "school",
    side: "right",
    text: "Cloverhollow School stands ready for a calm, gold-star morning!",
  },
  {
    speaker: "Mr. Pip",
    castId: "arcade-keeper",
    expression: "surprised",
    accent: "town",
    side: "right",
    text: "Whoa! Somebody beat the Star Racer high score again?!",
  },
  {
    speaker: "Mrs. Flurry",
    castId: "lodge-keeper",
    expression: "worried",
    accent: "town",
    side: "right",
    text: "Oh my stars, Biscuit wandered into the snowdrifts again!",
  },
  {
    speaker: "Ms. Coral",
    castId: "lifeguard",
    expression: "neutral",
    accent: "town",
    side: "right",
    text: "Tide's calm and the bay breeze is steady today, Fae.",
  },
  {
    speaker: "Ms. Rowan",
    castId: "art-teacher",
    expression: "happy",
    accent: "school",
    side: "right",
    text: "The easels are fresh and the watercolor jars are ready!",
  },
  {
    speaker: "Coach Ash",
    castId: "coach",
    expression: "determined",
    accent: "school",
    side: "left",
    text: "Stretch it out, team! Good form starts with a deep breath!",
  },
  {
    speaker: "Buster",
    castId: "buster",
    expression: "neutral",
    accent: "town",
    side: "right",
    text: "All aboard the Cloverhollow bus! Next stop, Bubblegum Bay.",
  },
  {
    speaker: "Ranger Fern",
    castId: "fern",
    expression: "happy",
    accent: "town",
    side: "right",
    text: "Every calm critter has a quiet perch waiting in the meadow.",
  },
  {
    speaker: "Rosie",
    castId: "rosie",
    expression: "surprised",
    accent: "friend",
    side: "left",
    text: "Psst, Fae! Somebody in a purple hood just peeked in the door!",
  },
  {
    speaker: "Grocer Pippin",
    castId: "pippin",
    expression: "worried",
    accent: "town",
    side: "right",
    text: "Mind the apple pyramid — one wobble and they'll roll to the fountain!",
  },
  {
    speaker: "Scooper Penny",
    castId: "penny",
    expression: "happy",
    accent: "town",
    side: "right",
    text: "Double-scoop mint swirl coming right up, fresh from the parlor!",
  },
];

test.describe("E21: Art Wave D1 Full Cast Portraits & Art Wave D2 Milo Poses", () => {
  test(
    "renders Wave D1 mini-boss & townsfolk expressions in sticker gallery",
    { tag: "@smoke" },
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto("/cloverhollow/ui-gallery.html?state=short&insets=0,0,0,0");
      await page.waitForFunction(
        () => document.querySelector("#gallery[data-ready='true']") !== null,
      );

      for (const entry of WAVE_D_GALLERY_SHOWCASE) {
        await page.evaluate(async (item) => {
          const response = await fetch("assets/portraits/portraits-cast.json");
          const sheet: {
            frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
            meta: { image: string; size: { w: number; h: number } };
          } = await response.json();
          const frameName = `${item.castId}_${item.expression}`;
          const rect = sheet.frames[frameName]?.frame;
          if (rect === undefined) throw new Error(`Missing Wave D1 portrait frame ${frameName}`);
          const src = `assets/portraits/${sheet.meta.image}`;
          const img = new Image();
          img.src = src;
          await img.decode();
          window.__stickerGallery.render({
            speaker: item.speaker,
            text: item.text,
            revealed: 999,
            choices: [],
            selected: -1,
            canAdvance: true,
            accent: item.accent,
            expression: item.expression,
            speakerSide: item.side,
            portrait: {
              src,
              frame: rect,
              atlas: sheet.meta.size,
            },
          });
        }, entry);

        await expect(page.locator(".sticker-dialogue")).toBeVisible();
        await expect(page.locator(".sticker-dialogue")).toHaveClass(/has-portrait/);
        await expect(page.locator(".sticker-portrait")).toHaveAttribute(
          "data-expression",
          entry.expression,
        );
        const bg = await page
          .locator(".sticker-portrait-img")
          .evaluate((el) => getComputedStyle(el).backgroundImage);
        expect(bg).toContain("portraits-cast.webp");
      }

      expect(errors).toEqual([]);
    },
  );

  test(
    "live gameplay real keys: mini-boss portraits from portraits-cast.webp and Milo 6-pose sheet",
    { tag: "@smoke" },
    async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      // 1. Live Overworld Mini-Boss Dialogue: Calm Mrs. Flurry in Pinecone Pass (qa=lodge)
      await openQaPaused(page, "lodge");
      await walk(page, "x", 150);
      for (let i = 0; i < 40; i += 1) {
        const st = await readState(page);
        if (st.area === "pass" && st.transition === null) break;
        await step(page, 4);
      }
      expect((await readState(page)).area).toBe("pass");
      await walk(page, "x", 1255);
      await walk(page, "y", 590);
      await page.keyboard.down("ArrowRight");
      await step(page, 2);
      await page.keyboard.up("ArrowRight");
      await tapKey(page, "z");
      await step(page, 20);
      // Reveal full line so the review screenshot shows complete crisp text & portrait.
      await tapKey(page, "z");
      await step(page, 2);

      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      await expect(page.locator(".sticker-dialogue")).toHaveClass(/has-portrait/);
      await expect(page.locator(".sticker-speaker")).toContainText("Mrs. Flurry");
      const flurryPortrait = await page
        .locator(".sticker-portrait-img")
        .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(flurryPortrait).toContain("portraits-cast.webp");
      await captureReview(page, testInfo.project.name, "e21-live-boss-portrait.jpg");

      // 2. Live Townsfolk Dialogue: Coach Ash in Gym (qa=gym)
      await openQaPaused(page, "gym");
      await tapKey(page, "z");
      await step(page, 16);
      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      await expect(page.locator(".sticker-speaker")).toContainText("Coach Ash");
      const coachPortrait = await page
        .locator(".sticker-portrait-img")
        .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(coachPortrait).toContain("portraits-cast.webp");

      // 3. Live Classroom: Rosie (portraits-cast.webp) + Milo 6-Pose Sheet (milo-poses.webp)
      await openHarness(page);
      await resetPaused(page, "classroom");
      // Talk to Rosie right above the classroom door first.
      await walk(page, "y", 495);
      await page.keyboard.down("ArrowUp");
      await step(page, 2);
      await page.keyboard.up("ArrowUp");
      await tapKey(page, "z");
      await step(page, 16);
      await expect(page.locator(".sticker-dialogue")).toBeVisible();
      await expect(page.locator(".sticker-speaker")).toContainText("Rosie");
      const rosiePortrait = await page
        .locator(".sticker-portrait-img")
        .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(rosiePortrait).toContain("portraits-cast.webp");
      for (let i = 0; i < 12; i += 1) {
        if (!(await renderInfo(page)).dialogue.open) break;
        await tapKey(page, "Enter");
        await step(page, 2);
      }
      expect((await renderInfo(page)).dialogue.open).toBe(false);

      // Walk to Milo and verify all 6 expressive poses live in Classroom.
      await walk(page, "y", 610);
      await walk(page, "x", 455);
      await page.keyboard.down("ArrowRight");
      await step(page, 2);
      await page.keyboard.up("ArrowRight");
      await tapKey(page, "z");
      await step(page, 24);
      await tapKey(page, "z");
      await step(page, 2);

      const miloDialogueInfo = await renderInfo(page);
      expect(miloDialogueInfo.area).toBe("classroom");
      expect(miloDialogueInfo.dialogue.open).toBe(true);
      await expect(page.locator(".sticker-speaker")).toContainText("Milo");

      const miloPoseCases: readonly [string, string][] = [
        ["pose: milo sketch", "pose_sketch"],
        ["pose: milo shy_wave", "pose_shy_wave"],
        ["pose: milo cheer", "pose_cheer"],
        ["pose: milo shock", "pose_shock"],
        ["pose: milo sit", "pose_sit"],
        ["pose: milo hood_down", "pose_hood_down"],
      ];

      for (const [tag, expectedAnim] of miloPoseCases) {
        await page.evaluate((t) => window.__cloverhollow?.previewDialogueTags?.([t]), tag);
        await step(page, 1);
        const info = await renderInfo(page);
        const miloNpc = info.npcs.find((npc) => npc.id === "milo");
        expect(miloNpc?.frame, `expected Milo frame for ${tag}`).toBe(expectedAnim);
        if (expectedAnim === "pose_sketch") {
          await captureReview(page, testInfo.project.name, "e21-live-milo-poses.jpg");
        }
      }

      // Closing dialogue clears preview tags and returns Milo cleanly to idle.
      for (let i = 0; i < 12; i += 1) {
        if (!(await renderInfo(page)).dialogue.open) break;
        await tapKey(page, "Enter");
        await step(page, 2);
      }
      const afterClose = await renderInfo(page);
      expect(afterClose.dialogue.open).toBe(false);
      const miloIdle = afterClose.npcs.find((npc) => npc.id === "milo");
      expect(miloIdle?.frame.startsWith("pose_")).toBe(false);

      expect(errors).toEqual([]);
    },
  );
});
