// What a device is asked to draw. A desktop gets the whole picture; a phone gets its
// own, smaller one from the first frame rather than sliding down to it.
export type Budget = {
  name: "full" | "phone";
  /** Most drawn pixels to each CSS pixel. */
  scale: number;
  /** Samples per pixel in the main picture. */
  samples: number;
  /** Side of the sun's shadow map, and how many drawn frames share one drawing of it. */
  shadow: number;
  shadowEvery: number;
  /** The miniature-set softness in front of and behind Fae. */
  soft: boolean;
  /** Levels in the glow. */
  bloom: number;
  /** Share of the loose fibres drawn, and how much wider each is to cover the same ground. */
  hair: number;
  plump: number;
  /** Metres past which scenery's fibres are drawn without their curl. A phone gains nothing by it. */
  plainPast: number;
  /** How hard the wool's thread is filtered at a slant. */
  anisotropy: number;
  /** Built areas kept, so walking back through a door is instant. */
  areas: number;
};

export const FULL: Budget = {
  name: "full", scale: 1.6, samples: 4, shadow: 2048, shadowEvery: 1, soft: true, bloom: 5,
  hair: 1, plump: 1, plainPast: 14, anisotropy: 8, areas: 4,
};

export const PHONE: Budget = {
  name: "phone", scale: 1.3, samples: 2, shadow: 1024, shadowEvery: 2, soft: false, bloom: 3,
  hair: 0.55, plump: 1.3, plainPast: Infinity, anisotropy: 4, areas: 2,
};

/** `?budget=phone` or `?budget=full` overrides what the device suggests. */
export function budgetFor(search: string, touchFirst: boolean): Budget {
  const asked = new URLSearchParams(search).get("budget");
  if (asked === "phone") return PHONE;
  if (asked === "full") return FULL;
  return touchFirst ? PHONE : FULL;
}
