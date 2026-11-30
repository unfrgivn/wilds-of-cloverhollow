import { postAreaPatch, type AreaEditorSaveResponse } from "./area-editor-api";
import { serializeAreaPatch } from "./area-editor-model";
import type { EditorSession } from "./area-editor-session";
import type { EditorPanelController } from "./area-editor-panel-types";

export async function saveArea(
  session: EditorSession, panel: EditorPanelController,
): Promise<AreaEditorSaveResponse> {
  const id = session.getAreaId();
  const serialized = serializeAreaPatch(session.getPatch());
  const result = await postAreaPatch(id, serialized);
  if (!result.ok) {
    panel.showToast(`Save failed: ${result.error ?? "unknown"}; use Copy JSON`, "err");
    return result;
  }
  session.markSaved(serialized);
  panel.showToast(`Saved ${result.file ?? id} (${result.bytes ?? 0} B)`, "ok");
  return result;
}
