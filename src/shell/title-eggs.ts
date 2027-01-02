import type { SoundCue } from "../core";
import type { CompanionAudioEffect } from "../platform/audio";
import type { GameView } from "./surface";

// The little surprises on the title, and what each one sounds like.
const TUNE: readonly SoundCue[] = ["chime-red", "chime-yellow", "chime-green", "chime-blue"];

export function createTitlePoke(deps: {
  view: Pick<GameView, "pokeTitle">;
  playEffect: (effect: CompanionAudioEffect) => void;
  playCue: (cue: SoundCue) => void;
  lightHaptic: () => void;
}): (x: number, y: number) => void {
  return (x, y) => {
    const egg = deps.view.pokeTitle(x, y);
    if (egg === null) return;
    deps.lightHaptic();
    if (egg.kind === "maddie") deps.playEffect("pet-cat");
    else if (egg.kind === "ladybird") deps.playEffect("tool-sparkle");
    else if (egg.kind === "frog" || egg.kind === "kid") deps.playEffect("sanctuary-hop");
    else if (egg.kind === "house-lit") deps.playCue("lantern-off");
    else if (egg.kind === "house-dark") deps.playCue("lantern-on");
    else deps.playCue(TUNE[egg.index % TUNE.length] ?? "chime-red");
  };
}
