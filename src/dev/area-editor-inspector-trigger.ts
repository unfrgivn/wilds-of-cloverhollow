import type { ExitCue, ExitKind } from "../core";
import {
  clearSignPos,
  deleteTrigger,
  effectiveSignPos,
  moveSignPos,
  updateTrigger,
} from "./area-editor-model";
import { el } from "./area-editor-dom";
import {
  fieldRow,
  isExitCueOrAuto,
  isExitKind,
  numInput,
  selectInput,
  textInput,
  type InspectorContext,
} from "./area-editor-inspector-fields";

export function renderTriggerInspector(
  container: HTMLElement, ctx: InspectorContext, trigId: string,
): void {
  const trig = ctx.patch.triggers.find((t) => t.id === trigId);
  if (trig === undefined) return;
  container.append(el("h3", "ed-sec-title", `Trigger: ${trig.id}`));
  container.append(
    fieldRow("ID", textInput(trig.id, (val) => {
      const next = updateTrigger(ctx.patch, trig.id, { id: val });
      const renamed = next.triggers.find((t) => t.id === val.trim());
      ctx.onPatch(next, renamed ? { kind: "trigger", id: renamed.id } : undefined);
    })),
  );
  const kindOpts = [
    { value: "", label: "(default)" },
    { value: "door", label: "door" },
    { value: "pathway", label: "pathway" },
    { value: "stairs", label: "stairs" },
    { value: "arch", label: "arch" },
  ];
  const cueOpts = [
    { value: "auto", label: "auto" },
    { value: "signpost", label: "signpost" },
    { value: "ring", label: "ring" },
    { value: "none", label: "none" },
  ];
  const kindCueRow = el("div", "ed-two-col");
  kindCueRow.append(
    fieldRow("Kind", selectInput(kindOpts, trig.kind ?? "", (val) => {
      const kind: ExitKind | "" = isExitKind(val) ? val : "";
      ctx.onPatch(updateTrigger(ctx.patch, trig.id, { kind }));
    })),
    fieldRow("Cue", selectInput(cueOpts, trig.cue ?? "auto", (val) => {
      if (isExitCueOrAuto(val)) ctx.onPatch(updateTrigger(ctx.patch, trig.id, { cue: val }));
    })),
  );
  container.append(kindCueRow);
  container.append(fieldRow("Label", textInput(trig.label ?? "", (val) => {
    ctx.onPatch(updateTrigger(ctx.patch, trig.id, { label: val }));
  })));
  const areaOpts = Object.values(ctx.world.areas)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((a) => ({ value: a.id, label: `${a.id} (${a.name})` }));
  const targetArea = ctx.world.areas[trig.target.area];
  const spawnIds = targetArea ? Object.keys(targetArea.spawns) : [trig.target.spawn];
  const spawnOpts = spawnIds.map((s) => ({ value: s, label: s }));
  if (!spawnIds.includes(trig.target.spawn)) {
    spawnOpts.unshift({ value: trig.target.spawn, label: `${trig.target.spawn} (missing!)` });
  }
  const targetRow = el("div", "ed-two-col");
  targetRow.append(
    fieldRow("Target Area", selectInput(areaOpts, trig.target.area, (newArea) => {
      const dest = ctx.world.areas[newArea];
      const destSpawns = dest ? Object.keys(dest.spawns) : [];
      const spawn = destSpawns.includes(trig.target.spawn)
        ? trig.target.spawn
        : (destSpawns[0] ?? "");
      ctx.onPatch(updateTrigger(ctx.patch, trig.id, { target: { area: newArea, spawn } }));
    })),
    fieldRow("Target Spawn", selectInput(spawnOpts, trig.target.spawn, (spawn) => {
      ctx.onPatch(updateTrigger(ctx.patch, trig.id, { target: { area: trig.target.area, spawn } }));
    })),
  );
  container.append(targetRow);

  const oneWayWrap = el("label", "ed-check-row");
  const oneWayCb = el("input");
  oneWayCb.type = "checkbox";
  oneWayCb.checked = trig.oneWay === true;
  oneWayCb.addEventListener("change", () => {
    ctx.onPatch(updateTrigger(ctx.patch, trig.id, { oneWay: oneWayCb.checked }));
  });
  oneWayWrap.append(oneWayCb, el("span", undefined, "One-way portal (skip return check)"));
  container.append(oneWayWrap);

  const reqVar = textInput(trig.requires?.variable ?? "", (variable) => {
    const knot = trig.requires?.knot ?? "";
    const req = variable.trim() || knot.trim() ? { variable: variable.trim(), knot } : null;
    ctx.onPatch(updateTrigger(ctx.patch, trig.id, { requires: req }));
  });
  const reqKnot = textInput(trig.requires?.knot ?? "", (knot) => {
    const variable = trig.requires?.variable ?? "";
    const req = variable.trim() || knot.trim() ? { variable, knot: knot.trim() } : null;
    ctx.onPatch(updateTrigger(ctx.patch, trig.id, { requires: req }));
  }, "editor-story-knots");
  const reqRow = el("div", "ed-two-col");
  reqRow.append(fieldRow("Req Variable", reqVar), fieldRow("Req Knot", reqKnot));
  container.append(reqRow);

  const areaRef = {
    width: ctx.area.width, height: ctx.area.height,
    spawns: ctx.patch.spawns, walkable: ctx.patch.walkable,
  };
  const effSign = effectiveSignPos(areaRef, trig);
  const signRow = el("div", "ed-inline");
  const sx = numInput(trig.signPos?.x ?? effSign.x, (x) => {
    ctx.onPatch(moveSignPos(ctx.patch, trig.id, { x, y: trig.signPos?.y ?? effSign.y }));
  });
  const sy = numInput(trig.signPos?.y ?? effSign.y, (y) => {
    ctx.onPatch(moveSignPos(ctx.patch, trig.id, { x: trig.signPos?.x ?? effSign.x, y }));
  });
  const resetSign = el("button", "ed-btn ed-btn-sm", "Reset Auto");
  resetSign.type = "button";
  resetSign.disabled = trig.signPos === undefined;
  resetSign.addEventListener("click", () => ctx.onPatch(clearSignPos(ctx.patch, trig.id)));
  signRow.append(sx, sy, resetSign);
  container.append(fieldRow(trig.signPos ? "SignPos (custom)" : "SignPos (auto)", signRow));

  const actions = el("div", "ed-actions");
  const jumpBtn = el("button", "ed-btn ed-btn-primary", "Jump to Target ->");
  jumpBtn.type = "button";
  jumpBtn.dataset.testid = "jump-to-target";
  jumpBtn.disabled = targetArea === undefined;
  jumpBtn.addEventListener("click", () => {
    ctx.onJump(trig.target.area, { kind: "spawn", id: trig.target.spawn });
  });
  const delBtn = el("button", "ed-btn ed-btn-danger", "Delete Trigger");
  delBtn.type = "button";
  delBtn.addEventListener("click", () => ctx.onPatch(deleteTrigger(ctx.patch, trig.id), null));
  actions.append(jumpBtn, delBtn);
  container.append(actions);
}

