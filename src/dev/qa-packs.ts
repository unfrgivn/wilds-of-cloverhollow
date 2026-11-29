import { Preferences } from "@capacitor/preferences";

export type QaPack = {
  id: string; label: string; note: string; fixture: string; run: string;
  tick: number; interim: boolean; hash: string;
};
type RawModule = string | Record<string, unknown>;
export type PackState = { pack: QaPack; save: string };

// Console saves live beside the player's slot, never inside it (spec 11).
const slotIndexKey = "cloverhollow-qa-slots";
const slotKey = (name: string): string => `cloverhollow-qa-save:${name}`;
export type QaSlotMeta = { name: string; tick: number; hash: string };

function isSlotMeta(value: unknown): value is QaSlotMeta {
  if (typeof value !== "object" || value === null) return false;
  const entry: Record<string, unknown> = Object.fromEntries(Object.entries(value));
  return typeof entry.name === "string" && entry.name !== "" &&
    /^[a-z0-9][a-z0-9-]{0,23}$/.test(entry.name) &&
    typeof entry.tick === "number" && typeof entry.hash === "string";
}

async function readSlotIndex(): Promise<QaSlotMeta[]> {
  const { value } = await Preferences.get({ key: slotIndexKey });
  if (value === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isSlotMeta);
}

// The console's saved slots, listed in the QA menu after the packs. A slot
// whose save is missing (cleared storage) drops out of the list.
export async function loadQaSlots(): Promise<PackState[]> {
  const slots: PackState[] = [];
  for (const meta of await readSlotIndex()) {
    const { value } = await Preferences.get({ key: slotKey(meta.name) });
    if (value === null) continue;
    slots.push({
      pack: {
        id: `slot:${meta.name}`, label: `Saved: ${meta.name}`,
        note: `A console save at tick ${meta.tick}.`, fixture: "console", run: "",
        tick: meta.tick, interim: true, hash: meta.hash,
      },
      save: value,
    });
  }
  return slots;
}

export async function saveQaSlot(meta: QaSlotMeta, save: string): Promise<void> {
  const index = (await readSlotIndex()).filter((entry) => entry.name !== meta.name);
  index.push(meta);
  await Preferences.set({ key: slotKey(meta.name), value: save });
  await Preferences.set({ key: slotIndexKey, value: JSON.stringify(index) });
}

const metadata = import.meta.glob("../../content/qa/saves.json", {
  eager: true, import: "default",
});
const saveFiles = import.meta.glob("../../content/qa/saves/*.json", {
  eager: true, query: "?raw", import: "default",
});

function isPack(item: unknown): item is QaPack {
  if (typeof item !== "object" || item === null) return false;
  const value: Record<string, unknown> = Object.fromEntries(Object.entries(item));
  return typeof value.id === "string" && typeof value.label === "string" &&
    typeof value.note === "string" && typeof value.fixture === "string" &&
    typeof value.run === "string" && typeof value.tick === "number" &&
    typeof value.interim === "boolean" && typeof value.hash === "string";
}

function readMetadata(): QaPack[] {
  const value = Object.values(metadata)[0];
  if (!Array.isArray(value)) throw new Error("QA save manifest is not an array");
  return value.map((item, index) => {
    if (!isPack(item)) throw new Error(`Invalid QA save manifest entry ${index}`);
    return item;
  });
}

function rawString(value: RawModule | undefined): string | null {
  if (typeof value === "string") return value;
  if (value !== undefined && typeof value.default === "string") return value.default;
  return null;
}

export function loadQaPacks(): PackState[] {
  return readMetadata().map((pack) => {
    const path = Object.keys(saveFiles).find((item) => item.endsWith(`/${pack.id}.json`));
    const save = rawString(path === undefined ? undefined : saveFiles[path]);
    if (save === null) throw new Error(`Missing QA save ${pack.id}`);
    return { pack, save };
  });
}

export function qaPackFromUrl(packs: PackState[], search: string): PackState | null {
  const id = new URLSearchParams(search).get("qa");
  if (id === null) return null;
  const found = packs.find((item) => item.pack.id === id);
  if (found === undefined)
    throw new Error(
      `Unknown QA save "${id}". Known saves: ${packs.map((item) => item.pack.id).join(", ")}`,
    );
  return found;
}

export function qaEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag); node.className = className; return node;
}

export function createQaMenu(root: HTMLElement, entries: PackState[]): {
  render: (visible: boolean, selected: number) => void;
  onChoose: (callback: (pack: PackState) => void) => void;
  onCancel: (callback: () => void) => void;
  setEntries: (entries: PackState[]) => void;
} {
  let choose: (pack: PackState) => void = () => undefined;
  let cancel: () => void = () => undefined;
  const menu = qaEl("main", "qa-menu");
  menu.hidden = true; menu.setAttribute("aria-label", "QA save library");
  const card = qaEl("div", "qa-card");
  const heading = qaEl("h1", "qa-heading");
  heading.textContent = "QA save library";
  const list = qaEl("div", "qa-list"); list.setAttribute("role", "listbox");
  let buttons: HTMLButtonElement[] = [];
  const buildOptions = (items: PackState[]): void => {
    for (const button of buttons) button.remove();
    buttons = items.map((item) => {
      const button = qaEl("button", "qa-option");
      button.type = "button"; button.dataset.id = item.pack.id;
      const label = qaEl("strong", "qa-option-label");
      label.textContent = item.pack.label;
      const note = qaEl("small", "qa-option-note");
      note.textContent = item.pack.note;
      button.append(label, note);
      button.addEventListener("click", () => choose(item));
      list.append(button); return button;
    });
  };
  buildOptions(entries);
  card.append(heading, list); menu.append(card); root.append(menu);
  const back = qaEl("button", "qa-back"); back.type = "button"; back.textContent = "Back to title";
  back.addEventListener("click", () => cancel()); card.append(back);
  return {
    onChoose: (callback) => { choose = callback; },
    onCancel: (callback) => { cancel = callback; },
    setEntries: (items) => { buildOptions(items); },
    render: (visible, selected) => {
      menu.hidden = !visible;
      buttons.forEach((button, index) => button.setAttribute(
        "aria-selected", String(index === selected),
      ));
    },
  };
}

export function createQaBadge(root: HTMLElement): {
  render: (pack: QaPack | null) => void;
  onOpen: (callback: () => void) => void;
} {
  let open: () => void = () => undefined;
  const badge = qaEl("button", "qa-badge");
  badge.type = "button"; badge.hidden = true;
  badge.addEventListener("click", () => open());
  root.append(badge);
  return {
    onOpen: (callback) => { open = callback; },
    render: (pack) => {
      badge.hidden = pack === null;
      badge.textContent = pack === null ? "" : `QA · ${pack.label}`;
    },
  };
}

export function createSandboxPack(tick: number): QaPack {
  return {
    id: "sandbox",
    label: "Sandbox",
    note: "Live QA sandbox.",
    fixture: "sandbox",
    run: "",
    tick,
    interim: true,
    hash: "",
  };
}

/** Enters a synthetic Sandbox QA pack when a live-game edit occurs outside QA mode. */
export function ensureSandboxPack(
  activePack: PackState | null,
  tick: number,
): { pack: PackState; enteredSandbox: boolean } {
  if (activePack !== null) return { pack: activePack, enteredSandbox: false };
  return { pack: { pack: createSandboxPack(tick), save: "" }, enteredSandbox: true };
}

/** Returns true when the dev/harness touch QA trigger pill should be visible. */
export function shouldShowQaTouchTrigger(flags: {
  blocked: boolean;
  hasActivePack: boolean;
  menuOpen: boolean;
  consoleOpen: boolean;
  titleOpen: boolean;
  photoMode: boolean;
}): boolean {
  return (
    !flags.blocked &&
    !flags.hasActivePack &&
    !flags.menuOpen &&
    !flags.consoleOpen &&
    !flags.titleOpen &&
    !flags.photoMode
  );
}

export function createQaTouchTrigger(root: HTMLElement): {
  render: (visible: boolean) => void;
  onOpen: (callback: () => void) => void;
} {
  let open: () => void = () => undefined;
  const trigger = qaEl("button", "qa-touch-trigger");
  trigger.type = "button";
  trigger.hidden = true;
  trigger.textContent = "QA";
  trigger.setAttribute("aria-label", "Open QA console");
  trigger.addEventListener("click", () => open());
  root.append(trigger);
  return {
    onOpen: (callback) => { open = callback; },
    render: (visible) => {
      trigger.hidden = !visible;
    },
  };
}

export function createQaError(root: HTMLElement, message: string): void {
  const menu = qaEl("main", "qa-menu");
  const card = qaEl("div", "qa-card");
  const heading = qaEl("h1", "qa-heading"); heading.textContent = "QA save error";
  const detail = qaEl("p", "qa-error"); detail.textContent = message;
  card.append(heading, detail); menu.append(card); root.append(menu);
}
