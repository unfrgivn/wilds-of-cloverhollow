import type { ExitCue, ExitKind } from "../core";
import {
  deleteBlocker,
  deleteInteractable,
  deleteSpawn,
  FACINGS,
  moveInteractable,
  moveSpawn,
  renameSpawn,
  updateInteractable,
} from "./area-editor-model";
import { el } from "./area-editor-dom";
import {
  fieldRow,
  isPromptKind,
  numInput,
  selectInput,
  textInput,
  type InspectorContext,
} from "./area-editor-inspector-fields";
import { renderTriggerInspector } from "./area-editor-inspector-trigger";

export { type InspectorContext } from "./area-editor-inspector-fields";

function renderSpawnInspector(
  container: HTMLElement, ctx: InspectorContext, spawnId: string,
): void {
  const spawn = ctx.patch.spawns[spawnId];
  if (spawn === undefined) return;
  container.append(el("h3", "ed-sec-title", `Spawn: ${spawnId}`));
  container.append(fieldRow("ID", textInput(spawnId, (val) => {
    const next = renameSpawn(ctx.patch, spawnId, val);
    if (next !== ctx.patch) ctx.onPatch(next, { kind: "spawn", id: val.trim() });
  })));
  const posRow = el("div", "ed-inline");
  posRow.append(
    numInput(spawn.x, (x) => ctx.onPatch(moveSpawn(ctx.patch, spawnId, { x, y: spawn.y }))),
    numInput(spawn.y, (y) => ctx.onPatch(moveSpawn(ctx.patch, spawnId, { x: spawn.x, y }))),
  );
  container.append(fieldRow("Position (x, y)", posRow));
  const facingRow = el("div", "ed-facing-row");
  for (const dir of FACINGS) {
    const btn = el("button", `ed-btn ed-btn-sm${spawn.facing === dir ? " is-active" : ""}`, dir);
    btn.type = "button";
    btn.addEventListener("click", () => {
      const spawns = { ...ctx.patch.spawns, [spawnId]: { ...spawn, facing: dir } };
      ctx.onPatch({ ...ctx.patch, spawns });
    });
    facingRow.append(btn);
  }
  container.append(fieldRow("Facing (Q/E)", facingRow));

  const slots = ctx.validation.partySlotsBySpawn[spawnId] ?? [];
  const slotsBox = el("div", "ed-badges");
  slotsBox.dataset.testid = "party-slot-badges";
  for (const s of slots) {
    const ok = s.slot !== undefined;
    const text = `${s.name} ${ok ? "✓" : "✗"}`;
    const badge = el("span", `ed-badge ${ok ? "is-ok" : "is-err"}`, text);
    slotsBox.append(badge);
  }
  container.append(el("div", "ed-subhead", "Live Party Slots"), slotsBox);

  const incoming = ctx.validation.incomingBySpawn[spawnId] ?? [];
  container.append(el("div", "ed-subhead", `Incoming Portals (${incoming.length})`));
  const inList = el("div", "ed-link-list");
  if (incoming.length === 0) {
    inList.append(el("span", "ed-muted", "No incoming triggers target this spawn."));
  } else {
    for (const link of incoming) {
      const btn = el("button", "ed-link-btn", `${link.fromArea}.${link.triggerId}`);
      btn.type = "button";
      btn.addEventListener("click", () => {
        ctx.onJump(link.fromArea, { kind: "trigger", id: link.triggerId });
      });
      inList.append(btn);
    }
  }
  container.append(inList);
  const delBtn = el("button", "ed-btn ed-btn-danger", "Delete Spawn");
  delBtn.type = "button";
  delBtn.addEventListener("click", () => ctx.onPatch(deleteSpawn(ctx.patch, spawnId), null));
  container.append(el("div", "ed-actions"), delBtn);
}

function renderInteractableInspector(
  container: HTMLElement, ctx: InspectorContext, itemId: string,
): void {
  const item = ctx.patch.interactables.find((i) => i.id === itemId);
  if (item === undefined) return;
  container.append(el("h3", "ed-sec-title", `Interactable: ${item.id}`));
  container.append(fieldRow("ID", textInput(item.id, (val) => {
    const next = updateInteractable(ctx.patch, item.id, { id: val });
    const renamed = next.interactables.find((i) => i.id === val.trim());
    ctx.onPatch(next, renamed ? { kind: "interactable", id: renamed.id } : undefined);
  })));
  const posRow = el("div", "ed-inline");
  posRow.append(
    numInput(item.point.x, (x) =>
      ctx.onPatch(moveInteractable(ctx.patch, item.id, { x, y: item.point.y }))),
    numInput(item.point.y, (y) =>
      ctx.onPatch(moveInteractable(ctx.patch, item.id, { x: item.point.x, y }))),
  );
  container.append(fieldRow("Position (x, y)", posRow));
  const promptOpts = ["Look", "Talk", "Play", "Open"].map((p) => ({ value: p, label: p }));
  container.append(fieldRow("Prompt", selectInput(promptOpts, item.prompt, (val) => {
    if (isPromptKind(val)) ctx.onPatch(updateInteractable(ctx.patch, item.id, { prompt: val }));
  })));
  container.append(fieldRow("Story Knot", textInput(item.knot, (knot) => {
    ctx.onPatch(updateInteractable(ctx.patch, item.id, { knot: knot.trim() }));
  }, "editor-story-knots")));
  const validKnot = ctx.knotSet.has(item.knot);
  const knotBadge = el(
    "span",
    `ed-badge ${validKnot ? "is-ok" : "is-err"}`,
    validKnot ? "✓ Valid knot" : "✗ Unknown knot",
  );
  knotBadge.dataset.testid = "knot-status";
  container.append(knotBadge);
  const delBtn = el("button", "ed-btn ed-btn-danger", "Delete Interactable");
  delBtn.type = "button";
  delBtn.addEventListener("click", () => ctx.onPatch(deleteInteractable(ctx.patch, item.id), null));
  container.append(el("div", "ed-actions"), delBtn);
}

export function renderSelectedInspector(container: HTMLElement, ctx: InspectorContext): void {
  container.replaceChildren();
  const sel = ctx.selection;
  if (sel === null) {
    container.append(el("h3", "ed-sec-title", "Area Entities"));
    container.append(el("p", "ed-muted", "Click canvas items to edit, or pick below:"));
    const list = el("div", "ed-link-list");
    for (const t of ctx.patch.triggers) {
      const b = el("button", "ed-link-btn", `[T] ${t.id} -> ${t.target.area}.${t.target.spawn}`);
      b.type = "button";
      b.addEventListener("click", () => ctx.onSelect({ kind: "trigger", id: t.id }));
      list.append(b);
    }
    for (const id of Object.keys(ctx.patch.spawns)) {
      const b = el("button", "ed-link-btn", `[S] ${id}`);
      b.type = "button";
      b.addEventListener("click", () => ctx.onSelect({ kind: "spawn", id }));
      list.append(b);
    }
    for (const i of ctx.patch.interactables) {
      const b = el("button", "ed-link-btn", `[I] ${i.id} (${i.prompt})`);
      b.type = "button";
      b.addEventListener("click", () => ctx.onSelect({ kind: "interactable", id: i.id }));
      list.append(b);
    }
    container.append(list);
    return;
  }
  if (sel.kind === "trigger") return renderTriggerInspector(container, ctx, sel.id);
  if (sel.kind === "signPos") return renderTriggerInspector(container, ctx, sel.triggerId);
  if (sel.kind === "spawn") return renderSpawnInspector(container, ctx, sel.id);
  if (sel.kind === "interactable") return renderInteractableInspector(container, ctx, sel.id);
  const poly = sel.kind === "walkable" ? ctx.patch.walkable : ctx.patch.blockers[sel.index];
  const title = sel.kind === "walkable" ? "Walkable Boundary" : `Blocker #${sel.index + 1}`;
  container.append(el("h3", "ed-sec-title", title));
  container.append(el("div", "ed-badge is-ok", `${poly?.length ?? 0} vertices`));
  container.append(
    el("p", "ed-muted", "Drag squares to move vertices. Click (+) midpoints to insert. " +
      "Press Delete/Backspace to remove the selected vertex (> 3 vertices)."),
  );
  if (sel.kind === "blocker") {
    const delBtn = el("button", "ed-btn ed-btn-danger", "Delete Blocker");
    delBtn.type = "button";
    delBtn.addEventListener("click", () => ctx.onPatch(deleteBlocker(ctx.patch, sel.index), null));
    container.append(delBtn);
  }
}
