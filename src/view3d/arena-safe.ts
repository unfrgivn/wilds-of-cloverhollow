import type { NdcBox, Room } from "../motion/frame-fit";

/** Room left between the fight and anything drawn over it, in pixels. */
const AIR = 6;
const IN_THE_CORNERS = ".arena-song, .touch-lantern, .touch-flute, .touch-lasso";

function boxes(selector: string): DOMRect[] {
  return [...document.querySelectorAll(selector)]
    .map((element) => element.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.height > 0);
}

/**
 * The part of the screen nothing lies over during a fight: under the banner and its hint and
 * above the cards, with the hearts, song chip and thumb controls marked where they stand in it.
 * Null before the fight's own display is up.
 */
export function clearScreen(): Room | null {
  const width = window.innerWidth; const height = window.innerHeight;
  const banner = boxes(".arena-foe, .arena-help");
  if (banner.length === 0) return null;
  const top = Math.max(...banner.map((box) => box.bottom)) + AIR;
  const cards = boxes(".deck-friend .deck-face, .deck-snack .deck-face");
  const bottom = Math.min(height, ...cards.map((box) => box.top)) - AIR;
  // A second list opens over the friends at the back, so the view holds still while she picks.
  const stick = boxes(".touch-stick, .turn-list:first-child");
  const pads = boxes(".play-pad-arena");
  const left = Math.max(0, ...stick.map((box) => box.right)) + AIR;
  const right = Math.min(width, ...pads.map((box) => box.left)) - AIR;
  const share = (l: number, r: number, t: number, b: number): NdcBox => ({
    left: l / width * 2 - 1, right: r / width * 2 - 1,
    bottom: 1 - b / height * 2, top: 1 - t / height * 2,
  });
  return {
    wide: share(AIR, width - AIR, top, bottom),
    narrow: share(left, right, top, bottom),
    blocked: [...stick, ...pads, ...boxes(IN_THE_CORNERS)]
      .map((box) => share(box.left - AIR, box.right + AIR, box.top - AIR, box.bottom + AIR)),
  };
}
