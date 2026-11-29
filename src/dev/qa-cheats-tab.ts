import {
  readQaCheatSnapshot,
  thresholdForLevel,
  type ConsoleOutcome,
  type ToolName,
} from "./console";
import type { QaConsoleSnapshot, QaTabView } from "./qa-console-ui";
import { qaEl } from "./qa-packs";
const el = qaEl;

export const TOOL_BUTTONS: readonly { id: ToolName; label: string }[] = [
  { id: "lantern", label: "Lantern" },
  { id: "lasso", label: "Lasso" },
  { id: "flute", label: "Flute" },
  { id: "map", label: "Map" },
];

export const SUPPLY_SLIDERS: readonly {
  id: "coins" | "snacks" | "tickets";
  label: string;
  max: number;
}[] = [
  { id: "coins", label: "Coins", max: 999 },
  { id: "snacks", label: "Snacks", max: 99 },
  { id: "tickets", label: "Tickets", max: 999 },
];

export const ACTION_BUTTONS: readonly { id: string; label: string; command: string }[] = [
  { id: "stickers-all", label: "All Stickers", command: "stickers all" },
  { id: "prizes-all", label: "All Prizes", command: "prizes all" },
  { id: "treats-all", label: "+1 All Treats", command: "treats all" },
  { id: "garden-ripe", label: "Ripen Garden", command: "garden ripe" },
];

function qaToggleBtn(label: string, onClick: (pressed: boolean) => void): HTMLButtonElement {
  const button = el("button", "qa-toggle");
  button.type = "button";
  button.setAttribute("aria-pressed", "false");
  button.textContent = label;
  button.addEventListener("click", () => onClick(button.getAttribute("aria-pressed") === "true"));
  return button;
}

/** Builds the QA Console Cheats tab panel (supplies, party level, tools, collections & story). */
export function buildCheatsTab(deps: {
  initialSnapshot: QaConsoleSnapshot;
  executeCommand: (rawLine: string) => Promise<ConsoleOutcome | null>;
}): QaTabView {
  let draggingSlider: HTMLInputElement | null = null;
  let lastSnapshot = deps.initialSnapshot;
  let lastMembersKey = "";

  const attachDragTracking = (slider: HTMLInputElement): void => {
    slider.addEventListener("pointerdown", () => { draggingSlider = slider; });
    const release = (): void => { if (draggingSlider === slider) draggingSlider = null; };
    slider.addEventListener("pointerup", release);
    slider.addEventListener("pointercancel", release);
    slider.addEventListener("blur", release);
  };

  const cheatsPanel = el("section", "qa-console-panel qa-cheats-panel");
  cheatsPanel.setAttribute("role", "tabpanel");
  cheatsPanel.dataset.qaPanel = "cheats";

  const suppliesSection = el("div", "qa-section");
  const suppliesTitle = el("h2", "qa-section-title");
  suppliesTitle.textContent = "Supplies";
  suppliesSection.append(suppliesTitle);
  const supplySliders = new Map<
    "coins" | "snacks" | "tickets",
    { slider: HTMLInputElement; value: HTMLSpanElement }
  >();
  for (const spec of SUPPLY_SLIDERS) {
    const row = el("label", "qa-slider-row");
    const name = el("span", "qa-slider-label"); name.textContent = spec.label;
    const readout = el("span", "qa-slider-value"); readout.textContent = "0";
    const slider = document.createElement("input");
    slider.type = "range"; slider.className = "qa-slider";
    slider.min = "0"; slider.max = String(spec.max); slider.step = "1";
    slider.dataset.qaSlider = spec.id; slider.setAttribute("aria-label", spec.label);
    attachDragTracking(slider);
    slider.addEventListener("input", () => { readout.textContent = slider.value; });
    slider.addEventListener("change", () => {
      if (draggingSlider === slider) draggingSlider = null;
      void deps.executeCommand(`${spec.id} ${slider.value}`);
    });
    row.append(name, slider, readout);
    suppliesSection.append(row);
    supplySliders.set(spec.id, { slider, value: readout });
  }

  const levelSection = el("div", "qa-section");
  const levelTitle = el("h2", "qa-section-title"); levelTitle.textContent = "Party Level";
  const levelRow = el("div", "qa-level-row");
  const memberSelect = document.createElement("select");
  memberSelect.className = "qa-select"; memberSelect.dataset.qaMember = "";
  memberSelect.setAttribute("aria-label", "Party member");
  const levelSlider = document.createElement("input");
  levelSlider.type = "range"; levelSlider.className = "qa-slider";
  levelSlider.min = "1"; levelSlider.max = "99"; levelSlider.step = "1";
  levelSlider.dataset.qaSlider = "level"; levelSlider.setAttribute("aria-label", "Level");
  const levelReadout = el("span", "qa-slider-value qa-level-value");
  levelReadout.textContent = "Lv 1 (0 XP)";
  attachDragTracking(levelSlider);
  const formatLevel = (level: number, xp: number): string => `Lv ${level} (${xp} XP)`;
  const syncMemberLevel = (snapshot: QaConsoleSnapshot): void => {
    const cheats = readQaCheatSnapshot(snapshot.context, snapshot.state, snapshot.partyNames);
    const picked = cheats.members.find((m) => m.id === memberSelect.value) ?? cheats.members[0];
    if (picked === undefined || draggingSlider === levelSlider) return;
    levelSlider.value = String(picked.level);
    levelReadout.textContent = formatLevel(picked.level, picked.xp);
  };
  memberSelect.addEventListener("change", () => {
    draggingSlider = null;
    syncMemberLevel(lastSnapshot);
  });
  levelSlider.addEventListener("input", () => {
    const level = Number(levelSlider.value);
    levelReadout.textContent = formatLevel(
      level,
      thresholdForLevel(lastSnapshot.context.thresholds, level),
    );
  });
  levelSlider.addEventListener("change", () => {
    if (draggingSlider === levelSlider) draggingSlider = null;
    const who = memberSelect.value === "" ? "fae" : memberSelect.value;
    void deps.executeCommand(`level ${who} ${levelSlider.value}`);
  });
  levelRow.append(memberSelect, levelSlider, levelReadout);
  levelSection.append(levelTitle, levelRow);

  const toolsSection = el("div", "qa-section");
  const toolsTitle = el("h2", "qa-section-title"); toolsTitle.textContent = "Tools";
  const toolsGrid = el("div", "qa-chip-grid");
  const toolButtons = new Map<ToolName, HTMLButtonElement>();
  for (const spec of TOOL_BUTTONS) {
    const button = qaToggleBtn(spec.label, (on) => {
      void deps.executeCommand(`${spec.id} ${on ? "off" : "on"}`);
    });
    button.dataset.qaTool = spec.id;
    toolButtons.set(spec.id, button);
    toolsGrid.append(button);
  }
  toolsSection.append(toolsTitle, toolsGrid);

  const storySection = el("div", "qa-section");
  const storyTitle = el("h2", "qa-section-title"); storyTitle.textContent = "Collections & Story";
  const storyGrid = el("div", "qa-chip-grid");
  const keepsakesButton = qaToggleBtn("Keepsakes", (on) => {
    void deps.executeCommand(`keepsakes ${on ? "off" : "on"}`);
  });
  keepsakesButton.dataset.qaToggle = "keepsakes";
  const gemsButton = qaToggleBtn("Star Gems", (all) => {
    void deps.executeCommand(`gems ${all ? "clear" : "all"}`);
  });
  gemsButton.dataset.qaToggle = "gems";
  const fishButton = qaToggleBtn("Fish", (all) => {
    void deps.executeCommand(`fish ${all ? "clear" : "all"}`);
  });
  fishButton.dataset.qaToggle = "fish";
  storyGrid.append(keepsakesButton, gemsButton, fishButton);
  for (const spec of ACTION_BUTTONS) {
    const button = el("button", "qa-action");
    button.type = "button"; button.dataset.qaAction = spec.id; button.textContent = spec.label;
    button.addEventListener("click", () => { void deps.executeCommand(spec.command); });
    storyGrid.append(button);
  }
  storySection.append(storyTitle, storyGrid);
  cheatsPanel.append(suppliesSection, levelSection, toolsSection, storySection);

  return {
    panel: cheatsPanel,
    sync: (snapshot) => {
      lastSnapshot = snapshot;
      const cheats = readQaCheatSnapshot(snapshot.context, snapshot.state, snapshot.partyNames);
      const supplyValues: Record<"coins" | "snacks" | "tickets", number> = {
        coins: cheats.coins, snacks: cheats.snacks, tickets: cheats.tickets,
      };
      for (const spec of SUPPLY_SLIDERS) {
        const pair = supplySliders.get(spec.id);
        if (pair === undefined || draggingSlider === pair.slider) continue;
        const amount = supplyValues[spec.id];
        pair.slider.value = String(amount);
        pair.value.textContent = String(amount);
      }
      const membersKey = cheats.members.map((m) => `${m.id}:${m.name}`).join("|");
      if (membersKey !== lastMembersKey) {
        const prior = memberSelect.value;
        lastMembersKey = membersKey;
        memberSelect.replaceChildren();
        for (const member of cheats.members) {
          const option = document.createElement("option");
          option.value = member.id; option.textContent = member.name;
          memberSelect.append(option);
        }
        memberSelect.value = cheats.members.some((m) => m.id === prior) ? prior : "fae";
      }
      syncMemberLevel(snapshot);
      for (const spec of TOOL_BUTTONS) {
        toolButtons.get(spec.id)?.setAttribute("aria-pressed", String(cheats.tools[spec.id]));
      }
      keepsakesButton.setAttribute("aria-pressed", String(cheats.keepsakesOn));
      gemsButton.setAttribute("aria-pressed", String(cheats.gemsAll));
      fishButton.setAttribute("aria-pressed", String(cheats.fishAll));
    },
  };
}
