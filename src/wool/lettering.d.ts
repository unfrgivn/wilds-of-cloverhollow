/** Whether every character of `text` has its stitches. */
export function canSew(text: string): boolean;
export function setType(
  text: string, size: number, most?: number,
): { lines: string[]; size: number };
export function lettersWide(text: string, size: number): number;
export function fitType(
  text: string, w: number, h: number, weight?: { thick: number; gap: number },
): { lines: string[]; size: number };
