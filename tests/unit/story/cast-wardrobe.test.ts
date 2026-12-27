import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAST } from "../../../src/wool/cast.js";

/** Not people with a face of their own: a signpost, the rescued animals, the fairies. */
const NOT_TAILORED = /^(bus-stop|sanctuary-.*|fairy-.*)$/;

function townsfolk(): string[] {
  const ids = new Set<string>();
  for (const name of readdirSync("content/areas").filter((file) => file.endsWith(".json"))) {
    const area: unknown = JSON.parse(readFileSync(`content/areas/${name}`, "utf8"));
    if (typeof area !== "object" || area === null || !("npcs" in area)
      || !Array.isArray(area.npcs)) continue;
    for (const npc of area.npcs) if (typeof npc.id === "string") ids.add(npc.id);
  }
  return [...ids].filter((id) => !NOT_TAILORED.test(id)).sort();
}

describe("the cast's wardrobe", () => {
  it("dresses every named person on purpose, never from the random rack", () => {
    const people = townsfolk();
    expect(people.length).toBeGreaterThan(20);
    expect(people.filter((id) => CAST[id] === undefined)).toEqual([]);
  });
});
