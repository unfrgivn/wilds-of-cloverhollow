export type EditorShortcutDeps = {
  save: () => void;
  undo: () => void;
  redo: () => void;
  toggleMode: () => void;
};

export function bindEditorShortcuts(target: Window, deps: EditorShortcutDeps): void {
  target.addEventListener("keydown", (ev) => {
    const mod = ev.metaKey || ev.ctrlKey;
    if (mod && ev.code === "KeyS") {
      ev.preventDefault();
      deps.save();
      return;
    }
    if (mod && ev.code === "KeyZ") {
      ev.preventDefault();
      if (ev.shiftKey) deps.redo();
      else deps.undo();
      return;
    }
    if (mod && ev.code === "KeyY") {
      ev.preventDefault();
      deps.redo();
      return;
    }
    if (ev.target instanceof HTMLElement && ev.target.closest("input, textarea, select") !== null) {
      return;
    }
    if (!mod && !ev.altKey && ev.code === "KeyP") {
      ev.preventDefault();
      deps.toggleMode();
    }
  });
}
