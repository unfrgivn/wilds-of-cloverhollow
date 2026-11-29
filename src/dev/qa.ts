import "../ui/qa.css";
import type { ConsoleOutcome } from "./console";
import { buildCheatsTab } from "./qa-cheats-tab";
import {
  buildSavesTab,
  buildSettingsTab,
  type QaConsoleHandlers,
  type QaConsoleSnapshot,
  type QaTabId,
} from "./qa-console-ui";
import { qaEl } from "./qa-packs";
const el = qaEl;

export { levelForThresholds, runConsoleCommand, thresholdForLevel } from "./console";
export type { ConsoleContext, ConsoleOutcome } from "./console";
export { ACTION_BUTTONS, buildCheatsTab, SUPPLY_SLIDERS, TOOL_BUTTONS } from "./qa-cheats-tab";
export {
  QA_SETTING_TOGGLES,
  buildSavesTab,
  buildSettingsTab,
  qaSettingPressed,
  type QaConsoleHandlers,
  type QaConsoleSnapshot,
  type QaSettingToggleId,
  type QaSettingsSnapshot,
} from "./qa-console-ui";
export {
  createQaBadge, createQaError, createQaMenu, createQaTouchTrigger, createSandboxPack,
  ensureSandboxPack, loadQaPacks, loadQaSlots, qaPackFromUrl, saveQaSlot, shouldShowQaTouchTrigger,
} from "./qa-packs";
export type { PackState, QaPack, QaSlotMeta } from "./qa-packs";

// The QA console (Milestone 67, spec 11): a tabbed GUI + command line over
// runConsoleCommand. The shell owns state, save slots, and settings; this DOM
// panel stays lazy until first open so unused controls never enter the page.
export function createQaConsole(root: HTMLElement, handlers: QaConsoleHandlers): {
  render: (snapshot: QaConsoleSnapshot) => void;
} {
  // Built on first open: the dev-only panel never sits in the page's DOM
  // while unused, so no game test can trip over its words (the kid's battle
  // asserts the word "Run" is nowhere on the page, and a hidden button would
  // count).
  let panel: HTMLElement | null = null;
  let input: HTMLInputElement | null = null;
  let syncView: (snapshot: QaConsoleSnapshot) => void = () => undefined;
  let wasOpen = false;

  const build = (): void => {
    let activeTab: QaTabId = "cheats";

    const madePanel = el("main", "qa-console");
    madePanel.hidden = true;
    madePanel.setAttribute("aria-label", "QA console");
    const card = el("div", "qa-console-card");

    // Header: title, active mode badge, and tab strip.
    const header = el("header", "qa-console-header");
    const titleRow = el("div", "qa-console-title-row");
    const heading = el("h1", "qa-heading qa-console-heading");
    heading.textContent = "QA console";
    const modeBadge = el("span", "qa-console-mode");
    titleRow.append(heading, modeBadge);

    const tabsBar = el("div", "qa-console-tabs");
    tabsBar.setAttribute("role", "tablist");
    tabsBar.setAttribute("aria-label", "QA console sections");
    const tabSpecs: readonly { id: QaTabId; label: string }[] = [
      { id: "cheats", label: "Cheats" },
      { id: "saves", label: "Saves" },
      { id: "settings", label: "Settings" },
    ];
    const tabButtons = new Map<QaTabId, HTMLButtonElement>();
    const tabPanels = new Map<QaTabId, HTMLElement>();

    const selectTab = (tab: QaTabId): void => {
      activeTab = tab;
      for (const [id, button] of tabButtons) {
        button.setAttribute("aria-selected", String(id === tab));
      }
      for (const [id, section] of tabPanels) {
        section.hidden = id !== tab;
      }
    };

    for (const spec of tabSpecs) {
      const button = el("button", "qa-console-tab");
      button.type = "button";
      button.setAttribute("role", "tab");
      button.dataset.qaTab = spec.id;
      button.textContent = spec.label;
      button.addEventListener("click", () => selectTab(spec.id));
      tabButtons.set(spec.id, button);
      tabsBar.append(button);
    }
    header.append(titleRow, tabsBar);

    const body = el("div", "qa-console-body");

    // Bottom bar: log + command input + close (created before command helpers).
    const footer = el("div", "qa-console-footer");
    const madeLog = el("div", "qa-console-log");
    madeLog.setAttribute("aria-live", "polite");
    const bar = el("div", "qa-console-bar");
    const form = el("form", "qa-console-form");
    const madeInput = document.createElement("input");
    madeInput.type = "text";
    madeInput.className = "qa-console-input";
    madeInput.autocomplete = "off";
    madeInput.spellcheck = false;
    madeInput.placeholder = "Type a command; help lists them";
    const run = el("button", "qa-console-run");
    run.type = "submit";
    run.textContent = "Run";
    form.append(madeInput, run);
    const close = el("button", "qa-console-close");
    close.type = "button";
    close.textContent = "Close (Esc)";
    close.addEventListener("click", () => handlers.close());
    bar.append(form, close);
    footer.append(madeLog, bar);

    const scrollLog = (): void => { madeLog.scrollTop = madeLog.scrollHeight; };
    const appendLog = (text: string, className: string): void => {
      const line = el("p", className);
      line.textContent = text;
      madeLog.append(line);
      while (madeLog.children.length > 200) madeLog.firstElementChild?.remove();
      scrollLog();
    };

    const executeCommand = async (rawLine: string): Promise<ConsoleOutcome | null> => {
      const line = rawLine.trim();
      if (line === "") return null;
      appendLog(`> ${line}`, "qa-console-cmd");
      const outcome = handlers.run(line);
      if (outcome.kind === "applied") appendLog(outcome.message, "qa-console-ok");
      else if (outcome.kind === "help") appendLog(outcome.message, "qa-console-help");
      else if (outcome.kind === "error") appendLog(outcome.message, "qa-console-error");
      else if (outcome.kind === "save")
        appendLog(await handlers.saveSlot(outcome.name), "qa-console-ok");
      else if (outcome.kind === "reset") {
        madeLog.replaceChildren();
        handlers.resetGame();
        return outcome;
      } else {
        const block = el("pre", "qa-console-save");
        block.dataset.qaExport = "";
        block.textContent = handlers.saveFile();
        madeLog.append(block);
        while (madeLog.children.length > 200) madeLog.firstElementChild?.remove();
        scrollLog();
      }
      syncView(handlers.getSnapshot());
      return outcome;
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const line = madeInput.value.trim();
      if (line === "") return;
      madeInput.value = "";
      void executeCommand(line);
    });

    const cheatsTab = buildCheatsTab({
      initialSnapshot: handlers.getSnapshot(),
      executeCommand,
    });
    tabPanels.set("cheats", cheatsTab.panel);

    const savesTab = buildSavesTab({
      executeCommand,
      onReset: () => {
        madeLog.replaceChildren();
        handlers.resetGame();
      },
      onLoadPack: (pack) => handlers.loadPack(pack),
    });
    tabPanels.set("saves", savesTab.panel);

    const settingsTab = buildSettingsTab(handlers, () => syncView(handlers.getSnapshot()));
    tabPanels.set("settings", settingsTab.panel);

    body.append(cheatsTab.panel, savesTab.panel, settingsTab.panel);
    card.append(header, body, footer);
    madePanel.append(card);
    root.append(madePanel);
    selectTab(activeTab);

    syncView = (snapshot) => {
      modeBadge.textContent =
        snapshot.activePack === null
          ? "Live game (edits enter QA)"
          : snapshot.activePack.label;
      modeBadge.classList.toggle("is-qa", snapshot.activePack !== null);
      cheatsTab.sync(snapshot);
      savesTab.sync(snapshot);
      settingsTab.sync(snapshot);
    };

    panel = madePanel;
    input = madeInput;
  };

  return {
    render: (snapshot) => {
      if (snapshot.open && panel === null) build();
      if (panel === null) return;
      panel.hidden = !snapshot.open;
      if (snapshot.open) syncView(snapshot);
      if (wasOpen !== snapshot.open) {
        wasOpen = snapshot.open;
        if (input === null) return;
        if (snapshot.open && snapshot.focusInput) input.focus();
        else if (!snapshot.open) input.blur();
      }
    },
  };
}
