// Dev-only 3D diagnostics, beside the shell's own `window.__cloverhollow`.
interface Window {
  __play3d?: {
    area: () => string | null;
    actors: () => import("./actors").ActorInfo | null;
    camera: () => { yaw: number; high: boolean };
    draw: () => { calls: number; triangles: number; geometries: number; textures: number };
    puzzles: () => ReturnType<import("./puzzle-layer").PuzzleLayer["info"]> | null;
    fight: () => import("../../story-arena.js").ArenaView | null;
    sight: () => { hidden: number; by: string[] } | null;
    props: () => Record<string, boolean> | null;
  };
}
