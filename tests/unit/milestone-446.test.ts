import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatSaveToastSlot, type SaveToastSlot } from "../../src/ui/save-toast";
import { isTravelRepeatAbsorbKey } from "../../src/ui/travel-overlay";
import { stripComments } from "../../tools/purity";
import { chunkGroups } from "../../vite.config";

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

describe(
  "Milestone 444: 3-Slot Ribbon Autosave Toast Badge, Travel Vignette ARIA Progressbar " +
    "& Held-Backspace Guard",
  () => {
    it("formats all 3 Storybook Save Bookmark toast slot labels cleanly", () => {
      const slots: readonly SaveToastSlot[] = [1, 2, 3];
      expect(slots.map((slot) => formatSaveToastSlot(slot))).toEqual([
        "Slot 1",
        "Slot 2",
        "Slot 3",
      ]);
    });

    it("absorbs only held unmodified Backspace repeats in isTravelRepeatAbsorbKey", () => {
      expect(isTravelRepeatAbsorbKey({ code: "Backspace", repeat: true })).toBe(true);
      expect(
        isTravelRepeatAbsorbKey({
          code: "Backspace",
          repeat: true,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
        }),
      ).toBe(true);

      // Fresh press must still be allowed to trigger skip cleanly.
      expect(isTravelRepeatAbsorbKey({ code: "Backspace", repeat: false })).toBe(false);
      expect(isTravelRepeatAbsorbKey({ code: "Backspace" })).toBe(false);

      // OS/browser modifier combos are never hijacked.
      expect(isTravelRepeatAbsorbKey({ code: "Backspace", repeat: true, ctrlKey: true })).toBe(
        false,
      );
      expect(isTravelRepeatAbsorbKey({ code: "Backspace", repeat: true, metaKey: true })).toBe(
        false,
      );
      expect(isTravelRepeatAbsorbKey({ code: "Backspace", repeat: true, altKey: true })).toBe(
        false,
      );

      // Other keys are never absorbed.
      for (const code of ["Escape", "KeyZ", "Space", "Enter", "KeyX", "KeyB", "ArrowUp"]) {
        expect(isTravelRepeatAbsorbKey({ code, repeat: true }), `${code} repeat`).toBe(false);
      }
    });

    it("wires slot badge, W3C ARIA 1.2 progressbar, held-Backspace guard, CSS & line caps", () => {
      expect(routeModule("/repo/src/ui/save-toast.ts")).toBe("ui-overlays");
      expect(routeModule("/repo/src/ui/travel-overlay.ts")).toBe("ui-overlays");

      const toastTs = readFileSync("src/ui/save-toast.ts", "utf8");
      expect(toastTs).not.toMatch(/from\s+["']\.\.\/(shell|render|core)\//);
      expect(toastTs).toContain('label.textContent = "Saved";');
      expect(toastTs).toContain('element("span", "save-toast-slot")');
      expect(toastTs).toContain("toast.dataset.slot = String(slot);");
      expect(toastTs).toContain("delete toast.dataset.slot;");
      expect(toastTs).toContain("formatSaveToastSlot(slot)");

      const toastCss = readFileSync("src/ui/save-toast.css", "utf8");
      expect(lineCount("src/ui/save-toast.css")).toBeLessThan(150);
      expect(toastCss).toContain(".save-toast-slot[hidden]");
      expect(toastCss).toContain('.save-toast[data-slot="1"] .save-toast-slot');
      expect(toastCss).toContain("#e3f4db");
      expect(toastCss).toContain("#5c9148");
      expect(toastCss).toContain('.save-toast[data-slot="2"] .save-toast-slot');
      expect(toastCss).toContain("#ffe6f0");
      expect(toastCss).toContain("#c96b8f");
      expect(toastCss).toContain('.save-toast[data-slot="3"] .save-toast-slot');
      expect(toastCss).toContain("#fff2c2");
      expect(toastCss).toContain("#c99626");
      expect(toastCss).toContain(":focus-visible");
      expect(toastCss).toContain("#6b9e56");
      expect(toastCss).toContain("@media (prefers-reduced-motion: reduce)");
      expect(toastCss).toContain(':root[data-reduced-motion="on"]');
      expect(toastCss).toContain("-webkit-touch-callout: none;");
      expect(toastCss).not.toContain(":hover");

      const mainSrc = readFileSync("src/main.ts", "utf8");
      expect(mainSrc).toContain("showSaveToast: () => saveToast.show(slotManager.activeSlot())");

      const travelSrc = readFileSync("src/ui/travel-overlay.ts", "utf8");
      expect(travelSrc).toContain('track.setAttribute("role", "progressbar");');
      expect(travelSrc).toContain('track.setAttribute("aria-valuemin", "0");');
      expect(travelSrc).toContain('track.setAttribute("aria-valuemax", "100");');
      expect(travelSrc).toContain('track.setAttribute("aria-valuenow", "0");');
      expect(travelSrc).toContain('track.setAttribute("aria-label", "Travel progress");');
      expect(travelSrc).toContain('trackLine.setAttribute("aria-hidden", "true");');
      expect(travelSrc).toContain('trackFill.setAttribute("aria-hidden", "true");');
      expect(travelSrc).toContain('marker.setAttribute("aria-hidden", "true");');
      expect(travelSrc).toContain('setAttribute(track, "aria-valuenow", String(Math.round(pct)));');
      expect(travelSrc).toContain(
        "`Travel progress from ${spec.originLabel} to ${spec.destinationLabel}`",
      );
      const absorbIdx = travelSrc.indexOf("if (isTravelRepeatAbsorbKey(event))");
      const repeatIdx = travelSrc.indexOf("if (event.repeat || !isTravelSkipKey(event.code))");
      expect(absorbIdx).toBeGreaterThan(-1);
      expect(repeatIdx).toBeGreaterThan(absorbIdx);

      // Strict file line budgets & TypeScript hygiene.
      expect(lineCount("src/ui/save-toast.ts")).toBeLessThan(100);
      expect(lineCount("src/ui/travel-overlay.ts")).toBeLessThan(350);
      expect(lineCount("src/main.ts")).toBeLessThanOrEqual(418);

      const touched = [
        "src/ui/save-toast.ts",
        "src/ui/travel-overlay.ts",
        "src/main.ts",
      ];
      for (const file of touched) {
        const raw = readFileSync(file, "utf8");
        const codeOnly = stripComments(raw).replace(
          /(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g,
          '""',
        );
        expect(codeOnly, `${file} must have zero any / non-const as`).not.toMatch(
          /:\s*any\b|\bas\s+(?!const\b)[A-Za-z_$(\[{]/,
        );
        for (const [idx, line] of raw.split("\n").entries()) {
          expect(line.length, `${file}:${idx + 1} exceeds 100 cols`).toBeLessThanOrEqual(100);
        }
      }

      // Permanent 100% global <= 420-line src/ gate.
      const allNonTypes = listTsFiles("src").filter((file) => file !== "src/core/types.ts");
      for (const file of allNonTypes) {
        const lines = lineCount(file);
        expect(lines, `${file} must stay <= 420 lines (got ${lines})`).toBeLessThanOrEqual(420);
      }
    });
  },
);
