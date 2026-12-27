import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

// WebKit matches the whole page again on every `hidden` change while a rule like
// `:root:has(.toast:not([hidden])) .other` exists: 30 ms each on iOS. Use `data-shown`
// (watchShownOverlays in src/shell/shown-overlays.ts).
test("no stylesheet asks the root element what it contains", () => {
  const slow = globSync("src/**/*.css").filter((path) =>
    /(:root|html|body)[^\s{,]*:has\(/.test(readFileSync(path, "utf8")));
  expect(slow).toEqual([]);
});
