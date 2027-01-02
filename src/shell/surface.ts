import type {
  ActionFrame, Point, SoundCue, State, step, World,
} from "../core";
import type { RestSpot } from "../core/rest";
import type { PebbleSkipSpot } from "../motion/beach";
import type { GuidingButterflySummonMeta } from "../motion/butterfly";
import type { HealBurstKind } from "../motion/heal-burst";
import type { NpcLifeRenderInfo } from "../motion/npc-life-info";
import type { BattleCheckGeometry } from "../ui/battle-check-geometry";
import type { CameraDrag } from "../ui/camera-fingers";
import type { NpcChatterView } from "../ui/npc-chatter";
import type { DialogueView } from "../ui/sticker";
import type { RenderInfo } from "../view3d/render-info";
import type { NoticeMarkView, PromptScreenView } from "../view3d/screen-marks";

export type RenderFrame = { paused: boolean; alpha: number; previousState: State };

/** Everything the shell asks of the thing that draws the world. */
export type GameView = {
  setArea: (areaId: string) => Promise<void>;
  loadedAreaId: () => string;
  render: (state: State, height: number, frame: RenderFrame) => void;
  resetCamera: () => void;
  /** Shows the title picture over whatever room is loaded, with friends from the save. */
  showTitle: (shown: boolean, friends: readonly string[]) => void;
  /** False when nothing is drawn, so there is no title picture to hide a room behind. */
  drawsTitle: () => boolean;
  /** A tap on the title picture: the little surprise it found, if any. */
  pokeTitle: (x: number, y: number) => { kind: "maddie" | "ladybird" | "frog" | "letter" | "kid"
    | "yarn" | "house-lit" | "house-dark";
    index: number } | null;
  playerScreenPoint: (state: State) => Point | null;
  screenToWorldPoint: (client: Point) => Point | null;
  promptView: (state: State, touchUi?: boolean) => PromptScreenView;
  noticeMarks: (state: State) => NoticeMarkView[];
  npcLifeInfo: () => NpcLifeRenderInfo | null;
  npcChatterScreen: (state: State, suppressNpcId: string | null) => NpcChatterView | null;
  /** Puts the dialogue box beside its speaker. */
  placeDialogue: (box: HTMLElement, view: DialogueView, state: State) => void;
  observeNpcTick: (state: State) => void;
  stepMicroDelights: (state: State) => { beachBallKicked: boolean };
  triggerPebbleSkip: (spot: PebbleSkipSpot, tick: number) => void;
  triggerSanctuaryHop: (npcId: string, tick: number) => void;
  triggerHealBurst: (kind: HealBurstKind, anchor?: Point | null) => void;
  setResting: (spot: RestSpot | null, tick: number) => void;
  isResting: () => boolean;
  setPhotoMode: (on: boolean) => void;
  triggerDarkReveal: () => void;
  clearDarkReveal: () => void;
  summonGuidingButterfly: (
    origin: Point, target: Point, meta: GuidingButterflySummonMeta,
  ) => void;
  clearGuidingButterfly: () => void;
  isGuidingButterflyActive: () => boolean;
  /** Where the turn-based battle screen's checks and bubbles hang, if the view draws one. */
  battleCheckGeometry: (state: State) => BattleCheckGeometry | null;
  battleFeelingAnchor: (state: State) => Point | null;
  renderInfo: (state: State) => RenderInfo;
};

/** One canvas plus the frame loop, view and real-time rules that go with it. */
export type GameSurface = {
  canvas: HTMLCanvasElement;
  onFrame: (fn: () => void) => void;
  /** Whether the live loop should draw this refresh, or leave the last picture up to save power. */
  due: (force: boolean) => boolean;
  /** Draws. Only `live` frames are judged for speed. */
  render: (live?: boolean) => void;
  /** Copies the current picture for a postcard. Call right after `render()`. */
  snapshot: () => HTMLCanvasElement;
  createView: (world: World) => GameView;
  /** Stands in for the core step, so battles play in real time. */
  step: typeof step;
  /** Turns screen-relative input into world axes while the camera orbits. */
  steer: (frame: ActionFrame, state: State) => ActionFrame;
  /** Two fingers on the open screen turn the camera and pinch it nearer or farther. */
  dragCamera: (drag: CameraDrag) => void;
  /** Hands over the sound player, for moments the core rules never see. */
  listen: (play: (cue: SoundCue, tick: number) => void) => void;
  /** Advice for the rest screen under the real-time battle rules. */
  defeatTip: (world: World, critterId: string | null) => string;
};

export type MountSurface = () => Promise<GameSurface>;
