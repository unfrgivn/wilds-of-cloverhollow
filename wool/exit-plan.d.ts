export const ROOMS: ReadonlySet<string>;
export type ExitPlan = {
  draw: "scene" | "hung" | "built" | "wall" | "hatch" | "facade" | "path";
  look: string;
};
export function exitPlan(
  areaId: string, trigger: { id: string; target: { area: string } },
): ExitPlan;
