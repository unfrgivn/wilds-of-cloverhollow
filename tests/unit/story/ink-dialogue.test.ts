import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  STORY_ASSET_PATH,
  endingContentErrors,
  fetchStoryJson,
  loadBrowserContent,
  loadContent,
  loadStoryFromDisk,
  storyAssetUrl,
  storyTagErrors,
  storyTags,
  type StoryFetcher,
} from "../../../src/content/load";
import { parseScript } from "../../../src/content/script";
import * as storyMiloChecksMod from "../../../src/content/story-milo-checks";
import * as storyMiloSpecsMod from "../../../src/content/story-milo-specs";
import {
  blankInput,
  createInkState,
  createState,
  createStoryReader,
  inkFacts,
  inkVariable,
  revealCharacters,
  runInk,
  stableHash,
  startDialogue,
  step,
  type ActionFrame,
  type CutscenePose,
  type State,
} from "../../../src/core";
import { CHOICE_SETTLE_TICKS } from "../../../src/core/choice-settle";
import * as simDialogue from "../../../src/core/sim-dialogue";
import * as simDialogueOpen from "../../../src/core/sim-dialogue-open";
import { readGamePreferences, writeGamePreferences } from "../../../src/platform/game-settings";
import {
  NEUTRAL_PROSODY,
  applyExpressionProsody,
  blipFrequency,
  dialogueProsody,
  expressionVoiceModifier,
  type VoiceExpression,
} from "../../../src/platform/voices";
import {
  CHARACTER_POSE_ATLASES,
  parsePoseTags,
  poseAtlasIdForCharacter,
  selectCutsceneSpritePose,
  selectFaeOverworldPose,
  selectNpcOverworldPose,
} from "../../../src/render/animation";
import { buildSoundContext } from "../../../src/shell/feedback";
import {
  buildDialogueView,
  extractInkCurrentTags,
  extractInkExpression,
  resolveDialogueSpeakerSide,
} from "../../../src/shell/view-models";
import * as portraitsCatalog from "../../../src/ui/portraits-catalog";
import * as portraitsData from "../../../src/ui/portraits-data";
import { parseAtlasJson } from "../../../src/ui/atlas";
import {
  CORE_EXPRESSION_CAST_IDS,
  EXPRESSION_CAST_IDS,
  PORTRAITS_ATLAS,
  PORTRAITS_CAST_ATLAS,
  PORTRAIT_ATLASES,
  PORTRAIT_EXPRESSIONS,
  WAVE_D_EXPRESSION_CAST_IDS,
  cropPortraitFrame,
  expressionAtlasForCast,
  expressionPortraitSource,
  isExpressionPortraitAtlas,
  isPortraitExpression,
  parseExpressionTag,
  resolveExpressionTag,
  speakerPortraitSource,
  type ExpressionCastId,
  type PortraitExpression,
} from "../../../src/ui/portraits";
import {
  MAX_PAUSE_BEATS,
  parseRichText,
  resolveRichTextProgress,
  stripRichText,
} from "../../../src/ui/rich-text";
import {
  MAX_PAUSE_BEATS as PARSER_MAX_PAUSE_BEATS,
  isRichTextColor as parserIsRichTextColor,
} from "../../../src/ui/rich-text-parser";
import {
  MAX_PAUSE_BEATS as TOKENS_MAX_PAUSE_BEATS,
  isRichTextColor as tokensIsRichTextColor,
} from "../../../src/ui/rich-text-tokens";
import {
  RUNTIME_STORY_ASSET,
  bundledStoryChunks,
  verifyEntryStylesheets,
  verifyGameEntries,
  verifySingleEntry,
  verifyRuntimeStoryAsset,
} from "../../../tools/check-dist";
import {
  STORY_DIR,
  STORY_ENTRY,
  STORY_OUTPUT,
  compileStoryFile,
  compileStorySource,
  createStoryFileHandler,
  listStoryInkFiles,
  readStorySources,
} from "../../../tools/ink/compile";
import { chunkGroups } from "../../../vite.config";

const content = loadContent();
const world = content.world;
const newGame = content.fixtures["new-game"];
if (newGame === undefined) throw new Error("new-game fixture missing");
const none = blankInput();
const confirm: ActionFrame = { ...none, confirm: true };
const down: ActionFrame = { ...none, move: { x: 0, y: 1 } };
const up: ActionFrame = { ...none, move: { x: 0, y: -1 } };

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "cloverhollow-ink-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

describe("Ink runtime and modular story compiler", () => {
  it("runs deterministically, isolates reused readers, and exposes every door/interactable", () => {
    const story = world.story;
    const first = createInkState(story, 7);
    expect(first).toBe(createInkState(story, 7));

    for (const area of Object.values(world.areas)) {
      for (const item of area.interactables) {
        const res = runInk(story, first, { type: "start", knot: item.knot });
        expect(res.line, item.knot).not.toBeNull();
      }
      for (const trigger of area.triggers) {
        if (trigger.requires === undefined) continue;
        expect(inkVariable(story, first, trigger.requires.variable), trigger.id).toBeDefined();
        const res = runInk(story, first, { type: "start", knot: trigger.requires.knot });
        expect(res.line).not.toBeNull();
      }
    }

    const read = createStoryReader(story);
    const fresh = createInkState(story, 1);
    const greeting = runInk(story, fresh, { type: "start", knot: "mom" });
    const fed = runInk(story, greeting.ink, { type: "choose", index: 0 }).ink;
    expect(read(fed, "ate_breakfast")).toBe(true);
    expect(read(fresh, "ate_breakfast")).toBe(false);
    expect(read(fresh, "no_such_variable")).toBeUndefined();

    // Choice carries into pillow_journal branch
    let ink = runInk(story, fresh, { type: "start", knot: "window" }).ink;
    ink = runInk(story, ink, { type: "next" }).ink;
    const chosen = runInk(story, ink, { type: "choose", index: 1 });
    expect(chosen.line?.text).toContain("Backpack");
    const journal = runInk(story, chosen.ink, { type: "start", knot: "pillow_journal" });
    expect(runInk(story, journal.ink, { type: "next" }).line?.text).toContain("Check after school");
  });

  it("compiles nested INCLUDEs safely and matches public/assets/story/main.ink.json", () => {
    withTempDir((dir) => {
      mkdirSync(join(dir, "systems"), { recursive: true });
      mkdirSync(join(dir, "chapters", "nested"), { recursive: true });
      writeFileSync(join(dir, "systems", "vars.ink"), "VAR greeted = false\n");
      writeFileSync(
        join(dir, "chapters", "nested", "leaf.ink"),
        "=== leaf ===\nHello from leaf! # speaker: Fae\n-> DONE\n",
      );
      writeFileSync(
        join(dir, "chapters", "intro.ink"),
        "INCLUDE chapters/nested/leaf.ink\r\n" +
          "=== intro ===\r\n~ greeted = true\r\nWelcome! -> leaf\r\n",
      );
      const entry = "INCLUDE systems/vars.ink\nINCLUDE chapters/intro.ink\n";
      writeFileSync(join(dir, "main.ink"), entry);

      const fromFile = compileStoryFile(join(dir, "main.ink"), dir);
      const fromSrc = compileStorySource(entry, { rootDir: dir, sourceFilename: "main.ink" });
      expect(fromFile.json).toBe(fromSrc.json);
      expect(fromFile.includedFiles).toEqual([
        "systems/vars.ink",
        "chapters/intro.ink",
        "chapters/nested/leaf.ink",
      ]);
      expect(readStorySources(join(dir, "main.ink"), dir)).toContain("Hello from leaf!");

      expect(() =>
        compileStorySource("INCLUDE chapters/missing.ink\n", { rootDir: dir }),
      ).toThrow(/Failed to load|missing\.ink/);

      writeFileSync(join(dir, "a.ink"), "INCLUDE b.ink\n=== a ===\nHi\n-> DONE\n");
      writeFileSync(join(dir, "b.ink"), "INCLUDE a.ink\n=== b ===\nBye\n-> DONE\n");
      expect(() => compileStorySource("INCLUDE a.ink\n", { rootDir: dir })).toThrow(/Recursive/);

      const handler = createStoryFileHandler(dir);
      expect(() => handler.ResolveInkFilename("")).toThrow(/Empty/);
      expect(() => handler.ResolveInkFilename("a\\b.ink")).toThrow(/forward slashes/);
      expect(() => handler.ResolveInkFilename("/etc/passwd")).toThrow(/relative/);
      expect(() => handler.ResolveInkFilename("../secret.ink")).toThrow(/escapes story root/);
      expect(() =>
        compileStorySource("=== m ===\n~ temp x = POW(2, 3)\n{x}\n-> DONE\n", { rootDir: dir }),
      ).toThrow(/POW/);
    });

    // Live modular story compiles byte-for-byte with zero orphan .ink files
    expect(existsSync("content/story/main.ink.json")).toBe(false);
    const compiled = compileStoryFile(STORY_ENTRY, STORY_DIR);
    expect(readFileSync(STORY_OUTPUT, "utf8")).toBe(compiled.json);
    const includedSet = new Set(compiled.includedFiles);
    const orphans = listStoryInkFiles(STORY_DIR).filter(
      (file) => file !== "main.ink" && !includedSet.has(file),
    );
    expect(orphans).toEqual([]);

    const story = loadStoryFromDisk();
    const prices = Object.fromEntries(world.arcade.counter.prizes.map((p) => [p.prize, p.price]));
    const treatPrices = Object.fromEntries(world.treats.map((t) => [t.id, t.price]));
    expect(storyTagErrors(storyTags(story), world.areas, prices, treatPrices)).toEqual([]);
    expect(endingContentErrors(story, world.areas)).toEqual([]);
  });

  it("loads browser story identically to disk and validates dist story/CSS assets", async () => {
    expect(storyAssetUrl("./")).toBe(`./${STORY_ASSET_PATH}`);
    expect(storyAssetUrl("/cloverhollow")).toBe(`/cloverhollow/${STORY_ASSET_PATH}`);
    expect(chunkGroups.some((g) => g.name === "story-content")).toBe(false);
    expect(
      bundledStoryChunks([
        { name: "index-1.js", bytes: 100 },
        { name: "story-content-9.js", bytes: 200 },
      ]),
    ).toEqual(["story-content-9.js"]);

    const diskJson = readFileSync(STORY_OUTPUT, "utf8");
    const seenUrls: string[] = [];
    const fetcher: StoryFetcher = async (url) => {
      seenUrls.push(url);
      return new Response(diskJson, { status: 200 });
    };
    const browserContent = await loadBrowserContent({ baseUrl: "/cloverhollow/", fetcher });
    expect(seenUrls).toEqual([`/cloverhollow/${STORY_ASSET_PATH}`]);
    expect(stableHash(createState(browserContent.world, newGame))).toBe(
      stableHash(createState(world, newGame)),
    );

    await expect(
      fetchStoryJson({ baseUrl: "./", fetcher: async () => new Response("No", { status: 404 }) }),
    ).rejects.toThrow(/HTTP 404/);
    await expect(
      fetchStoryJson({
        baseUrl: "./",
        fetcher: async () => new Response(JSON.stringify({ nope: true }), { status: 200 }),
      }),
    ).rejects.toThrow(/invalid story\.inkVersion/);

    withTempDir((dir) => {
      expect(() => verifyRuntimeStoryAsset(dir)).toThrow(/missing/);
      mkdirSync(join(dir, "assets", "story"), { recursive: true });
      writeFileSync(join(dir, RUNTIME_STORY_ASSET), diskJson);
      expect(() => verifyRuntimeStoryAsset(dir)).not.toThrow();

      writeFileSync(
        join(dir, "assets", "full.css"),
        ".sticker-dialogue{}.sticker-speaker{}.touch-stick{}",
      );
      writeFileSync(join(dir, "index.html"), '<link rel="stylesheet" href="./assets/full.css">');
      expect(() => verifyEntryStylesheets(dir, "index.html")).not.toThrow();

      const css = '<link rel="stylesheet" href="./assets/full.css">';
      const script = (name: string): string =>
        `<script type="module" crossorigin src="./assets/${name}.js"></script>`;
      const page = (file: string, ...names: string[]): void =>
        writeFileSync(join(dir, file), css + names.map(script).join(""));
      for (const name of ["game-1", "play-1"]) writeFileSync(join(dir, "assets", `${name}.js`), "");
      page("index.html", "play-1"); page("classic.html", "game-1");
      expect(() => verifySingleEntry(dir, "index.html")).not.toThrow();
      expect(() => verifyGameEntries(dir, true)).not.toThrow();
      expect(() => verifyGameEntries(dir, false)).toThrow(/leaked into production/);
      page("index.html", "core-engine-1", "main-1");
      expect(() => verifySingleEntry(dir, "index.html")).toThrow(/2 entry scripts/);
      page("index.html", "play-1"); page("classic.html", "vendor-three-1");
      expect(() => verifyGameEntries(dir, true)).toThrow(/must not load 3D/);
      page("index.html", "play-2"); page("classic.html", "game-1");
      expect(() => verifyGameEntries(dir, true)).toThrow(/missing script/);
    });
  });
});

describe("dialogue state machine and text speed modes", () => {
  const firstLine = "Morning sun... and something sparkly over the plaza.";
  const secondLine = "The fountain is fizzing pink bubbles. That's not normal.";
  const run = (state: State, frames: ActionFrame[]): State =>
    frames.reduce((cur, frame) => step(world, cur, frame).state, state);
  const press = (state: State, frame: ActionFrame = confirm): State => run(state, [none, frame]);

  it("types lines, wraps choices, freezes Fae, settles Maddie, and replays morning script", () => {
    const atWindow: State = {
      ...createState(world, newGame),
      player: { x: 610, y: 345 },
      facing: "up",
    };
    let state = step(world, atWindow, confirm).state;
    expect(state.dialogue?.text).toBe(firstLine);
    expect(state.dialogue?.revealed).toBe(0);
    state = run(state, [none]);
    expect(state.dialogue?.revealed).toBe(world.tunables.interact.revealPerTick);
    state = run(state, [confirm]);
    expect(state.dialogue?.revealed).toBe(firstLine.length);
    state = run(state, [confirm]);
    expect(state.dialogue?.text).toBe(firstLine);

    // Advance to choices, verify ignored while typing, then wrap edges
    state = press(state);
    expect(state.dialogue?.text).toBe(secondLine);
    state = run(state, [down, none, { ...none, choose: 1 }]);
    expect(state.dialogue?.selected).toBe(0);
    state = press(state);
    state = run(state, [down]);
    expect(state.dialogue?.selected).toBe(1);
    state = run(state, [none, down]);
    expect(state.dialogue?.selected).toBe(0);
    state = run(state, [none, up]);
    expect(state.dialogue?.selected).toBe(1);

    // Maddie settles while Fae reads; Fae cannot walk until closed
    const stillBefore = state.party[0]?.stillTicks ?? 0;
    state = run(state, [{ ...none, move: { x: 1, y: 0 } }, none]);
    expect(state.player).toEqual(atWindow.player);
    expect(state.party[0]?.stillTicks).toBe(stillBefore + 2);

    // Pick choice 0, close, and verify branch memory on reopen
    state = run(state, [{ ...none, choose: 0 }]);
    state = press(press(state));
    expect(state.dialogue).toBeNull();
    const reopened = step(world, run(state, [none]), confirm).state;
    expect(reopened.dialogue?.text).toBe("The fountain is still fizzing. I'm going to go look!");

    // Replay morning script end-to-end
    const scriptPath = "tests/sim/scripts/new-game/morning.json";
    let sim = createState(world, newGame);
    const lines: string[] = [];
    for (const seg of parseScript(JSON.parse(readFileSync(scriptPath, "utf8")), scriptPath)) {
      for (let i = 0; i < seg.ticks; i += 1) {
        sim = step(world, sim, seg.frame).state;
        const text = sim.dialogue?.text;
        if (text !== undefined && lines.at(-1) !== text) lines.push(text);
      }
    }
    expect(lines).toEqual([
      firstLine,
      secondLine,
      "Backpack, socks, teeth. Then I'll investigate.",
      "My journal, right under my pillow where it belongs.",
      "Note to self: fizzing fountain. Check after school.",
    ]);
    expect(sim.dialogue).toBeNull();
  });

  it("never lets the press that finishes a live line also pick a choice", () => {
    const live = { settleChoices: true };
    const play = (from: State, frames: ActionFrame[], textSpeed?: "instant"): State =>
      frames.reduce((state, frame) => step(world, state, frame,
        textSpeed === undefined ? live : { ...live, textSpeed }).state, from);
    const quiet = (ticks: number): ActionFrame[] => Array.from({ length: ticks }, () => none);
    const mash = Array.from({ length: 12 }, () => [confirm, none, none, none, none, none]).flat();
    const typing = press(press(startDialogue(world, createState(world, newGame), "window")));
    const length = secondLine.length;
    expect(typing.dialogue?.text).toBe(secondLine);
    if (typing.dialogue === null) throw new Error("window dialogue closed");

    // The line finishes by itself on the tick just before the press lands.
    const ending: State = { ...typing, dialogue: { ...typing.dialogue, revealed: length - 0.5 } };
    const shown = play(ending, [none]);
    expect(shown.dialogue?.revealed).toBe(length);
    expect(play(shown, [confirm]).dialogue?.text).toBe(secondLine);
    expect(step(world, shown, confirm).state.dialogue?.text, "replays keep their timing")
      .not.toBe(secondLine);

    // Mashing or holding stops at the list, at every text speed.
    const mashed = play(typing, mash);
    expect(mashed.dialogue?.text).toBe(secondLine);
    expect(play(typing, mash, "instant").dialogue?.text).toBe(secondLine);
    expect(play(typing, Array.from({ length: 200 }, () => confirm)).dialogue?.text)
      .toBe(secondLine);

    // A quiet moment, a moved selection, or a tap on a choice makes it deliberate.
    expect(play(mashed, [...quiet(CHOICE_SETTLE_TICKS - 6), confirm]).dialogue?.text)
      .toBe(secondLine);
    expect(play(mashed, [...quiet(CHOICE_SETTLE_TICKS), confirm]).dialogue?.text)
      .not.toBe(secondLine);
    expect(play(shown, [down, confirm]).dialogue?.text).not.toBe(secondLine);
    expect(play(shown, [{ ...none, choose: 0 }]).dialogue?.text).not.toBe(secondLine);
  });

  it("supports cozy, brisk, and instant reveal speeds and persists preferences cleanly", () => {
    const rate = world.tunables.interact.revealPerTick;
    expect(revealCharacters(world, undefined, 0, 40)).toBe(rate);
    expect(revealCharacters(world, "cozy", 0, 40)).toBe(rate);
    expect(revealCharacters(world, "brisk", 0, 40)).toBe(rate * 2.5);
    expect(revealCharacters(world, "instant", 0, 40)).toBe(40);

    const started = startDialogue(world, createState(world, newGame, 1), "window");
    const defTick = step(world, started, none).state;
    const cozyTick = step(world, started, none, { textSpeed: "cozy" }).state;
    const briskTick = step(world, started, none, { textSpeed: "brisk" }).state;
    const instantTick = step(world, started, none, { textSpeed: "instant" }).state;
    expect(stableHash(cozyTick)).toBe(stableHash(defTick));
    expect(briskTick.dialogue?.revealed).toBe(rate * 2.5);
    expect(instantTick.dialogue?.revealed).toBe(started.dialogue?.text.length);

    expect(readGamePreferences('{"textSpeed":"warp","reducedMotion":true}')).toEqual({
      gentleTiming: false,
      keyHints: false,
      textSpeed: "cozy",
      reducedMotion: true,
    });
    const encoded = writeGamePreferences({
      gentleTiming: true,
      keyHints: true,
      textSpeed: "brisk",
      reducedMotion: false,
    });
    expect(readGamePreferences(encoded)).toEqual({
      gentleTiming: true,
      keyHints: true,
      textSpeed: "brisk",
      reducedMotion: false,
    });
  });
});

describe("rich text, expressive portraits, voice prosody, and Milo poses", () => {
  it("tokenizes rich-text markup, pauses, nested colors, and leaves HTML literal", () => {
    const plain = parseRichText("Morning sun over Cloverhollow.");
    expect(plain.hasMarkup).toBe(false);
    expect(resolveRichTextProgress(plain, 7)).toEqual({
      visibleChars: 7,
      inPause: false,
      complete: false,
    });

    const rich = parseRichText(
      "{color:berry}{shake}Whoa!{/shake}{/color} " +
        "{color:teal}sea {color:gold}gold{/color} ok{/color}",
    );
    expect(rich.hasMarkup).toBe(true);
    expect(rich.plain).toBe("Whoa! sea gold ok");
    expect(stripRichText("{wave}Hi{/wave}")).toBe("Hi");
    expect(rich.spans.find((s) => s.text === "Whoa!")?.style).toMatchObject({
      shake: true,
      color: "berry",
    });
    expect(rich.spans.find((s) => s.text === " ok")?.style.color).toBe("teal");

    const xss = parseRichText("<script>alert(1)</script> {unknown}");
    expect(xss.hasMarkup).toBe(false);
    expect(xss.plain).toBe("<script>alert(1)</script> {unknown}");

    const paused = parseRichText("Wait...{pause:12} Look!");
    expect(paused.pauses).toEqual([{ plainIndex: 7, beats: 12 }]);
    expect(resolveRichTextProgress(paused, 10)).toEqual({
      visibleChars: 7,
      inPause: true,
      complete: false,
    });
    expect(parseRichText("Hi{pause:9999}!").pauses[0]?.beats).toBe(MAX_PAUSE_BEATS);

    const inkWithExpr = JSON.stringify({
      currentFlowName: "DEFAULT_FLOW",
      flows: { DEFAULT_FLOW: { outputStream: ["^Wait... ", "#", "^expr: surprised", "/#", "\n"] } },
    });
    const ctx = buildSoundContext({
      ink: inkWithExpr,
      battle: null,
      dialogue: {
        knot: "window",
        speaker: "Fae",
        text: "Wait...{pause:12} Look!",
        revealed: 10,
        choices: [],
        selected: 0,
        ended: false,
      },
    });
    expect(ctx).toMatchObject({
      speaker: "Fae",
      text: "Wait... Look!",
      revealed: 7,
      expression: "surprised",
      inPause: true,
    });
  });

  it("resolves all 22 expression cast atlases, # expr: tags, and Milo secrecy fallback", () => {
    expect(PORTRAIT_ATLASES).toEqual([PORTRAITS_ATLAS, PORTRAITS_CAST_ATLAS]);
    expect(CORE_EXPRESSION_CAST_IDS).toHaveLength(10);
    expect(WAVE_D_EXPRESSION_CAST_IDS).toHaveLength(12);
    expect(EXPRESSION_CAST_IDS).toHaveLength(22);
    expect(isExpressionPortraitAtlas(PORTRAITS_ATLAS)).toBe(true);
    expect(isExpressionPortraitAtlas("assets/characters/fae/fae.json")).toBe(false);

    const atlasCache = new Map<string, ReturnType<typeof parseAtlasJson>>();
    for (const atlasPath of PORTRAIT_ATLASES) {
      const jsonDisk = join(process.cwd(), "public", atlasPath);
      const atlas = parseAtlasJson(JSON.parse(readFileSync(jsonDisk, "utf8")), atlasPath);
      expect(atlas.meta.size?.w).toBeLessThanOrEqual(2048);
      expect(atlas.meta.size?.h).toBeLessThanOrEqual(2048);
      atlasCache.set(atlasPath, atlas);
    }

    for (const castId of EXPRESSION_CAST_IDS) {
      const atlas = atlasCache.get(expressionAtlasForCast(castId));
      if (!atlas) throw new Error(`missing atlas for ${castId}`);
      for (const expr of PORTRAIT_EXPRESSIONS) {
        const frame = atlas.frames[`${castId}_${expr}`]?.frame;
        expect(frame, `${castId}_${expr}`).toBeDefined();
        if (frame) {
          expect(frame.w).toBe(200);
          expect(frame.h).toBe(200);
          expect(cropPortraitFrame(frame, "bust").w).toBeGreaterThanOrEqual(170);
        }
      }
    }

    const aliases: readonly [string, ExpressionCastId][] = [
      ["Fae", "fae"],
      ["Milo", "milo"],
      ["Chef Mateo", "taco-chef"],
      ["Fizzy Mr. Bell", "principal"],
      ["Ranger Fern", "fern"],
      ["Scooper Penny", "penny"],
    ];
    for (const [speaker, castId] of aliases) {
      expect(speakerPortraitSource(world, speaker, "happy")).toEqual({
        atlas: expressionAtlasForCast(castId),
        frame: `${castId}_happy`,
        cropMode: "bust",
      });
    }

    // Masked hooded-kid aliases never resolve to Milo's expression portrait
    for (const masked of ["Hooded kid", "Fizzy Kid", "Purple Hood"]) {
      expect(expressionPortraitSource(masked, "neutral")).toBeNull();
      const fallback = speakerPortraitSource(world, masked, "neutral");
      expect(fallback?.atlas).not.toBe(PORTRAITS_ATLAS);
    }
    expect(speakerPortraitSource(world, "Sign", "happy")).toBeNull();

    // Expression tag parsing & dialogue view projection
    expect(isPortraitExpression("surprised")).toBe(true);
    expect(isPortraitExpression("sleepy")).toBe(false);
    expect(parseExpressionTag(["  EXPR:HAPPY  "])).toBe("happy");
    expect(resolveExpressionTag(["expr: bad"], "worried")).toBe("worried");
    const opened = runInk(
      world.story,
      createState(world, newGame).ink,
      { type: "start", knot: "window" },
      inkFacts(world, createState(world, newGame)),
    );
    expect(extractInkCurrentTags(opened.ink)).toContain("speaker: Fae");
    expect(extractInkExpression(opened.ink)).toBe("neutral");

    const talkState: State = {
      ...createState(world, newGame),
      player: { x: 400, y: 400 },
      dialogue: {
        knot: "mom",
        speaker: "Mom",
        text: "Breakfast is ready!",
        revealed: 10,
        choices: [],
        selected: 0,
        ended: false,
        partnerPoint: { x: 520, y: 400 },
      },
    };
    const seen: { speaker: string | null; expression?: PortraitExpression }[] = [];
    const view = buildDialogueView({
      world,
      state: talkState,
      battle: null,
      arcadeState: null,
      levelUpNotice: null,
      tags: ["expr: happy"],
      speakerPortrait: (speaker, expression) => {
        seen.push({ speaker, expression });
        return null;
      },
    });
    expect(view?.expression).toBe("happy");
    expect(view?.speakerSide).toBe("right");
    expect(seen).toEqual([{ speaker: "Mom", expression: "happy" }]);
    expect(resolveDialogueSpeakerSide(world, talkState, "Fae", false)).toBe("left");
    expect(resolveDialogueSpeakerSide(world, talkState, "Sign", false)).toBeNull();
  });

  it("modulates expressive voice prosody and selects Milo sprite poses deterministically", () => {
    expect(applyExpressionProsody(NEUTRAL_PROSODY, "neutral")).toBe(NEUTRAL_PROSODY);
    const base = blipFrequency("Fae", 4, "a");
    if (!base) throw new Error("expected Fae blip");
    expect(blipFrequency("Fae", 4, "a", NEUTRAL_PROSODY, "happy")?.frequency).toBeGreaterThan(
      base.frequency,
    );
    expect(blipFrequency("Fae", 4, "a", NEUTRAL_PROSODY, "worried")?.frequency).toBeLessThan(
      base.frequency,
    );
    expect(blipFrequency("Fae", 4, "a", NEUTRAL_PROSODY, "surprised")?.duration).toBeLessThan(
      base.duration,
    );
    const moods: readonly VoiceExpression[] = [
      "neutral",
      "happy",
      "worried",
      "determined",
      "surprised",
    ];
    for (const mood of moods) {
      expect(expressionVoiceModifier(mood).pitchScale).toBeGreaterThan(0.8);
      const layered = applyExpressionProsody(dialogueProsody("WHOA!", 3), mood);
      expect(layered.pitchScale).toBeLessThanOrEqual(1.28);
      expect(layered.gainScale).toBeLessThanOrEqual(1.25);
    }

    // Milo pose sheet & pose tag selection
    const relPath = CHARACTER_POSE_ATLASES.milo;
    expect(relPath).toBe("assets/characters/milo/milo-poses.json");
    if (relPath) {
      const full = join(process.cwd(), "public", relPath);
      const parsed: unknown = JSON.parse(readFileSync(full, "utf8"));
      expect(isRecord(parsed) && isRecord(parsed.animations)).toBe(true);
      if (isRecord(parsed) && isRecord(parsed.animations)) {
        expect(Object.keys(parsed.animations)).toHaveLength(6);
      }
    }
    expect(parsePoseTags(["pose: milo sketch", "pose: milo-hoodie hood-drop"])).toEqual([
      { target: "milo", pose: "sketch" },
      { target: "milo-hoodie", pose: "hood_down" },
    ]);
    expect(poseAtlasIdForCharacter("milo-hoodie")).toBe("milo");
    expect(poseAtlasIdForCharacter("rosie")).toBeNull();

    const classroomFixture = content.fixtures.classroom;
    if (!classroomFixture) throw new Error("classroom fixture missing");
    const miloDlg: State = {
      ...createState(world, classroomFixture),
      dialogue: {
        knot: "milo",
        speaker: "Milo",
        text: "Hi!",
        revealed: 3,
        choices: [],
        selected: 0,
        ended: false,
      },
    };
    expect(
      selectNpcOverworldPose({
        world,
        state: miloDlg,
        npcId: "milo",
        facing: "right",
        dialogueTags: ["pose: milo sketch"],
      }),
    ).toEqual({ animation: "pose_sketch", frame: 0, mirror: true });
    expect(
      selectFaeOverworldPose({
        world,
        state: { ...miloDlg, dialogue: { ...miloDlg.dialogue!, speaker: "Fae" } },
        facing: "left",
        walkFrameCount: 6,
        walkCycleUnits: 120,
        activeRest: false,
        activePet: false,
        dialogueTags: ["pose: sketch"],
      }),
    ).toEqual({ animation: "idle_left", frame: 0, mirror: false });
    expect(selectCutsceneSpritePose("milo-hoodie", "wave", "left")).toEqual({
      animation: "pose_shy_wave",
      frame: 0,
      mirror: false,
    });
    const unsupported: readonly CutscenePose[] = ["idle", "toss", "taunt"];
    for (const pose of unsupported) {
      expect(selectCutsceneSpritePose("milo", pose, "left")).toBeNull();
    }

    expect(simDialogue.FLUTE_KNOT).toBe(simDialogueOpen.FLUTE_KNOT);
    expect(simDialogue.dialogueState).toBe(simDialogueOpen.dialogueState);
    expect(simDialogue.runSilentKnot).toBe(simDialogueOpen.runSilentKnot);
    expect(simDialogue.afterArrival).toBe(simDialogueOpen.afterArrival);
    expect(simDialogue.respawnAtSafeSpot).toBe(simDialogueOpen.respawnAtSafeSpot);
    expect(simDialogue.openTalk).toBe(simDialogueOpen.openTalk);
    expect(simDialogue.startDialogue).toBe(simDialogueOpen.startDialogue);
    expect(simDialogue.openTalkForCutscene).toBe(simDialogueOpen.openTalkForCutscene);
    const simDlgSrc = readFileSync("src/core/sim-dialogue.ts", "utf8");
    const simDlgOpenSrc = readFileSync("src/core/sim-dialogue-open.ts", "utf8");
    expect(simDlgSrc.trimEnd().split("\n").length).toBeLessThan(180);
    expect(simDlgOpenSrc.trimEnd().split("\n").length).toBeLessThan(175);
    expect(simDlgOpenSrc).not.toMatch(/from\s+["']\.\/sim-dialogue["']/);
    expect(simDlgSrc).toContain('from "./sim-dialogue-open"');
    const matchedSimDlgOpen = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/core/sim-dialogue-open.ts"));
    expect(matchedSimDlgOpen?.name).toBe("core-engine");

    expect(PARSER_MAX_PAUSE_BEATS).toBe(TOKENS_MAX_PAUSE_BEATS);
    expect(parserIsRichTextColor).toBe(tokensIsRichTextColor);
    const richParserSrc = readFileSync("src/ui/rich-text-parser.ts", "utf8");
    const richTokensSrc = readFileSync("src/ui/rich-text-tokens.ts", "utf8");
    expect(richParserSrc.trimEnd().split("\n").length).toBeLessThan(210);
    expect(richTokensSrc.trimEnd().split("\n").length).toBeLessThan(130);
    expect(richTokensSrc).not.toMatch(/from\s+["']\.\/rich-text-parser["']/);
    expect(richTokensSrc).not.toMatch(/\b(?:document|window|HTMLElement)\b|from\s+["']\.\/dom["']/);
    expect(richParserSrc).toContain('from "./rich-text-tokens"');
    const matchedRichTokens = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/rich-text-tokens.ts"));
    expect(matchedRichTokens?.name).toBe("ui-overlays");

    expect(portraitsData.PORTRAIT_EXPRESSIONS).toBe(portraitsCatalog.PORTRAIT_EXPRESSIONS);
    expect(portraitsData.PORTRAITS_ATLAS).toBe(portraitsCatalog.PORTRAITS_ATLAS);
    expect(portraitsData.PORTRAITS_CAST_ATLAS).toBe(portraitsCatalog.PORTRAITS_CAST_ATLAS);
    expect(portraitsData.PORTRAIT_ATLASES).toBe(portraitsCatalog.PORTRAIT_ATLASES);
    expect(portraitsData.EXPRESSION_CAST_IDS).toBe(portraitsCatalog.EXPRESSION_CAST_IDS);
    expect(portraitsData.EXPRESSION_CAST_SPEAKERS).toBe(portraitsCatalog.EXPRESSION_CAST_SPEAKERS);
    expect(portraitsData.FAMILY_SPEAKERS).toBe(portraitsCatalog.FAMILY_SPEAKERS);
    const portraitsDataSrc = readFileSync("src/ui/portraits-data.ts", "utf8");
    const portraitsCatalogSrc = readFileSync("src/ui/portraits-catalog.ts", "utf8");
    expect(portraitsDataSrc.trimEnd().split("\n").length).toBeLessThan(170);
    expect(portraitsCatalogSrc.trimEnd().split("\n").length).toBeLessThan(120);
    expect(portraitsCatalogSrc).not.toMatch(/from\s+["']\.\/portraits-data["']/);
    expect(portraitsCatalogSrc).not.toMatch(
      /\b(?:document|window|HTMLElement)\b|from\s+["']\.\/dom["']/,
    );
    expect(portraitsDataSrc).toContain('from "./portraits-catalog"');
    const matchedPortraitsCatalog = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/ui/portraits-catalog.ts"));
    expect(matchedPortraitsCatalog?.name).toBe("ui-overlays");

    // Milestone 657 / Track E19IP: pure zero-cycle story-milo-specs.ts split.
    expect(storyMiloChecksMod.MILO_FORESHADOW_BEATS).toBe(storyMiloSpecsMod.MILO_FORESHADOW_BEATS);
    expect(storyMiloChecksMod.MINIBOSS_VIGNETTES).toBe(storyMiloSpecsMod.MINIBOSS_VIGNETTES);
    const storyMiloChecksSrc = readFileSync("src/content/story-milo-checks.ts", "utf8");
    const storyMiloSpecsSrc = readFileSync("src/content/story-milo-specs.ts", "utf8");
    expect(storyMiloChecksSrc.trimEnd().split("\n").length).toBeLessThan(190);
    expect(storyMiloSpecsSrc.trimEnd().split("\n").length).toBeLessThan(90);
    expect(storyMiloSpecsSrc).not.toMatch(/from\s+["']\.\/story-milo-checks["']/);
    expect(storyMiloChecksSrc).toContain('from "./story-milo-specs"');
    const matchedStoryMiloSpecs = [...chunkGroups]
      .sort((a, b) => b.priority - a.priority)
      .find((g) => g.test.test("/src/content/story-milo-specs.ts"));
    expect(matchedStoryMiloSpecs?.name).toBe("world-content");
  });
});
