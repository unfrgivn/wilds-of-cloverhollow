/** Where everybody was last drawn: people in metres, townsfolk and critters in authored pixels. */
export type ActorInfo = {
  fae: { x: number; y: number; z: number };
  party: { id: string; x: number; z: number }[];
  npcs: { id: string; x: number; y: number }[];
  critters: { id: string; species: string; mood: string; x: number; y: number }[];
  temps: string[];
};
