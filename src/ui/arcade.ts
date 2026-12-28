import type { ClawInfo } from "./claw";
import type { CometInfo } from "./comet";
import type { CookInfo } from "./cook";
import type { FishInfo } from "./fish";
import type { MoleInfo } from "./mole";
import type { SkeeInfo } from "./skee";
import type { TacoInfo } from "./taco";

// What renderInfo().arcade reports (spec 11): the open game's close-up as drawn.
export type ArcadeInfo =
  | ClawInfo | SkeeInfo | MoleInfo | CometInfo | CookInfo | FishInfo | TacoInfo;
