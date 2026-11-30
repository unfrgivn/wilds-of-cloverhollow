import { expect, test } from "@playwright/test";

test.describe("live area, portal & interactable editor", () => {
  test("edits plaza portals, party slots, interactables, undo/redo, walk test, and target jump",
    async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      await page.goto("./area-editor.html");
      await page.waitForFunction(
        () =>
          document.documentElement.dataset.areaEditorReady === "true" &&
          window.__areaEditor !== undefined,
      );

      // Verify both PixiJS scene canvas and 2D overlay canvas mounted cleanly on plaza.
      const canvases = page.locator(".ed-stage canvas");
      await expect(canvases).toHaveCount(2);
      const initial = await page.evaluate(() => window.__areaEditor?.getInfo());
      expect(initial?.ready).toBe(true);
      expect(initial?.areaId).toBe("plaza");
      expect(initial?.mode).toBe("edit");
      expect(initial?.dirty).toBe(false);
      await expect(page.getByTestId("validation-badge")).toContainText("0 errors");

      // Inspect pathway trigger `park-path` and drag its signPos via hook + undo.
      await page.evaluate(() => {
        window.__areaEditor?.select({ kind: "trigger", id: "park-path" });
      });
      await expect(page.getByTestId("inspector")).toContainText("Trigger: park-path");

      await page.evaluate(() => {
        window.__areaEditor?.select({ kind: "signPos", triggerId: "park-path" });
        window.__areaEditor?.moveSelected(10, -5);
      });
      const movedSign = await page.evaluate(() => {
        const info = window.__areaEditor?.getInfo();
        return info?.patch.triggers.find((t) => t.id === "park-path")?.signPos;
      });
      expect(movedSign).toBeDefined();
      await expect(page.getByTestId("unsaved-badge")).toBeVisible();
      await page.evaluate(() => window.__areaEditor?.undo());
      await expect(page.getByTestId("unsaved-badge")).toBeHidden();

      // Select spawn `park-path` and verify live party-slot badges & incoming portal link.
      await page.evaluate(() => {
        window.__areaEditor?.select({ kind: "spawn", id: "park-path" });
      });
      const slotBadges = page.getByTestId("party-slot-badges");
      await expect(slotBadges).toContainText("Maddie ✓");
      await expect(slotBadges).toContainText("Sue ✓");
      await expect(slotBadges).toContainText("Jordan ✓");
      await expect(page.getByTestId("inspector")).toContainText("park.plaza-path");

      // Add + move an interactable, then verify Undo and Redo.
      const beforeCount = initial?.counts.interactables ?? 0;
      const addedId = await page.evaluate(() => window.__areaEditor?.addInteractable() ?? "");
      expect(addedId.length).toBeGreaterThan(0);
      await expect(page.getByTestId("knot-status")).toContainText("Valid knot");

      const addedPos = await page.evaluate((id) => {
        const item = window.__areaEditor?.getInfo().patch.interactables.find((i) => i.id === id);
        return item?.point;
      }, addedId);
      expect(addedPos).toBeDefined();

      await page.evaluate(() => window.__areaEditor?.moveSelected(25, -15));
      const movedPos = await page.evaluate((id) => {
        const item = window.__areaEditor?.getInfo().patch.interactables.find((i) => i.id === id);
        return item?.point;
      }, addedId);
      expect(movedPos).toEqual({
        x: (addedPos?.x ?? 0) + 25,
        y: (addedPos?.y ?? 0) - 15,
      });

      await page.evaluate(() => window.__areaEditor?.undo());
      const afterUndoMove = await page.evaluate((id) => {
        const item = window.__areaEditor?.getInfo().patch.interactables.find((i) => i.id === id);
        return item?.point;
      }, addedId);
      expect(afterUndoMove).toEqual(addedPos);

      await page.evaluate(() => window.__areaEditor?.redo());
      const afterRedoMove = await page.evaluate((id) => {
        const item = window.__areaEditor?.getInfo().patch.interactables.find((i) => i.id === id);
        return item?.point;
      }, addedId);
      expect(afterRedoMove).toEqual(movedPos);

      // Undo both move and add so plaza returns cleanly to its baseline count.
      await page.evaluate(() => {
        window.__areaEditor?.undo();
        window.__areaEditor?.undo();
      });
      const restoredCount = await page.evaluate(
        () => window.__areaEditor?.getInfo().counts.interactables,
      );
      expect(restoredCount).toBe(beforeCount);

      // Switch to Test Walk mode with real `P` key press and walk Fae with real `ArrowDown`.
      await page.evaluate(() => {
        window.__areaEditor?.select({ kind: "spawn", id: "front-door" });
      });
      await page.keyboard.press("KeyP");
      await expect
        .poll(async () => (await page.evaluate(() => window.__areaEditor?.getInfo().mode)))
        .toBe("walk");

      const startY = await page.evaluate(() => window.__areaEditor?.getInfo().player.y ?? 0);
      await page.keyboard.down("ArrowDown");
      await expect
        .poll(async () => (await page.evaluate(() => window.__areaEditor?.getInfo().player.y ?? 0)))
        .toBeGreaterThan(startY + 12);
      await page.keyboard.up("ArrowDown");

      // Return to Edit mode with `P`, select `park-path`, and click "Jump to Target ->" into park.
      await page.keyboard.press("KeyP");
      await expect
        .poll(async () => (await page.evaluate(() => window.__areaEditor?.getInfo().mode)))
        .toBe("edit");

      await page.evaluate(() => {
        window.__areaEditor?.select({ kind: "trigger", id: "park-path" });
      });
      await page.getByTestId("jump-to-target").click();
      await expect
        .poll(async () => (await page.evaluate(() => window.__areaEditor?.getInfo().areaId)))
        .toBe("park");
      const parkInfo = await page.evaluate(() => window.__areaEditor?.getInfo());
      expect(parkInfo?.selection).toEqual({ kind: "spawn", id: "plaza-path" });
      expect(consoleErrors).toEqual([]);
    });
});
