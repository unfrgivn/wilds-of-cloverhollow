import type { Vector3 } from "three";
import type { NpcLifeSnapshot, Point, State } from "../core";
import type { BranchSwing } from "../motion/branch-swing";
import type { PlaygroundEntityOverrides } from "../motion/playground";
import type { Napping } from "./cat-bed";
import type { Holding, OnErrand } from "./errands";
import type { Waking } from "./morning";
import type { Ground } from "./step-back";

/** Where everybody was last drawn: people in metres, townsfolk and critters in authored pixels. */
export type ActorInfo = {
  fae: { x: number; y: number; z: number };
  party: { id: string; x: number; z: number }[];
  npcs: { id: string; x: number; y: number }[];
  /** `up` is metres off the ground, for one that is still coming down. */
  critters: { id: string; species: string; mood: string; x: number; y: number; up: number }[];
  temps: string[];
  /** Fae's morning: still in bed, and not yet dressed. */
  abed: boolean; pyjamas: boolean;
  /** Maddie is curled up in her own bed. */
  napping: boolean;
};

export type ActorFrame = {
  state: State; previous: State | undefined; alpha: number; player: Point;
  seconds: number; dt: number; reducedMotion: boolean;
  npcLife: NpcLifeSnapshot | null; rides: PlaygroundEntityOverrides | null;
  /** Everybody carried: over the creek, where `player` already follows Fae, or by a ride. */
  swing: BranchSwing | null;
  /** An animal friend off fetching something. */
  errand: OnErrand | null;
  /** What it brought, in Fae's hand. */
  holding: Holding | null;
  /** Digging: 0 with the spade down, 1 with it up. */
  dig: number | null;
  /** Keeps the rest of them out of its way. */
  makeRoom: (id: string, at: Ground) => Ground;
  /** Fae waking up in her own bed. */
  waking: Waking | null; pyjamas: boolean;
  /** Maddie in her own bed, or on her way there or back. */
  nap: Napping | null;
  /** Mom leaving Fae's room, once the rules have her downstairs. */
  momAt: Point | null;
  /** How far everybody is drawn through a door that is closing or opening on them. */
  step: Point;
  hop: { npcId: string; elapsed: number } | null; seated: boolean;
  jump: { y: number; vy: number };
  /** Where the camera hung a moment ago. */
  lens: Ground;
};
export type ActorLayer = {
  update: (frame: ActorFrame) => void; info: () => ActorInfo;
  /** Where one of Fae's hands is: the right one, for the rope, unless `left`. */
  hand: (out: Vector3, left?: boolean) => Vector3;
  /** Where everybody presses the grass down. */
  feet: () => [number, number, number, number][];
  /** Somebody else's spot stands right between Fae and the lens. */
  crowd: () => Ground | null;
  /** Where a cutscene actor stands now, by its script name. */
  find: (actor: string) => { x: number; z: number } | null;
};
