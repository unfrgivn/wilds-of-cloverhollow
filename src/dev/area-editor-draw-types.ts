import type { Area } from "../core";
import type { EditorLayers, EditorPatch, EditorSelection } from "./area-editor-model";
import type { SpawnPartySlotStatus } from "./area-editor-validate";

export type EditorOverlayDrawParams = {
  area: Area;
  patch: EditorPatch;
  layers: EditorLayers;
  selection: EditorSelection;
  partySlotsBySpawn: Record<string, SpawnPartySlotStatus[]>;
  playerRadius: number;
  interactRange: number;
  mode: "edit" | "walk";
};
