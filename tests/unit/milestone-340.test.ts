import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { createState, STAR_GEM_VARIABLES, type State } from "../../src/core";
import { setInkVariables } from "../../src/core/ink";
import { summarizeSlot } from "../../src/shell/save-slots-summary";

const { world, fixtures } = loadContent();
const loadedFixture = fixtures["new-game"];
if (loadedFixture === undefined) throw new Error("new-game fixture missing");
const newGameFixture = loadedFixture;

function lineCount(filePath: string): number {
  return readFileSync(filePath, "utf8").trimEnd().split("\n").length;
}

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listTsFiles(full));
    else if (full.endsWith(".ts")) out.push(full);
  }
  return out.sort();
}

function makeState(options?: {
  area?: string;
  variables?: Record<string, boolean | number>;
  critters?: Partial<State["critters"]>;
  partyIds?: ("maddie" | "sue" | "jordan")[];
}): State {
  const base = createState(world, {
    ...newGameFixture,
    ...(options?.partyIds !== undefined ? { party: options.partyIds } : {}),
  });
  const ink =
    options?.variables !== undefined ? setInkVariables(base.ink, options.variables) : base.ink;
  const critters: State["critters"] = { ...base.critters };
  if (options?.critters !== undefined) {
    for (const [id, mood] of Object.entries(options.critters)) {
      if (mood !== undefined) critters[id] = mood;
    }
  }
  return {
    ...base,
    ...(options?.area !== undefined ? { area: options.area } : {}),
    ink,
    critters,
  };
}

describe("Milestone 339: Save Bookmark 4-Act Pills & Postcard Album Fae Medallion + P/S", () => {
  it("projects accurate actNumber, actLabel & actComplete in summarizeSlot across all Acts", () => {
    const empty = summarizeSlot(world, 3, null);
    expect(empty.actNumber).toBeNull();
    expect(empty.actLabel).toBe("");
    expect(empty.actComplete).toBe(false);

    const act1 = summarizeSlot(world, 1, makeState({ area: "kitchen" }));
    expect(act1.actNumber).toBe(1);
    expect(act1.actLabel).toBe("Act 1");
    expect(act1.actComplete).toBe(false);

    const act2 = summarizeSlot(
      world,
      2,
      makeState({
        area: "bay",
        variables: {
          club_open: true,
          story_time: true,
          has_lasso: true,
          has_flute: true,
          bay_road_open: true,
          sue_joined: true,
          milo_revealed: false,
        },
        critters: { lifeguard: "calm" },
        partyIds: ["maddie", "sue"],
      }),
    );
    expect(act2.actNumber).toBe(2);
    expect(act2.actLabel).toBe("Act 2");
    expect(act2.actComplete).toBe(false);

    const act3 = summarizeSlot(
      world,
      2,
      makeState({
        area: "pass",
        variables: {
          club_open: true,
          story_time: true,
          has_lasso: true,
          has_flute: true,
          bay_road_open: true,
          sue_joined: true,
          bay_trail_open: true,
          gull_calmed: true,
          has_lantern: true,
          cavern_bridge_lit: true,
        },
        critters: { "lodge-keeper": "calm" },
        partyIds: ["maddie", "sue", "jordan"],
      }),
    );
    expect(act3.actNumber).toBe(3);
    expect(act3.actLabel).toBe("Act 3");
    expect(act3.actComplete).toBe(false);

    const act4Incomplete = summarizeSlot(
      world,
      1,
      makeState({
        area: "mist",
        variables: {
          club_open: true,
          story_time: true,
          has_lasso: true,
          has_flute: true,
          bay_road_open: true,
          sue_joined: true,
          bay_trail_open: true,
          gull_calmed: true,
          has_lantern: true,
          found_old_trail: true,
          found_mist_way: true,
          seal_open: true,
          milo_revealed: false,
        },
      }),
    );
    expect(act4Incomplete.actNumber).toBe(4);
    expect(act4Incomplete.actLabel).toBe("Act 4");
    expect(act4Incomplete.actComplete).toBe(false);

    const allGems: Record<string, boolean> = Object.fromEntries(
      STAR_GEM_VARIABLES.map((gem) => [gem, true]),
    );
    const complete = summarizeSlot(
      world,
      1,
      makeState({
        area: "clubhouse",
        variables: {
          club_open: true,
          story_time: true,
          has_lasso: true,
          has_flute: true,
          bay_road_open: true,
          sue_joined: true,
          bay_trail_open: true,
          gull_calmed: true,
          has_lantern: true,
          found_old_trail: true,
          found_mist_way: true,
          seal_open: true,
          milo_revealed: true,
          festival_toast_done: true,
          ...allGems,
        },
      }),
    );
    expect(complete.actNumber).toBe(4);
    expect(complete.actLabel).toBe("★ Complete");
    expect(complete.actComplete).toBe(true);
  });

  it(
    "wires bookmark act pills, Postcard Fae medallion & Lightbox P/S shortcuts under gates",
    () => {
    const cardSrc = readFileSync("src/ui/save-bookmarks-card.ts", "utf8");
    expect(cardSrc).toContain('hiddenEl("span", "save-bookmark-act-pill", meta)');
    expect(cardSrc).toContain('setAttribute(nodes.actPill, "data-act", String(s.actNumber ?? 1))');
    expect(cardSrc).toContain('nodes.actPill.classList.toggle("is-complete", s.actComplete)');
    expect(cardSrc).toContain('setAttribute(nodes.root, "aria-label", cardAria)');

    const bookmarksCss = readFileSync("src/ui/save-bookmarks.css", "utf8");
    expect(bookmarksCss).toContain(".save-bookmark-act-pill[hidden]");
    expect(bookmarksCss).toContain('.save-bookmark-act-pill[data-act="1"]');
    expect(bookmarksCss).toContain("#e2f4df");
    expect(bookmarksCss).toContain("#dff2fb");
    expect(bookmarksCss).toContain("#fdf2d2");
    expect(bookmarksCss).toContain("#ede6fa");
    expect(bookmarksCss).toContain("#ffeaa0");

    const postcardsSrc = readFileSync("src/ui/journal-postcards.ts", "utf8");
    expect(postcardsSrc).toContain('import "./journal-curator-medallions.css";');
    expect(postcardsSrc).toContain(
      'import { createPortraitMedallion, preloadPortraitMedallions } from "./portrait-medallion";',
    );
    expect(postcardsSrc).toContain(
      'createPortraitMedallion("fae", "happy", ' +
        '{ size: 32, className: "journal-postcards-curator" })',
    );
    expect(postcardsSrc).toContain("void preloadPortraitMedallions();");
    expect(postcardsSrc).toContain(
      'if (noMod && (key === "p" || key === "P")) { stop(); lbPin.click(); return true; }',
    );
    expect(postcardsSrc).toContain(
      'if (noMod && (key === "s" || key === "S")) { stop(); lbSave.click(); return true; }',
    );

    const curatorCss = readFileSync("src/ui/journal-curator-medallions.css", "utf8");
    expect(curatorCss).toContain(".portrait-medallion.journal-postcards-curator");
    expect(lineCount("src/ui/journal-curator-medallions.css")).toBeLessThan(70);

    // Strict line caps across touched files & entire src/ tree.
    expect(lineCount("src/shell/save-slots-summary.ts")).toBeLessThan(290);
    expect(lineCount("src/ui/save-bookmarks-card.ts")).toBeLessThan(260);
    expect(lineCount("src/ui/journal-postcards.ts")).toBeLessThan(360);
    expect(lineCount("src/ui/journal-postcards.css")).toBeLessThan(430);

    for (const file of [
      "src/shell/save-slots-summary.ts",
      "src/ui/save-bookmarks-card.ts",
      "src/ui/journal-postcards.ts",
    ]) {
      const lines = readFileSync(file, "utf8").split("\n");
      for (const [idx, line] of lines.entries()) {
        expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
      }
    }

    for (const file of listTsFiles("src")) {
      if (file === "src/core/types.ts") continue;
      const lines = lineCount(file);
      expect(lines, `${file} must stay strictly < 560 lines (got ${lines})`).toBeLessThan(560);
    }
  });
});
