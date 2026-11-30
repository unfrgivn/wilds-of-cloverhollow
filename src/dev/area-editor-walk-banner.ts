import type { EditorPanelController } from "./area-editor-panel-types";
import type { WalkController } from "./area-editor-walk";

export type WalkBannerDeps = {
  panel: EditorPanelController;
  walk: WalkController;
  isWalkMode: () => boolean;
  currentAreaId: () => string;
  onSelectArea: (areaId: string, spawn: string) => void;
};

export function createWalkBanner(deps: WalkBannerDeps): () => void {
  const render = (): void => {
    const door = deps.isWalkMode() ? deps.walk.pendingDoor() : null;
    deps.panel.setWalkBanner(
      door,
      () => {
        if (door === null) return;
        deps.walk.setPendingDoor(null);
        deps.onSelectArea(door.area, door.spawn);
      },
      () => {
        deps.walk.setPendingDoor(null);
        deps.walk.enter(deps.currentAreaId(), deps.walk.spawnId());
        deps.walk.nav().clear();
        render();
      },
    );
  };
  return render;
}
