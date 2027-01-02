import type { HudInputMode } from "./hud-hints";

/**
 * Adapts minigame hint copy (Claw, Skee-Ball, Boop-a-Mole, Comet Cruise, Microwave,
 * Fishing, Taco Truck) for Steam Deck / Gamepad while keeping keyboard copy unchanged.
 */
export function adaptHintForInputMode(hint: string, inputMode: HudInputMode = "keyboard"): string {
  if (inputMode !== "gamepad") return hint;
  return hint
    .replace(
      "Catch the stars and slip past the space rocks!",
      "Catch the stars with Stick / D-Pad and dodge space rocks!",
    )
    .replace(/\bHold to\b/g, "Hold A to")
    .replace(/\bPress to\b/g, "Press A to")
    .replace(/\bTap to\b/g, "Tap A to")
    .replace(/\bConfirm\b/g, "A")
    .replace(/\bconfirm\b/g, "A")
    .replace(/\bEsc\b/g, "B")
    .replace(/\bLeft \/ Right\b/g, "Stick / D-Pad")
    .replace(/\bArrows\b/g, "Stick / D-Pad")
    .replace(/\bSpace\b/g, "A")
    .replace(/\bZ\b/g, "A");
}
