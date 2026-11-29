import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import {
  BOSS_PHASE2_PROFILES,
  battleView,
  createState,
  startBattle,
  type BattlePhase,
  type BattleView,
  type State,
} from "../../src/core";
import { computeBattleChoreography } from "../../src/render/battle-choreography";
import type { BattleVfxParticle } from "../../src/render/battle-vfx";
import {
  bossPhase2AuraStyle,
  emitBossPhase2AuraVfx,
  type BossPhase2AuraStyle,
} from "../../src/render/battle-vfx-boss-phase2";
import * as BattleFoes from "../../src/ui/battle-foes";
import * as BattlePhase2Banner from "../../src/ui/battle-phase2-banner";
import { encoreBossPortraitCast } from "../../src/ui/portrait-medallion";
import { chunkGroups } from "../../vite.config";

const content = loadContent();
const world = content.world;
const rawPlaza = content.fixtures["plaza-party"];
if (rawPlaza === undefined) throw new Error("Missing plaza-party fixture");
const plazaFixture = rawPlaza;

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

function routeModule(modulePath: string): string | null {
  const ordered = [...chunkGroups].sort((a, b) => b.priority - a.priority);
  return ordered.find((group) => group.test.test(modulePath))?.name ?? null;
}

function makePhase2View(bossId: string): Pick<BattleView, "bossPhase2"> {
  const profile = BOSS_PHASE2_PROFILES[bossId];
  if (profile === undefined) throw new Error(`Unknown boss profile: ${bossId}`);
  return {
    bossPhase2: {
      bossId: profile.id,
      bossName: profile.bossName,
      phaseTitle: profile.phaseTitle,
      signatureLine: profile.signatureLine,
      moodTint: profile.moodTint,
      waveATint: profile.waveATint,
      waveBTint: profile.waveBTint,
      spotlightTint: profile.spotlightTint,
      accentHex: profile.accentHex,
      rhythmLabel: profile.rhythmLabel,
    },
  };
}

describe("Milestone 414: 18-Boss Phase-2 Watercolor Aura VFX & Callout Medallion", () => {
  it("maps all 18 BOSS_PHASE2_PROFILES bosses across all 6 distinct aura styles", () => {
    const bossIds = Object.keys(BOSS_PHASE2_PROFILES);
    expect(bossIds).toHaveLength(18);

    const expectedByStyle: Record<BossPhase2AuraStyle, readonly string[]> = {
      starlight: ["dream-stag", "quartz-guardian", "moon-owl"],
      tidal: ["lifeguard", "harbor-master", "glass-sculptor", "gull"],
      blizzard: ["lodge-keeper", "ski-captain"],
      fiesta: ["arcade-keeper", "taco-chef", "gym-pup", "coach"],
      studio: ["art-teacher", "principal", "custodian", "mill-keeper"],
      mystery: ["hooded-kid"],
    };

    const seenStyles = new Set<BossPhase2AuraStyle>();
    const mappedIds: string[] = [];
    for (const [style, ids] of Object.entries(expectedByStyle)) {
      for (const id of ids) {
        expect(BOSS_PHASE2_PROFILES[id], `missing profile ${id}`).toBeDefined();
        expect(bossPhase2AuraStyle(id)).toBe(style);
        seenStyles.add(bossPhase2AuraStyle(id));
        mappedIds.push(id);
      }
    }
    expect(seenStyles.size).toBe(6);
    expect(mappedIds.sort()).toEqual([...bossIds].sort());
    expect(bossPhase2AuraStyle("unknown-boss")).toBe("starlight");
  });

  it("emits bespoke Phase-2 particles across all 6 styles with Reduced-Motion parity", () => {
    const styleSamples: readonly [BossPhase2AuraStyle, string, {
      total: number; softGlow: number; energyRing: number; mistWisp: number; sparkle: number;
    }][] = [
      ["starlight", "dream-stag", {
        total: 7, softGlow: 1, energyRing: 1, mistWisp: 0, sparkle: 5,
      }],
      ["tidal", "lifeguard", {
        total: 7, softGlow: 1, energyRing: 0, mistWisp: 2, sparkle: 4,
      }],
      ["blizzard", "lodge-keeper", {
        total: 7, softGlow: 1, energyRing: 1, mistWisp: 0, sparkle: 5,
      }],
      ["fiesta", "arcade-keeper", {
        total: 6, softGlow: 1, energyRing: 1, mistWisp: 0, sparkle: 4,
      }],
      ["studio", "art-teacher", {
        total: 7, softGlow: 1, energyRing: 0, mistWisp: 2, sparkle: 4,
      }],
      ["mystery", "hooded-kid", {
        total: 6, softGlow: 1, energyRing: 1, mistWisp: 0, sparkle: 4,
      }],
    ];

    for (const [style, bossId, mix] of styleSamples) {
      expect(bossPhase2AuraStyle(bossId)).toBe(style);
      const view = makePhase2View(bossId);
      const phase2 = view.bossPhase2;
      if (phase2 === null || phase2 === undefined) throw new Error("Expected bossPhase2");
      const allowedTints = [phase2.waveATint, phase2.waveBTint, phase2.spotlightTint];

      const live: BattleVfxParticle[] = [];
      emitBossPhase2AuraVfx(live, { phase: "command" }, view, 24, false);
      expect(live.length).toBeGreaterThanOrEqual(6);
      expect(live.length).toBeLessThanOrEqual(8);
      expect(live).toHaveLength(mix.total);
      expect(live.filter((p) => p.texture === "softGlow")).toHaveLength(mix.softGlow);
      expect(live.filter((p) => p.texture === "energyRing")).toHaveLength(mix.energyRing);
      expect(live.filter((p) => p.texture === "mistWisp")).toHaveLength(mix.mistWisp);
      expect(live.filter((p) => p.texture === "sparkle")).toHaveLength(mix.sparkle);
      for (const p of live) {
        expect(p.anchor).toBe("critter");
        expect(allowedTints).toContain(p.tint);
        expect(p.alpha).toBeGreaterThan(0);
        expect(p.scaleX).toBeGreaterThan(0);
        expect(p.scaleY).toBeGreaterThan(0);
      }

      // Strict Reduced-Motion parity: rotation === 0 and tick-invariant framing across ticks.
      const rmA: BattleVfxParticle[] = [];
      const rmB: BattleVfxParticle[] = [];
      emitBossPhase2AuraVfx(rmA, { phase: "command" }, view, 0, true);
      emitBossPhase2AuraVfx(rmB, { phase: "command" }, view, 137, true);
      expect(rmA).toHaveLength(mix.total);
      expect(rmB).toEqual(rmA);
      for (const p of rmA) {
        expect(p.rotation).toBe(0);
        expect(allowedTints).toContain(p.tint);
      }
    }

    // Zero particles when bossPhase2 is absent or during settled/victory/rest/run phases.
    const emptyCases: readonly [BattlePhase, Pick<BattleView, "bossPhase2"> | null][] = [
      ["command", null],
      ["command", { bossPhase2: null }],
      ["command", {}],
      ["soothed", makePhase2View("arcade-keeper")],
      ["reward", makePhase2View("dream-stag")],
      ["rest", makePhase2View("hooded-kid")],
      ["run", makePhase2View("lifeguard")],
    ];
    for (const [phase, view] of emptyCases) {
      const out: BattleVfxParticle[] = [];
      emitBossPhase2AuraVfx(out, { phase }, view, 18, false);
      expect(out).toEqual([]);
    }
  });

  it("integrates with computeBattleChoreography cleanly without polluting Phase 1", () => {
    const base = createState(world, plazaFixture);
    const pip = world.critters["arcade-keeper"];
    if (pip === undefined) throw new Error("Missing arcade-keeper critter");
    const phase1Battle = { ...startBattle(world, base, pip), phase: "command" as const, calm: 0 };
    const phase1State: State = { ...base, battle: phase1Battle };
    const phase1View = battleView(world, phase1State);
    expect(phase1View?.bossPhase2).toBeNull();
    const choreo1 = computeBattleChoreography(phase1Battle, phase1View, 18, [], {}, false);
    expect(choreo1.vfx).toEqual([]);

    const phase2Battle = { ...phase1Battle, calm: Math.ceil(pip.calmMax * 0.5) };
    const phase2State: State = { ...base, battle: phase2Battle };
    const phase2View = battleView(world, phase2State);
    expect(phase2View?.bossPhase2?.bossId).toBe("arcade-keeper");
    const choreo2 = computeBattleChoreography(phase2Battle, phase2View, 18, [], {}, false);
    expect(choreo2.vfx).toHaveLength(6);
  });

  it("preserves === re-export, §1.2 secrecy, purity, chunk routing, CSS hygiene & <=450 gate",
    () => {
      expect(BattleFoes.createPhase2Banner).toBe(BattlePhase2Banner.createPhase2Banner);
      expect(encoreBossPortraitCast("hooded-kid", false)).toBeNull();
      expect(encoreBossPortraitCast("arcade-keeper", false)).toBe("arcade-keeper");
      expect(encoreBossPortraitCast("dream-stag", false)).toBeNull();

      const auraSrc = readFileSync("src/render/battle-vfx-boss-phase2.ts", "utf8");
      expect(auraSrc).not.toMatch(/\bpixi\.js\b/);
      expect(auraSrc).not.toMatch(/\bdocument\b|\bwindow\b|\bperformance\b|\bMath\.random\b/);
      expect(auraSrc).not.toMatch(/from\s+["']\.\/battle-choreography["']/);

      const bannerSrc = readFileSync("src/ui/battle-phase2-banner.ts", "utf8");
      expect(bannerSrc).not.toMatch(/from\s+["']\.\/battle-foes["']/);
      expect(bannerSrc).toContain("encoreBossPortraitCast(view.bossId, false)");
      expect(bannerSrc).toContain('"determined"');
      expect(bannerSrc).toContain('setAttribute("role", "status")');
      expect(bannerSrc).toContain('setAttribute("aria-live", "polite")');
      expect(bannerSrc).toContain('setAttribute("aria-atomic", "true")');

      const bannerCss = readFileSync("src/ui/battle-phase2-banner.css", "utf8");
      expect(bannerCss).toContain(".battle-phase2-banner.has-portrait");
      expect(bannerCss).toContain("@media (max-height: 500px)");
      expect(bannerCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(bannerCss).toContain(':root[data-reduced-motion="on"]');
      expect(bannerCss).toContain("-webkit-touch-callout: none;");
      expect(bannerCss).not.toContain(":hover");

      expect(routeModule("/repo/src/render/battle-vfx-boss-phase2.ts")).toBe("render-engine");
      expect(routeModule("/repo/src/ui/battle-phase2-banner.ts")).toBe("ui-overlays");

      expect(lineCount("src/render/battle-vfx-boss-phase2.ts")).toBeLessThan(165);
      expect(lineCount("src/render/battle-choreography.ts")).toBeLessThanOrEqual(448);
      expect(lineCount("src/ui/battle-phase2-banner.ts")).toBeLessThan(75);
      expect(lineCount("src/ui/battle-phase2-banner.css")).toBeLessThan(60);
      expect(lineCount("src/ui/battle-foes.ts")).toBeLessThan(450);

      const touched = [
        "src/render/battle-vfx-boss-phase2.ts",
        "src/render/battle-choreography.ts",
        "src/ui/battle-phase2-banner.ts",
        "src/ui/battle-foes.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = raw
          .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")
          .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""');
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 450 lines (got ${lines})`).toBeLessThanOrEqual(450);
      }
    });
});
