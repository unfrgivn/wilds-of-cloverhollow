/** Quiet ticks (0.3 s) a choice list needs before a confirm press may pick from it. */
export const CHOICE_SETTLE_TICKS = 18;

export type SettlingChoices = { settled?: number };

/** True while a fresh choice list still belongs to the presses that sped the text along. */
export function choicesSettling(list: SettlingChoices): boolean {
  return (list.settled ?? 0) < CHOICE_SETTLE_TICKS;
}

/**
 * One tick of settling. A confirm press starts the wait again, so mashing through a
 * conversation stops at the list; moving the selection shows the player has seen it.
 */
export function settleChoices<T extends SettlingChoices>(
  list: T, confirm: boolean, moved: boolean,
): T {
  if (!choicesSettling(list)) return list;
  const settled = moved ? CHOICE_SETTLE_TICKS : confirm ? 0 : (list.settled ?? 0) + 1;
  return { ...list, settled };
}
