import { targetInteractable, type SoundtrackState, type State, type World } from "../core";

export function createStateLogger(world: World): (state: State) => void {
  let previous: State | undefined;
  let lastPositionLog = -Infinity;
  let first = true;
  let previousDialogue = "";
  let previousMoving: boolean | undefined;
  let previousTarget: string | null | undefined;
  let previousArcade = "";
  return (state: State): void => {
    const areaChanged = previous !== undefined && state.area !== previous.area;
    const facingChanged = previous !== undefined && state.facing !== previous.facing;
    const positionChanged =
      previous !== undefined &&
      (state.player.x !== previous.player.x || state.player.y !== previous.player.y);
    const now = performance.now();
    const dialogue = state.dialogue;
    const dialogueKey = dialogue === null
      ? "closed"
      : `open|${dialogue.speaker ?? ""}|${dialogue.text}`;
    const dialogueChanged = dialogueKey !== previousDialogue;
    const target = targetInteractable(world, state)?.id ?? null;
    const movementChanged = previousMoving !== state.motion.moving ||
      previousTarget !== target;
    const journalChanged = previous !== undefined && previous.journalOpen !== state.journalOpen;
    const arcadeKey = state.arcade === null ? "closed" :
      `${state.arcade.phase}|${state.arcade.message}`;
    const arcadeChanged = arcadeKey !== previousArcade;
    // A door fade: the area switches while the screen is faded out, so native
    // tests wait for `fading: false` before they screenshot an arrival.
    const fadeChanged = previous !== undefined &&
      (previous.transition === null) !== (state.transition === null);
    if (
      first ||
      areaChanged ||
      facingChanged ||
      (positionChanged && now - lastPositionLog >= 250) || dialogueChanged ||
      movementChanged || journalChanged || fadeChanged || arcadeChanged
    ) {
      console.log(
        `[cloverhollow] state ${JSON.stringify({
          tick: state.tick,
          area: state.area,
          x: Math.round(state.player.x),
          y: Math.round(state.player.y),
          facing: state.facing,
          moving: state.motion.moving,
          target,
          journal: state.journalOpen,
          fading: state.transition !== null,
        })}`,
      );
      lastPositionLog = now;
      first = false;
    }
    if (arcadeChanged) {
      console.log(`[cloverhollow] arcade ${JSON.stringify({
        phase: state.arcade?.phase ?? null, message: state.arcade?.message ?? "",
      })}`);
      previousArcade = arcadeKey;
    }
    if (dialogueChanged) {
      console.log(`[cloverhollow] dialogue ${JSON.stringify({
        open: dialogue !== null,
        speaker: dialogue?.speaker ?? null,
        text: dialogue?.text ?? "",
      })}`);
      previousDialogue = dialogueKey;
    }
    previous = state;
    previousMoving = state.motion.moving;
    previousTarget = target;
  };
}

// Every pointer press, with where it landed and what it hit.
export function logPointers(): void {
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target.className : "";
    console.log(`[cloverhollow] pointer ${JSON.stringify({
      x: Math.round(event.clientX),
      y: Math.round(event.clientY),
      type: event.pointerType,
      target: typeof target === "string" ? target : "",
    })}`);
  }, { capture: true });
}

// What a finger could press right now, by name, for native tests that have no DOM.
const TOUCH_TARGETS = {
  prompt: ".sticker-prompt", dialogue: ".sticker-dialogue", choice: ".sticker-choice",
  journal: ".touch-menu", "journal-close": ".journal-close", stick: ".touch-stick",
  attack: ".play-pad-button[data-press=attack]", jump: ".play-pad-button[data-press=jump]",
  reward: ".battle-reward",
} as const;

/** Logs every visible touch target's rect (CSS px) and the window's size as they change. */
export function logTouchTargets(): void {
  let previous = "";
  window.setInterval(() => {
    const targets: Record<string, { x: number; y: number; width: number; height: number }> = {};
    for (const [name, selector] of Object.entries(TOUCH_TARGETS)) {
      const element = document.querySelector(selector);
      if (element === null || !element.checkVisibility()) continue;
      const { x, y, width, height } = element.getBoundingClientRect();
      targets[name] = { x: Math.round(x), y: Math.round(y),
        width: Math.round(width), height: Math.round(height) };
    }
    const line = JSON.stringify({ width: innerWidth, height: innerHeight, targets });
    if (line === previous) return;
    previous = line;
    console.log(`[cloverhollow] targets ${line}`);
  }, 200);
}

// The title's mode and its visible buttons (CSS px), logged after paint
// whenever the mode changes, so native tests can tap them.
export function createTitleLogger(): (mode: string | null) => void {
  let previous: string | null | undefined;
  return (mode) => {
    if (mode === previous) return;
    previous = mode;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const options = [...document.querySelectorAll<HTMLElement>(
        ".title-option, .title-confirm-button")]
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { id: element.dataset.id ?? "", x: Math.round(rect.x),
            y: Math.round(rect.y), width: Math.round(rect.width),
            height: Math.round(rect.height) };
        });
      console.log(`[cloverhollow] title ${JSON.stringify({ mode, options })}`);
    }));
  };
}

export function createMusicLogger(): (soundtrack: SoundtrackState) => void {
  let previous = "";
  return (soundtrack) => {
    const key = `${soundtrack.track}|${soundtrack.ambience}|${soundtrack.duck}`;
    if (key === previous) return;
    console.log(`[cloverhollow] music ${JSON.stringify(soundtrack)}`);
    previous = key;
  };
}

export function createBattleLogger(): (state: State) => void {
  let lastBattleLog = "";
  let lastBattleTalkLog = "";
  return (state) => {
    const log =
      state.battle === null ? "closed" : `${state.battle.phase}|${state.battle.message}`;
    if (log !== lastBattleLog) {
      const payload = {
        phase: state.battle?.phase ?? null,
        message: state.battle?.message ?? "",
      };
      console.log(`[cloverhollow] battle ${JSON.stringify(payload)}`);
      lastBattleLog = log;
    }
    const talk = state.battle?.talk ?? null;
    const talkLog =
      talk === null ? "closed" : `${talk.speaker ?? ""}|${talk.choices.join("|")}`;
    if (talkLog !== lastBattleTalkLog) {
      if (talk !== null) {
        console.log(
          `[cloverhollow] battle-talk ${JSON.stringify({
            speaker: talk.speaker,
            choices: talk.choices,
          })}`,
        );
      }
      lastBattleTalkLog = talkLog;
    }
  };
}

export type DevLoggers = {
  afterTick: (state: State) => void;
  logTitle: (mode: string | null) => void;
  logMusic: (soundtrack: SoundtrackState) => void;
  logBattle: (state: State) => void;
};

/** Installs all dev/harness console loggers and logs the initial state. */
export function createDevLoggers(
  world: World,
  initialState: State,
): DevLoggers {
  logTouchTargets();
  logPointers();
  const afterTick = createStateLogger(world);
  afterTick(initialState);
  return {
    afterTick,
    logTitle: createTitleLogger(),
    logMusic: createMusicLogger(),
    logBattle: createBattleLogger(),
  };
}
