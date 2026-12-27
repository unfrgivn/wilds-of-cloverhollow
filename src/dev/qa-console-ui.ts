import { readoutOn, setReadout } from "../view3d/readout";
import type { State, TextSpeed } from "../core";
import type { ConsoleContext, ConsoleOutcome } from "./console";
import { qaEl as el, type PackState, type QaPack } from "./qa-packs";

export type QaSettingToggleId =
  | "gentleTiming" | "keyHints" | "reducedMotion" | "muted" | "photoMode" | "readout";

export const QA_SETTING_TOGGLES: readonly { id: QaSettingToggleId; label: string }[] = [
  { id: "gentleTiming", label: "Gentle Timing" },
  { id: "keyHints", label: "Key Hints" },
  { id: "reducedMotion", label: "Reduced Motion" },
  { id: "muted", label: "Mute Audio" },
  { id: "photoMode", label: "Photo Mode" },
  { id: "readout", label: "Frame Readout" },
];

export function qaSettingPressed(
  settings: QaSettingsSnapshot,
  id: QaSettingToggleId,
): "true" | "false" {
  return settings[id] === true ? "true" : "false";
}

export type QaSettingsSnapshot = {
  gentleTiming: boolean;
  keyHints: boolean;
  reducedMotion: boolean;
  muted: boolean;
  textSpeed: TextSpeed;
  photoMode: boolean;
  canPhotoMode: boolean;
  readout?: boolean;
};

export type QaConsoleSnapshot = {
  open: boolean;
  focusInput: boolean;
  activePack: QaPack | null;
  entries: readonly PackState[];
  state: State;
  context: ConsoleContext;
  partyNames: Readonly<Record<string, string>>;
  settings: QaSettingsSnapshot;
};

export type QaConsoleHandlers = {
  getSnapshot: () => QaConsoleSnapshot;
  run: (line: string) => ConsoleOutcome;
  saveSlot: (name: string) => Promise<string>;
  saveFile: () => string;
  loadPack: (pack: PackState) => void;
  resetGame: () => void;
  close: () => void;
  toggleGentleTiming: () => void;
  toggleKeyHints: () => void;
  toggleReducedMotion: () => void;
  toggleMute: () => void;
  setTextSpeed: (speed: TextSpeed) => void;
  togglePhotoMode: () => void;
};

export type QaTabId = "cheats" | "saves" | "settings";

export const TEXT_SPEED_OPTIONS: readonly { id: TextSpeed; label: string }[] = [
  { id: "cozy", label: "Cozy" },
  { id: "brisk", label: "Brisk" },
  { id: "instant", label: "Instant" },
];

export type QaTabView = {
  panel: HTMLElement;
  sync: (snapshot: QaConsoleSnapshot) => void;
};

function qaBtn(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const button = el("button", className);
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

export function buildSavesTab(deps: {
  executeCommand: (rawLine: string) => Promise<ConsoleOutcome | null>;
  onReset: () => void;
  onLoadPack: (pack: PackState) => void;
}): QaTabView {
  let lastPacksKey = "";
  const savesPanel = el("section", "qa-console-panel qa-saves-panel");
  savesPanel.setAttribute("role", "tabpanel");
  savesPanel.dataset.qaPanel = "saves";

  const slotBar = el("div", "qa-slot-bar");
  const slotInput = document.createElement("input");
  slotInput.type = "text";
  slotInput.className = "qa-slot-input";
  slotInput.dataset.qaSlotInput = "";
  slotInput.autocomplete = "off";
  slotInput.spellcheck = false;
  slotInput.placeholder = "slot-name";
  slotInput.setAttribute("aria-label", "QA slot name");
  const submitSlot = async (): Promise<void> => {
    const outcome = await deps.executeCommand(`save ${slotInput.value.trim()}`);
    if (outcome?.kind === "save") slotInput.value = "";
  };
  const saveSlotButton = qaBtn("qa-action qa-slot-save", "Save Slot", () => { void submitSlot(); });
  saveSlotButton.dataset.qaSlotSave = "";
  slotInput.addEventListener("keydown", (event) => {
    if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
      event.code === "Enter") { event.preventDefault(); void submitSlot(); }
  });
  const exportButton = qaBtn("qa-action qa-slot-export", "Export Save", () => {
    void deps.executeCommand("export");
  });
  exportButton.dataset.qaSlotExport = "";
  const resetButton = qaBtn("qa-reset-btn", "New Game (Clean Reset)", () => { deps.onReset(); });
  resetButton.dataset.qaReset = "";
  slotBar.append(slotInput, saveSlotButton, exportButton, resetButton);

  const packsList = el("div", "qa-console-packs");
  packsList.setAttribute("role", "list");
  packsList.setAttribute("aria-label", "QA saves");
  savesPanel.append(slotBar, packsList);

  return {
    panel: savesPanel,
    sync: (snapshot) => {
      const activeId = snapshot.activePack?.id ?? "";
      const packsKey = `${activeId}::${snapshot.entries
        .map((item) => `${item.pack.id}:${item.pack.label}:${item.pack.tick}`)
        .join("|")}`;
      if (packsKey === lastPacksKey) return;
      lastPacksKey = packsKey;
      packsList.replaceChildren();
      for (const item of snapshot.entries) {
        const button = qaBtn("qa-console-pack", "", () => deps.onLoadPack(item));
        button.dataset.id = item.pack.id;
        if (item.pack.id === activeId) button.setAttribute("aria-current", "true");
        const label = el("strong", "qa-console-pack-label");
        label.textContent = item.pack.label;
        const note = el("small", "qa-console-pack-note");
        note.textContent = item.pack.note;
        button.append(label, note);
        packsList.append(button);
      }
    },
  };
}

export function buildSettingsTab(handlers: QaConsoleHandlers, onSync: () => void): QaTabView {
  const settingsPanel = el("section", "qa-console-panel qa-settings-panel");
  settingsPanel.setAttribute("role", "tabpanel");
  settingsPanel.dataset.qaPanel = "settings";

  const togglesGrid = el("div", "qa-chip-grid");
  const settingActions: Record<QaSettingToggleId, () => void> = {
    gentleTiming: handlers.toggleGentleTiming,
    keyHints: handlers.toggleKeyHints,
    reducedMotion: handlers.toggleReducedMotion,
    muted: handlers.toggleMute,
    photoMode: handlers.togglePhotoMode,
    readout: () => { setReadout(!readoutOn()); },
  };
  const settingButtons = new Map<QaSettingToggleId, HTMLButtonElement>();
  for (const spec of QA_SETTING_TOGGLES) {
    const button = qaBtn("qa-toggle", spec.label, () => {
      settingActions[spec.id]();
      onSync();
    });
    button.dataset.qaSetting = spec.id;
    button.setAttribute("aria-pressed", "false");
    settingButtons.set(spec.id, button);
    togglesGrid.append(button);
  }

  const speedRow = el("div", "qa-speed-row");
  const speedLabel = el("span", "qa-section-title");
  speedLabel.textContent = "Text Speed";
  const speedGroup = el("div", "qa-segmented");
  speedGroup.setAttribute("role", "group");
  speedGroup.setAttribute("aria-label", "Text speed");
  const speedButtons = new Map<TextSpeed, HTMLButtonElement>();
  for (const spec of TEXT_SPEED_OPTIONS) {
    const button = qaBtn("qa-seg-btn", spec.label, () => {
      handlers.setTextSpeed(spec.id);
      onSync();
    });
    button.dataset.qaTextSpeed = spec.id;
    button.setAttribute("aria-pressed", "false");
    speedButtons.set(spec.id, button);
    speedGroup.append(button);
  }
  speedRow.append(speedLabel, speedGroup);
  settingsPanel.append(togglesGrid, speedRow);

  return {
    panel: settingsPanel,
    sync: (snapshot) => {
      for (const spec of QA_SETTING_TOGGLES) {
        settingButtons
          .get(spec.id)
          ?.setAttribute("aria-pressed", qaSettingPressed(snapshot.settings, spec.id));
      }
      const photoToggle = settingButtons.get("photoMode");
      if (photoToggle !== undefined) {
        photoToggle.disabled = !snapshot.settings.photoMode && !snapshot.settings.canPhotoMode;
      }
      for (const spec of TEXT_SPEED_OPTIONS) {
        speedButtons
          .get(spec.id)
          ?.setAttribute("aria-pressed", String(snapshot.settings.textSpeed === spec.id));
      }
    },
  };
}
