import { describe, expect, it } from "vitest";
import { loadContent } from "../../src/content/load";
import { miloSecrecyErrors } from "../../src/content/story-checks";
import {
  PLAYGROUND_SANDBOX_LOCKET_KNOT,
  PLAYGROUND_SWING_MEMORY_KNOT,
  PLAYGROUND_SWING_MEMORY_VAR,
  SANDBOX_DIG_DURATION,
  blankInput,
  createState,
  pointInPolygon,
  runInk,
  setInkVariables,
  soundCues,
  startDialogue,
  step,
  type ActionFrame,
  type Area,
  type Point,
  type State,
} from "../../src/core";

const { world } = loadContent();
const none = blankInput();
const press = (partial: Partial<ActionFrame>): ActionFrame => ({ ...none, ...partial });

function areaFor(id: string): Area {
  const area = world.areas[id];
  if (area === undefined) throw new Error(`Missing area ${id}`);
  return area;
}

function makeState(
  area: string,
  spawn: string,
  opts?: {
    player?: Point;
    party?: string[];
    variables?: Record<string, boolean>;
  },
): State {
  const base = createState(world, {
    area,
    spawn,
    seed: 19,
    ...(opts?.party === undefined ? {} : { party: opts.party }),
    ...(opts?.variables === undefined ? {} : { variables: opts.variables }),
  });
  return {
    ...base,
    ...(opts?.player === undefined ? {} : { player: opts.player }),
  };
}

function finishDialogue(
  initial: State,
  choiceMatch?: RegExp,
): { state: State; lines: string[]; choicesSeen: string[]; cues: string[] } {
  let state = initial;
  const lines: string[] = [];
  const choicesSeen: string[] = [];
  const cues: string[] = [];
  for (let i = 0; i < 240 && state.dialogue !== null; i += 1) {
    const dlg = state.dialogue;
    if (lines.at(-1) !== dlg.text) lines.push(dlg.text);
    const done = dlg.revealed >= dlg.text.length;
    const prev = state;
    if (done && dlg.choices.length > 0) {
      choicesSeen.push(...dlg.choices);
      const matchIdx = choiceMatch === undefined
        ? 0
        : dlg.choices.findIndex((label) => choiceMatch.test(label));
      const choose = matchIdx >= 0 ? matchIdx : 0;
      state = step(world, state, press({ choose })).state;
    } else {
      state = step(world, state, press({ confirm: i % 2 === 0 })).state;
    }
    cues.push(...soundCues(prev, state, world));
  }
  return { state, lines, choicesSeen, cues };
}

function journalLines(ink: string): string[] {
  const lines: string[] = [];
  let res = runInk(world.story, ink, { type: "start", knot: "journal" });
  for (let i = 0; i < 80; i += 1) {
    if (res.line !== null) lines.push(res.line.text);
    if (res.ended) break;
    res = runInk(world.story, res.ink, { type: "next" });
  }
  return lines;
}

function digOnce(initial: State): { state: State; cues: string[] } {
  let state = step(world, initial, press({ confirm: true })).state;
  const cues: string[] = [];
  for (let t = 0; t < SANDBOX_DIG_DURATION + 4; t += 1) {
    if (state.playground?.active === undefined) break;
    const prev = state;
    state = step(world, state, none).state;
    cues.push(...soundCues(prev, state, world));
  }
  return { state, cues };
}

describe("Cloverhollow Playground Story Moments", () => {
  it("finds Flora's Brass Seed Locket on dig #2, updates journal, and rewards return once", () => {
    const playground = areaFor("playground");
    const sandbox = playground.playground?.find((p) => p.id === "park-sandbox");
    expect(sandbox?.kind).toBe("sandbox");
    if (sandbox === undefined) return;

    const start = makeState("playground", "plaza-path", {
      player: { x: sandbox.x, y: sandbox.y + 28 },
      party: ["maddie", "sue", "jordan"],
    });

    // Dig #1 without talking to Flora stays purely a regular shell/coin dig.
    const afterFirst = digOnce(start).state;
    expect(afterFirst.dialogue).toBeNull();
    expect(afterFirst.playground?.sandboxDigs?.["park-sandbox"]).toBe(1);
    expect(world.storyVariable(afterFirst.ink, "playground_locket_found")).toBe(false);

    // Dig #2 immediately triggers playground_sandbox_locket on completion (exact +1 tick).
    const beforeSecond = step(world, afterFirst, none).state;
    const second = digOnce(beforeSecond);
    expect(second.state.dialogue?.knot).toBe(PLAYGROUND_SANDBOX_LOCKET_KNOT);
    expect(second.state.playground?.active).toBeUndefined();
    expect(world.storyVariable(second.state.ink, "playground_locket_found")).toBe(true);
    expect(second.cues).toContain("chime-yellow");

    const foundRun = finishDialogue(second.state);
    expect(foundRun.state.dialogue).toBeNull();
    expect(foundRun.lines.join(" ")).toContain("Brass Seed Locket");
    expect(foundRun.lines.join(" ")).toContain("Flora");
    expect(foundRun.lines.some((line) => line.includes("sea glass"))).toBe(true);
    expect(foundRun.lines.some((line) => line.includes("keepsake"))).toBe(true);
    expect(journalLines(foundRun.state.ink).some((line) =>
      line.includes("Brass Seed Locket") && line.includes("Town Square"),
    )).toBe(true);

    // Dig #3 never re-triggers the one-shot keepsake discovery.
    const afterThird = digOnce(step(world, foundRun.state, none).state).state;
    expect(afterThird.dialogue).toBeNull();
    expect(afterThird.playground?.sandboxDigs?.["park-sandbox"]).toBe(3);

    // Return the locket to Flora in Town Square -> +12 coins, +1 snack, journal updated.
    const plazaState: State = {
      ...foundRun.state,
      area: "plaza",
      playground: undefined,
    };
    const coinsBefore = plazaState.coins;
    const snacksBefore = plazaState.snacks;
    const floraTalk = startDialogue(world, plazaState, "npc_flora");
    const returned = finishDialogue(floraTalk, /Return her Brass Seed Locket/);
    expect(returned.choicesSeen).toContain("Return her Brass Seed Locket");
    expect(world.storyVariable(returned.state.ink, "playground_locket_returned")).toBe(true);
    expect(returned.state.coins).toBe(coinsBefore + 12);
    expect(returned.state.snacks).toBe(snacksBefore + 1);
    expect(returned.cues).toContain("chime-yellow");
    expect(journalLines(returned.state.ink).some((line) =>
      line.includes("returned it to her by the plaza flowerbeds"),
    )).toBe(true);

    // Revisiting Flora does not re-offer the return choice or double-gift.
    const revisit = finishDialogue(startDialogue(world, returned.state, "npc_flora"));
    expect(revisit.choicesSeen).not.toContain("Return her Brass Seed Locket");
    expect(revisit.state.coins).toBe(coinsBefore + 12);
    expect(revisit.state.snacks).toBe(snacksBefore + 1);
  });

  it("triggers the locket on dig #1 when Fae already learned about it from Flora", () => {
    const plazaStart = makeState("plaza", "front-door");
    const askedFlora = finishDialogue(
      startDialogue(world, plazaStart, "npc_flora"),
      /Ask about the playground behind our house/,
    );
    expect(askedFlora.choicesSeen).toContain("Ask about the playground behind our house");
    expect(world.storyVariable(askedFlora.state.ink, "playground_locket_quest")).toBe(true);
    expect(journalLines(askedFlora.state.ink).some((line) =>
      line.includes("Flora dropped her Brass Seed Locket"),
    )).toBe(true);

    const sandbox = areaFor("playground").playground?.find((p) => p.id === "park-sandbox");
    if (sandbox === undefined) throw new Error("Missing park-sandbox");
    const atSandbox: State = {
      ...makeState("playground", "plaza-path", {
        player: { x: sandbox.x, y: sandbox.y + 28 },
      }),
      ink: askedFlora.state.ink,
    };

    // Very first dig immediately triggers the quest-aware locket discovery!
    const afterFirst = digOnce(atSandbox).state;
    expect(afterFirst.dialogue?.knot).toBe(PLAYGROUND_SANDBOX_LOCKET_KNOT);
    expect(afterFirst.playground?.sandboxDigs?.["park-sandbox"]).toBe(1);
    expect(world.storyVariable(afterFirst.ink, "playground_locket_found")).toBe(true);
    const done = finishDialogue(afterFirst);
    expect(done.lines.join(" ")).toContain("Flora's lost Brass Seed Locket");
  });

  it("does not trigger the playground locket inside Bubblegum Bay's sandbox", () => {
    const baySandbox = areaFor("bay").playground?.find((p) => p.id === "bay-sandbox");
    if (baySandbox === undefined) throw new Error("Missing bay-sandbox");
    let state = makeState("bay", "plaza-road", {
      player: { x: baySandbox.x, y: baySandbox.y + 30 },
      variables: { playground_locket_quest: true },
    });
    state = digOnce(state).state;
    expect(state.dialogue).toBeNull();
    state = digOnce(step(world, state, none).state).state;
    expect(state.dialogue).toBeNull();
    expect(world.storyVariable(state.ink, "playground_locket_found")).toBe(false);
  });

  it("unlocks swing childhood memory on 3 high pumps, honors §1.2 secrecy, and runs once", () => {
    const playground = areaFor("playground");
    const swing = playground.playground?.find((p) => p.id === "park-swing");
    expect(swing?.kind).toBe("swing");
    if (swing === undefined) return;

    let state = makeState("playground", "plaza-path", {
      player: { x: swing.x, y: swing.y + 34 },
      party: ["maddie", "sue", "jordan"],
    });

    // Mount and pump twice -> stays on swing, no dialogue yet.
    state = step(world, state, press({ confirm: true })).state;
    expect(state.playground?.active?.kind).toBe("swing");
    for (let i = 0; i < 2; i += 1) {
      state = step(world, state, none).state;
      state = step(world, state, press({ confirm: true })).state;
    }
    expect(state.dialogue).toBeNull();
    expect(state.playground?.active?.kind).toBe("swing");

    // 3rd pump reaches pumps >= 3 & amplitude >= 0.85 -> clean dismount + dialogue!
    const beforeThird = step(world, state, none).state;
    const tickBefore = beforeThird.tick;
    const triggered = step(world, beforeThird, press({ confirm: true })).state;
    expect(triggered.tick).toBe(tickBefore + 1);
    expect(triggered.playground?.active).toBeUndefined();
    expect(pointInPolygon(triggered.player, playground.walkable)).toBe(true);
    expect(triggered.dialogue?.knot).toBe(PLAYGROUND_SWING_MEMORY_KNOT);
    expect(world.storyVariable(triggered.ink, PLAYGROUND_SWING_MEMORY_VAR)).toBe(true);
    expect(soundCues(beforeThird, triggered, world)).toContain("chime-yellow");

    const preReveal = finishDialogue(triggered);
    expect(preReveal.state.dialogue).toBeNull();
    expect(preReveal.lines.join(" ")).not.toMatch(/\bMilo\b/i);
    expect(preReveal.lines.join(" ")).toContain("four-note countdown");
    const preRevealJournal = journalLines(preReveal.state.ink);
    expect(preRevealJournal.some((line) => line.startsWith("Quiet Memory:"))).toBe(true);
    expect(preRevealJournal.join(" ")).not.toMatch(/\bMilo\b/i);

    // Explicit §1.2 secrecy scan across both new knots and journal under pre-reveal ink.
    const preRevealInk = setInkVariables(preReveal.state.ink, { milo_revealed: false });
    expect(
      miloSecrecyErrors(world.story, preRevealInk, [
        PLAYGROUND_SWING_MEMORY_KNOT,
        PLAYGROUND_SANDBOX_LOCKET_KNOT,
        "journal",
      ]),
    ).toEqual([]);

    // Post-reveal variant warmly names Milo when milo_revealed is true.
    const postRevealStart = startDialogue(
      world,
      makeState("playground", "plaza-path", { variables: { milo_revealed: true } }),
      PLAYGROUND_SWING_MEMORY_KNOT,
    );
    const postReveal = finishDialogue(postRevealStart);
    expect(postReveal.lines.join(" ")).toMatch(/\bMilo\b/);

    // Subsequent rides on the swing never re-trigger the childhood memory.
    let rideAgain: State = step(world, {
      ...preReveal.state,
      player: { x: swing.x, y: swing.y + 34 },
    }, none).state;
    rideAgain = step(world, rideAgain, press({ confirm: true })).state;
    expect(rideAgain.playground?.active?.kind).toBe("swing");
    for (let i = 0; i < 4; i += 1) {
      rideAgain = step(world, rideAgain, none).state;
      rideAgain = step(world, rideAgain, press({ confirm: true })).state;
    }
    expect(rideAgain.dialogue).toBeNull();
    expect(rideAgain.playground?.active?.kind).toBe("swing");
    if (rideAgain.playground?.active?.kind === "swing") {
      expect(rideAgain.playground.active.pumps).toBe(4);
    }
  });
});
