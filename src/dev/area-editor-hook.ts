import type { State } from "../core";
import type { EditorSession } from "./area-editor-session";
import type { AreaEditorHook, AreaEditorSaveResponse } from "./area-editor-api";

export type AreaEditorHookDeps = {
  session: EditorSession;
  isReady: () => boolean;
  getMode: () => "edit" | "walk";
  getState: () => State;
  getZoom: () => number;
  selectArea: (id: string) => Promise<void>;
  setMode: (mode: "edit" | "walk") => void;
  save: () => Promise<AreaEditorSaveResponse>;
};

export function createAreaEditorHook(deps: AreaEditorHookDeps): AreaEditorHook {
  const { session } = deps;
  return {
    selectArea: (id) => deps.selectArea(id),
    setMode: deps.setMode,
    select: session.setSelection,
    getInfo: () => {
      const state = deps.getState();
      const patch = session.getPatch();
      return {
        ready: deps.isReady(),
        areaId: session.getAreaId(),
        mode: deps.getMode(),
        dirty: session.isDirty(),
        selection: session.getSelection(),
        zoom: deps.getZoom(),
        player: { x: state.player.x, y: state.player.y, facing: state.facing },
        counts: {
          triggers: patch.triggers.length,
          spawns: Object.keys(patch.spawns).length,
          interactables: patch.interactables.length,
          blockers: patch.blockers.length,
        },
        patch,
      };
    },
    getValidation: session.getValidation,
    undo: session.undo,
    redo: session.redo,
    addTrigger: () => session.addEntity("trigger"),
    addSpawn: () => session.addEntity("spawn"),
    addInteractable: () => session.addEntity("interactable"),
    moveSelected: session.moveSelected,
    save: deps.save,
  };
}
