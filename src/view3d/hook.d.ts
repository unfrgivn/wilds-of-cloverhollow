// Dev-only 3D diagnostics, beside the shell's own `window.__cloverhollow`.
interface Window {
  __play3d?: {
    area: () => string | null;
    actors: () => import("./actor-info").ActorInfo | null;
    camera: () => { yaw: number; zoom: number };
    draw: () => {
      calls: number; triangles: number; geometries: number; textures: number;
      quality: number; ms: number; hairs: number; cap: 30 | 60;
      rate: import("../wool/pace").Rate; thermal: import("../wool/pace").Thermal | null;
    };
    tally: () => import("./readout").Tally;
    puzzles: () => ReturnType<import("./puzzle-layer").PuzzleLayer["info"]> | null;
    fight: () => import("../scene/story-arena.js").ArenaView | null;
    hand: () => import("./arena-bridge").Hand | null;
    turn: () => import("./arena-bridge").TurnShow | null;
    height: () => number;
    title: () => import("./title-view").TitleMarks | null;
    sight: () => { hidden: number; by: string[] } | null;
    marks: () => { missing: string[]; at: Record<string, { x: number; y: number; z: number }> }
      | null;
    props: () => Record<string, boolean> | null;
    /** Buses, boats and chairs, and how many metres each is from its stop. */
    rides: () => { kind: string; off: number }[];
    /** What the story has opened or put right, and whether it is still moving. */
    turned: () => { when: string; moving: boolean }[];
    /** How far each swinging door in the area stands open, by way out. */
    doors: () => Record<string, number>;
    /** What is going on at the X on the beach. */
    dig: () => "digging" | "found" | null;
    /** How strongly the Ancient Tree calls Fae awake, 0 to 1. */
    treeCalls: () => number;
    /** The animal friend that is off fetching something. */
    errand: () => { id: string; way: "out" | "home" } | null;
  };
}
