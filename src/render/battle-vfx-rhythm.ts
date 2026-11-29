import type { BattleCheckView, CheckState, EchoNote } from "../core";
import type { BattleVfxParticle } from "./battle-vfx";

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export type EchoColor = "red" | "yellow" | "green" | "blue";

export const ECHO_CHIME_COLORS: Readonly<Record<EchoColor, number>> = {
  red: 0xff7d9a,
  yellow: 0xffd966,
  green: 0x8cd99a,
  blue: 0x7ec8f2,
};

const ECHO_NOTE_TO_COLOR: readonly [EchoColor, EchoColor, EchoColor, EchoColor] = [
  "red",
  "yellow",
  "green",
  "blue",
];

export function echoNoteColor(note: EchoNote): EchoColor {
  return ECHO_NOTE_TO_COLOR[note];
}

export type EchoChimeMotion = {
  critterOffsetY: number;
  critterRotation: number;
  faeOffsetY: number;
  faeRotation: number;
};

export function emitEchoChimeVfx(
  vfx: BattleVfxParticle[],
  check: Extract<CheckState, { kind: "echo" }>,
  echoView: Extract<BattleCheckView, { kind: "echo" }> | null,
  reducedMotion = false,
): EchoChimeMotion {
  const neutral: EchoChimeMotion = {
    critterOffsetY: 0, critterRotation: 0, faeOffsetY: 0, faeRotation: 0,
  };
  const stride = check.spec.demoTicks + check.spec.gapTicks;
  const demoEnd = check.spec.notes * stride;
  const phase: "demo" | "input" =
    echoView !== null ? echoView.phase : check.tick <= demoEnd ? "demo" : "input";
  const litNote: EchoNote | null = echoView !== null ? echoView.litNote : check.activeNote;
  if (litNote === null) return neutral;

  const tint = ECHO_CHIME_COLORS[echoNoteColor(litNote)];
  const rawU =
    phase === "demo"
      ? check.activeTicks > 0
        ? clamp01((check.activeTicks - 1) / Math.max(1, check.spec.demoTicks))
        : 0.35
      : check.activeTicks > 0
        ? clamp01((14 - check.activeTicks) / 14)
        : 0.35;
  const u = reducedMotion ? 0.38 : rawU;
  const pulse = Math.sin((0.18 + u * 0.78) * Math.PI);
  const pitchShift = (litNote - 1.5) * 6;

  if (phase === "demo") {
    // Critter shifts left (-20) during foe-side checks; center the note halo cleanly over it.
    vfx.push(
      {
        texture: "softGlow",
        blend: "normal",
        anchor: "critter",
        offsetX: -22,
        offsetY: -114 - u * 18,
        scaleX: 1.42 + pulse * 0.24,
        scaleY: 1.15 + pulse * 0.2,
        rotation: 0,
        alpha: 0.52 * pulse,
        tint,
      },
      {
        texture: "energyRing",
        blend: "normal",
        anchor: "critter",
        offsetX: -22,
        offsetY: -116 - u * 20,
        scaleX: 0.56 + u * 0.56,
        scaleY: 0.44 + u * 0.42,
        rotation: reducedMotion ? 0 : -0.06,
        alpha: 0.94 * (1 - u * 0.58),
        tint,
      },
    );
    const noteOffsetsX: readonly number[] = [-72, -38, -4, 30];
    const noteOffsetsY: readonly number[] = [-108, -138, -118, -148];
    for (let i = 0; i < 4; i += 1) {
      const sway = reducedMotion ? 0 : Math.sin(u * Math.PI * 2 + i * 1.1) * 5;
      const scale = (0.56 + (i % 2) * 0.16) * (0.8 + pulse * 0.28);
      vfx.push({
        texture: "sparkle",
        blend: "normal",
        anchor: "critter",
        offsetX: (noteOffsetsX[i] ?? -22) + sway,
        offsetY: (noteOffsetsY[i] ?? -120) - u * 26 - pitchShift,
        scaleX: scale,
        scaleY: scale,
        rotation: reducedMotion ? 0 : u * 1.6 + i * 0.65,
        alpha: 0.96 * pulse,
        tint,
      });
    }
    if (reducedMotion) return neutral;
    return {
      critterOffsetY: -(2.5 + 5.5 * Math.sin(u * Math.PI)),
      critterRotation: Math.sin((litNote + 1) * 1.3 + u * Math.PI * 2) * 0.045,
      faeOffsetY: 0,
      faeRotation: 0,
    };
  }

  vfx.push(
    {
      texture: "softGlow",
      blend: "normal",
      anchor: "fae",
      offsetX: 14,
      offsetY: -56 - u * 18,
      scaleX: 1.24 + pulse * 0.22,
      scaleY: 1.02 + pulse * 0.18,
      rotation: 0,
      alpha: 0.54 * pulse,
      tint,
    },
    {
      texture: "energyRing",
      blend: "normal",
      anchor: "fae",
      offsetX: 20 + u * 24,
      offsetY: -58 - u * 22,
      scaleX: 0.48 + u * 0.52,
      scaleY: 0.38 + u * 0.42,
      rotation: reducedMotion ? 0 : 0.12,
      alpha: 0.88 * (1 - u * 0.6),
      tint,
    },
  );
  for (let i = 0; i < 4; i += 1) {
    const arcT = 0.08 + u * 0.34 + i * 0.055;
    const archLift = Math.sin(arcT * Math.PI) * 58;
    const sway = reducedMotion ? 0 : Math.sin(u * Math.PI * 2 + i) * 5;
    const scale = (0.5 + (i % 2) * 0.16) * (0.8 + pulse * 0.28);
    vfx.push({
      texture: "sparkle",
      blend: "normal",
      anchor: "between",
      t: arcT,
      offsetX: (i - 1.5) * 10,
      offsetY: -44 - archLift - (i % 2) * 10 + sway - pitchShift,
      scaleX: scale,
      scaleY: scale,
      rotation: reducedMotion ? 0 : u * 1.8 + i * 0.7,
      alpha: 0.96 * pulse,
      tint,
    });
  }
  if (reducedMotion) return neutral;
  return {
    critterOffsetY: 0,
    critterRotation: 0,
    faeOffsetY: -(2 + 4.5 * Math.sin(u * Math.PI)),
    faeRotation: Math.sin((litNote + 1) * 1.1 + u * Math.PI * 2) * 0.04,
  };
}
