import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { importErrors, stripComments, stripStringLiterals } from "../../../tools/purity";

function srcTsFiles(dir = "src"): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? srcTsFiles(full) : full.endsWith(".ts") ? [full] : [];
  });
}

function insideTryCatch(code: string, offset: number): boolean {
  let depth = 0;
  for (let i = offset; i >= 0; i -= 1) {
    const ch = code[i];
    if (ch === "}") depth += 1;
    else if (ch === "{") {
      if (depth > 0) depth -= 1;
      else if (/\btry\s*$/.test(code.slice(Math.max(0, i - 16), i))) {
        let d = 1;
        for (let j = i + 1; j < code.length; j += 1) {
          if (code[j] === "{") d += 1;
          else if (code[j] === "}" && --d === 0)
            return /^\s*catch\b/.test(code.slice(j + 1, j + 24));
        }
      }
    }
  }
  return false;
}

describe("purity scan comment stripping", () => {
  it("blanks line and block comments but keeps code and line numbers", () => {
    const source = "/** a ** b, Date */\nconst x = 1; // performance\nconst y = x * 2;";
    const stripped = stripComments(source);
    expect(stripped).not.toMatch(/\*\*|Date|performance/);
    expect(stripped).toContain("const x = 1;");
    expect(stripped).toContain("const y = x * 2;");
    expect(stripped.split("\n")).toHaveLength(3);
  });

  it("keeps comment markers that appear inside strings", () => {
    const source = 'const url = "http://x"; const pow = 2 ** 3;';
    expect(stripComments(source)).toBe(source);
  });

  it("allows only the Ink adapter package import", () => {
    expect(importErrors("src/core/ink.ts", 'import { Story } from "inkjs";')).toEqual([]);
    expect(importErrors("src/core/sim.ts", 'import "inkjs";')).toHaveLength(1);
    expect(importErrors("src/core/sim.ts", 'const x = import("inkjs");')).toHaveLength(1);
    expect(importErrors("src/core/sim.ts", 'import x from "../render/view";')).toHaveLength(1);
  });
});

describe("repository architecture invariants", () => {
  it("enforces global <=255-line src/ ceiling, zero any/non-const as, and crash-proof I/O", () => {
    const files = srcTsFiles().sort();
    expect(files.length).toBeGreaterThanOrEqual(740);
    expect(files).toContain("src/main.ts");
    expect(files).toContain("src/ui/title.ts");
    const overLimit: string[] = [];
    const badTypes: string[] = [];
    const unguarded: string[] = [];
    let pointerCaptures = 0;
    let storageCalls = 0;
    for (const file of files) {
      const raw = readFileSync(file, "utf8");
      if (file !== "src/core/types.ts") {
        const lines = raw.trimEnd().split("\n").length;
        if (lines > 255) overLimit.push(`${file}:${lines}`);
      }
      const code = stripStringLiterals(stripComments(raw))
        .replace(/^import\b[\s\S]*?from\s+["'][^"']*["'];?/gm, "")
        .replace(/^export\s+(?:type\s+)?\{[^}]*\}(?:\s+from\s+["'][^"']*["'])?;?/gm, "");
      if (/(?::\s*any\b|\bany\s*\[\]|<any>|\bas\s+(?!const\b)[A-Za-z_$(\[{])/.test(code)) {
        badTypes.push(file);
      }
      for (const m of code.matchAll(/\.setPointerCapture\(/g)) {
        pointerCaptures += 1;
        if (!insideTryCatch(code, m.index ?? 0)) unguarded.push(`${file}:setPointerCapture`);
      }
      for (const m of code.matchAll(/\b(?:localStorage|sessionStorage)\b/g)) {
        storageCalls += 1;
        if (!insideTryCatch(code, m.index ?? 0)) unguarded.push(`${file}:${m[0]}`);
      }
    }
    expect(overLimit).toEqual([]);
    expect(badTypes).toEqual([]);
    expect(pointerCaptures).toBeGreaterThanOrEqual(9);
    expect(storageCalls).toBeGreaterThanOrEqual(4);
    expect(unguarded).toEqual([]);
  });
});
