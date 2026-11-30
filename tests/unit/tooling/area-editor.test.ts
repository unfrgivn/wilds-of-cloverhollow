import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Polygon } from "../../../src/core";
import { loadContent } from "../../../src/content/load";
import { collectStoryKnots } from "../../../src/content/portal-checks";
import {
  addBlocker,
  addInteractable,
  addSpawn,
  addTrigger,
  applyPatchToArea,
  clearSignPos,
  createHistory,
  DEFAULT_EDITOR_LAYERS,
  deleteBlocker,
  deleteInteractable,
  deleteSpawn,
  deleteTrigger,
  deleteVertex,
  effectiveSignPos,
  hitTestEditor,
  insertVertex,
  MAX_HISTORY_STEPS,
  moveInteractable,
  moveSignPos,
  moveSpawn,
  moveVertex,
  patchFromArea,
  pushHistory,
  redoHistory,
  renameSpawn,
  rotateSpawn,
  serializeAreaPatch,
  translatePolygon,
  undoHistory,
  updateInteractable,
  updateTrigger,
} from "../../../src/dev/area-editor-model";
import { validateEditedArea } from "../../../src/dev/area-editor-validate";
import { saveAreaPatchToDisk } from "../../../tools/vite-area-editor-plugin";

const { world } = loadContent();
const storyKnots = collectStoryKnots(world.story);
const plaza = world.areas.plaza;
if (plaza === undefined) throw new Error("Missing plaza area");

describe("area-editor-model", () => {
  it("round-trips patchFromArea, applyPatchToArea, and serializeAreaPatch cleanly", () => {
    const patch = patchFromArea(plaza);
    const updated = updateTrigger(patch, "park-path", {
      label: "   ",
      signPos: { x: 1412.6, y: 944.4 },
      oneWay: false,
      cue: "auto",
    });
    const serialized = serializeAreaPatch(updated);
    const parkPath = serialized.triggers.find((t) => t.id === "park-path");
    expect(parkPath).toBeDefined();
    expect(parkPath?.signPos).toEqual({ x: 1413, y: 944 });
    expect("label" in (parkPath ?? {})).toBe(false);
    expect("oneWay" in (parkPath ?? {})).toBe(false);
    expect("cue" in (parkPath ?? {})).toBe(false);

    const rebuilt = applyPatchToArea(plaza, serialized);
    expect(rebuilt.id).toBe("plaza");
    expect(rebuilt.props).toEqual(plaza.props);
    expect(rebuilt.triggers.find((t) => t.id === "park-path")?.signPos).toEqual({
      x: 1413,
      y: 944,
    });
  });

  it("edits vertices, polygons, spawns, signPos, triggers, interactables, and blockers", () => {
    let patch = patchFromArea(plaza);
    const baseLen = patch.walkable.length;
    patch = moveVertex(patch, { target: "walkable" }, 0, { x: 127, y: 303 }, true);
    expect(patch.walkable[0]).toEqual([125, 305]);

    patch = insertVertex(patch, { target: "walkable" }, 0, { x: 250, y: 300 });
    expect(patch.walkable).toHaveLength(baseLen + 1);
    patch = deleteVertex(patch, { target: "walkable" }, 1);
    expect(patch.walkable).toHaveLength(baseLen);

    // Deleting a vertex on a triangle is refused.
    const tri: Polygon = [[0, 0], [100, 0], [50, 100]];
    const triPatch = { ...patch, blockers: [tri] };
    expect(deleteVertex(triPatch, { target: "blocker", index: 0 }, 0).blockers[0]).toHaveLength(3);

    const beforeTrig = patch.triggers.find((t) => t.id === "park-path")!.polygon[0]!;
    patch = translatePolygon(patch, { target: "trigger", id: "park-path" }, 10, -5);
    const afterTrig = patch.triggers.find((t) => t.id === "park-path")!.polygon[0]!;
    expect(afterTrig).toEqual([beforeTrig[0] + 10, beforeTrig[1] - 5]);

    patch = moveSpawn(patch, "front-door", { x: 462, y: 508 }, true);
    expect(patch.spawns["front-door"]).toEqual({ x: 460, y: 510, facing: "right" });
    patch = rotateSpawn(patch, "front-door", 1);
    expect(patch.spawns["front-door"]?.facing).toBe("down");
    patch = renameSpawn(patch, "front-door", "front-entry");
    expect(patch.spawns["front-door"]).toBeUndefined();
    expect(patch.spawns["front-entry"]?.facing).toBe("down");

    patch = moveSignPos(patch, "park-path", { x: 1410, y: 950 });
    expect(patch.triggers.find((t) => t.id === "park-path")?.signPos).toEqual({ x: 1410, y: 950 });
    patch = clearSignPos(patch, "park-path");
    expect(patch.triggers.find((t) => t.id === "park-path")?.signPos).toBeUndefined();

    patch = moveInteractable(patch, "fountain", { x: 745, y: 565 });
    patch = updateInteractable(patch, "fountain", { prompt: "Talk", knot: "bakery" });
    expect(patch.interactables.find((i) => i.id === "fountain")).toEqual({
      id: "fountain",
      point: { x: 745, y: 565 },
      prompt: "Talk",
      knot: "bakery",
    });

    const addedT = addTrigger(patch, plaza, "park", "plaza-path");
    expect(addedT.patch.triggers.some((t) => t.id === addedT.id)).toBe(true);
    expect(deleteTrigger(addedT.patch, addedT.id).triggers.some((t) => t.id === addedT.id)).toBe(
      false,
    );

    const addedS = addSpawn(patch, plaza);
    expect(addedS.patch.spawns[addedS.id]).toBeDefined();
    expect(deleteSpawn(addedS.patch, addedS.id).spawns[addedS.id]).toBeUndefined();

    const addedI = addInteractable(patch, plaza, "fountain");
    expect(addedI.patch.interactables.some((i) => i.id === addedI.id)).toBe(true);
    expect(
      deleteInteractable(addedI.patch, addedI.id).interactables.some((i) => i.id === addedI.id),
    ).toBe(false);

    const addedB = addBlocker(patch, plaza);
    expect(addedB.patch.blockers).toHaveLength(patch.blockers.length + 1);
    expect(deleteBlocker(addedB.patch, addedB.index).blockers).toHaveLength(patch.blockers.length);
  });

  it("enforces hitTestEditor priority order and bounded undo/redo history", () => {
    const patch = patchFromArea(plaza);
    const parkTrig = patch.triggers.find((t) => t.id === "park-path");
    if (parkTrig === undefined) throw new Error("Missing park-path");
    const v0 = parkTrig.polygon[0]!;
    const v1 = parkTrig.polygon[1]!;

    // 1. Selected polygon vertex beats trigger body.
    const hitV = hitTestEditor(
      patch, plaza, { x: v0[0], y: v0[1] }, DEFAULT_EDITOR_LAYERS, 12,
      { kind: "trigger", id: "park-path" },
    );
    expect(hitV?.handle).toEqual({ kind: "vertex", target: "trigger", id: "park-path", vertex: 0 });

    // 2. Pathway signPos handle hits cleanly.
    const signPt = effectiveSignPos(plaza, parkTrig);
    const hitSign = hitTestEditor(patch, plaza, signPt, DEFAULT_EDITOR_LAYERS, 12, null);
    expect(hitSign?.selection).toEqual({ kind: "signPos", triggerId: "park-path" });

    // 3. Spawn circle hits cleanly.
    const spawnPt = patch.spawns["front-door"]!;
    const hitSpawn = hitTestEditor(patch, plaza, spawnPt, DEFAULT_EDITOR_LAYERS, 12, null);
    expect(hitSpawn?.selection).toEqual({ kind: "spawn", id: "front-door" });

    // 4. Interactable circle hits cleanly.
    const inter = patch.interactables.find((i) => i.id === "notice_board")!;
    const hitInter = hitTestEditor(patch, plaza, inter.point, DEFAULT_EDITOR_LAYERS, 12, null);
    expect(hitInter?.selection).toEqual({ kind: "interactable", id: "notice_board" });

    // 5. Selected polygon midpoint beats trigger interior.
    const mid = { x: (v0[0] + v1[0]) / 2, y: (v0[1] + v1[1]) / 2 };
    const hitMid = hitTestEditor(
      patch, plaza, mid, DEFAULT_EDITOR_LAYERS, 12, { kind: "trigger", id: "park-path" },
    );
    expect(hitMid?.handle).toEqual({
      kind: "midpoint", target: "trigger", id: "park-path", afterVertex: 0,
    });

    // Undo / redo history bounded at MAX_HISTORY_STEPS.
    let hist = createHistory(patch);
    for (let i = 1; i <= MAX_HISTORY_STEPS + 10; i += 1) {
      hist = pushHistory(hist, moveSpawn(hist.present, "front-door", { x: 450 + i, y: 500 }));
    }
    expect(hist.past).toHaveLength(MAX_HISTORY_STEPS);
    const beforeUndoX = hist.present.spawns["front-door"]!.x;
    hist = undoHistory(hist);
    expect(hist.present.spawns["front-door"]!.x).toBe(beforeUndoX - 1);
    hist = redoHistory(hist);
    expect(hist.present.spawns["front-door"]!.x).toBe(beforeUndoX);
  });
});

describe("area-editor-validate", () => {
  it("reports 0 errors and valid Maddie/Sue/Jordan slots for clean plaza", () => {
    const report = validateEditedArea(world, "plaza", plaza, storyKnots);
    expect(report.errors).toEqual([]);
    for (const spawnId of Object.keys(plaza.spawns)) {
      const slots = report.partySlotsBySpawn[spawnId] ?? [];
      expect(slots.length).toBeGreaterThanOrEqual(3);
      for (const id of ["maddie", "sue", "jordan"]) {
        const entry = slots.find((s) => s.memberId === id);
        expect(entry?.slot).toBeDefined();
      }
    }
    expect((report.incomingBySpawn["park-path"] ?? []).some((l) => l.fromArea === "park")).toBe(
      true,
    );
  });

  it("flags missing party slot and clearance when dragging a spawn into furniture/blocker", () => {
    const patch = moveSpawn(patchFromArea(plaza), "fountain", { x: 220, y: 450 });
    const edited = applyPatchToArea(plaza, patch);
    const report = validateEditedArea(world, "plaza", edited, storyKnots);
    const slots = report.partySlotsBySpawn.fountain ?? [];
    expect(slots.some((s) => s.slot === undefined)).toBe(true);
    expect(report.errors.some((e) => e.includes("clearance"))).toBe(true);
    expect(report.errors.some((e) => e.includes("has no slot"))).toBe(true);
  });

  it("flags invalid interactable knots and broken reciprocity unless oneWay is true", () => {
    const badKnotPatch = updateInteractable(patchFromArea(plaza), "fountain", {
      knot: "definitely_missing_knot_xyz",
    });
    const knotReport = validateEditedArea(
      world, "plaza", applyPatchToArea(plaza, badKnotPatch), storyKnots,
    );
    expect(knotReport.errors.some((e) => e.includes("definitely_missing_knot_xyz"))).toBe(true);

    // Removing park-path from plaza breaks reciprocity for park's return trigger into plaza.
    const noReturnPatch = deleteTrigger(patchFromArea(plaza), "park-path");
    const recReport = validateEditedArea(
      world, "plaza", applyPatchToArea(plaza, noReturnPatch), storyKnots,
    );
    expect(recReport.errors.some((e) => e.includes("no reciprocal return path"))).toBe(true);

    // Adding a trigger from park to an area with no return trigger flags reciprocity unless oneWay.
    const park = world.areas.park;
    if (park === undefined) throw new Error("Missing park area");
    const added = addTrigger(patchFromArea(park), park, "arcade", "door", { x: 500, y: 500 });
    const errRep = validateEditedArea(
      world, "park", applyPatchToArea(park, added.patch), storyKnots,
    );
    expect(errRep.errors.some((e) => e.includes("no reciprocal return path"))).toBe(true);

    const oneWayPatch = updateTrigger(added.patch, added.id, { oneWay: true });
    const okRep = validateEditedArea(
      world, "park", applyPatchToArea(park, oneWayPatch), storyKnots,
    );
    expect(okRep.errors.some((e) => e.includes("no reciprocal return path"))).toBe(false);
  });
});

describe("vite-area-editor-plugin saveAreaPatchToDisk", () => {
  it("patches only the 5 keys atomically and rejects invalid patches before write", async () => {
    const tmp = mkdtempSync(join(tmpdir(), "cloverhollow-editor-"));
    try {
      mkdirSync(join(tmp, "content", "areas"), { recursive: true });
      mkdirSync(join(tmp, "content", "props"), { recursive: true });
      const areaDest = join(tmp, "content", "areas", "plaza.json");
      const propsDest = join(tmp, "content", "props", "plaza.json");
      copyFileSync("content/areas/plaza.json", areaDest);
      copyFileSync("content/props/plaza.json", propsDest);

      const originalRaw = readFileSync(areaDest, "utf8");
      const moved = moveSignPos(patchFromArea(plaza), "park-path", { x: 1410, y: 952 });
      const patch = serializeAreaPatch(moved);
      const saved = await saveAreaPatchToDisk(tmp, "plaza", patch);
      expect(saved.ok).toBe(true);

      const writtenRaw = readFileSync(areaDest, "utf8");
      expect(writtenRaw.endsWith("\n")).toBe(true);
      const written: unknown = JSON.parse(writtenRaw);
      const original: unknown = JSON.parse(originalRaw);
      expect(written).toMatchObject({
        id: "plaza",
        name: "Town plaza",
        land: "cloverhollow",
        ground: "plaza",
        width: 1750,
        height: 1100,
      });
      if (
        typeof written === "object" && written !== null &&
        typeof original === "object" && original !== null &&
        "props" in written && "props" in original &&
        "ambient" in written && "ambient" in original &&
        "npcs" in written && "npcs" in original
      ) {
        expect(written.props).toEqual(original.props);
        expect(written.ambient).toEqual(original.ambient);
        expect(written.npcs).toEqual(original.npcs);
      }

      // Invalid patch must fail with 400 and leave disk untouched.
      const beforeBad = readFileSync(areaDest, "utf8");
      const badRes = await saveAreaPatchToDisk(tmp, "plaza", {
        ...patch,
        walkable: [[0, 0]],
      });
      expect(badRes.ok).toBe(false);
      if (!badRes.ok) expect(badRes.status).toBe(400);
      expect(readFileSync(areaDest, "utf8")).toBe(beforeBad);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
