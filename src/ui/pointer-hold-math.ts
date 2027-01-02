export type PointerHoldEvent = {
  pointerId: number;
  pointerType: string;
  button: number;
  target: EventTarget | null;
  preventDefault: () => void;
};

export type PointerHoldTarget = {
  addEventListener: (
    type: "pointerdown" | "pointerup" | "pointercancel" | "lostpointercapture",
    listener: (event: PointerHoldEvent) => void,
  ) => void;
  setPointerCapture?: (pointerId: number) => void;
};

/**
 * Divides Comet Cruise's playfield into 3 equal horizontal lanes (`0`, `1`, `2`)
 * and returns the single-lane step (`-1`, `0`, or `1`) toward the clicked lane.
 */
export function resolveCometLaneStep(
  pointerX: number,
  fieldLeft: number,
  fieldWidth: number,
  rocketLane: number,
): -1 | 0 | 1 {
  if (fieldWidth <= 0) return 0;
  const ratio = (pointerX - fieldLeft) / fieldWidth;
  const targetLane = Math.max(0, Math.min(2, Math.floor(ratio * 3)));
  if (targetLane < rocketLane) return -1;
  if (targetLane > rocketLane) return 1;
  return 0;
}
