import {
  BoxGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Group, Mesh,
  MeshLambertMaterial, OctahedronGeometry, SphereGeometry, TorusGeometry,
  type BufferGeometry, type Object3D,
} from "three";

// Every blocky prop is built from a few unit shapes and flat paints, shared by all scenes.
const SHAPES = {
  box: new BoxGeometry(1, 1, 1), ball: new SphereGeometry(0.5, 14, 10),
  rod: new CylinderGeometry(0.5, 0.5, 1, 14), taper: new CylinderGeometry(0.36, 0.5, 1, 14),
  cone: new ConeGeometry(0.5, 1, 12), gem: new OctahedronGeometry(0.5, 0),
  stone: new DodecahedronGeometry(0.5, 0), ring: new TorusGeometry(0.5, 0.07, 8, 28),
} satisfies Record<string, BufferGeometry>;
for (const shape of Object.values(SHAPES)) shape.userData.shared = true;
export type ShapeName = keyof typeof SHAPES;
export const shapeOf = (name: ShapeName): BufferGeometry => SHAPES[name];

const paints = new Map<string, MeshLambertMaterial>();
/** A shared flat paint. `glow` from 0 to 1 keeps the colour alive in dark scenes. */
export function paint(color: string, glow = 0): MeshLambertMaterial {
  const key = `${color}|${glow}`; let found = paints.get(key);
  if (found === undefined) {
    found = new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow });
    paints.set(key, found);
  }
  return found;
}

export type PartOptions = {
  rx?: number; ry?: number; rz?: number; glow?: number; cast?: boolean;
};
type Triple = readonly [number, number, number];

/** Adds one painted shape. `at` is its centre and `size` its full extent in world units. */
export function part(
  parent: Object3D, shape: ShapeName, color: string, at: Triple, size: Triple,
  { rx = 0, ry = 0, rz = 0, glow = 0, cast = true }: PartOptions = {},
): Mesh<MeshLambertMaterial> {
  const mesh = new Mesh(SHAPES[shape], paint(color, glow));
  mesh.position.set(at[0], at[1], at[2]); mesh.scale.set(size[0], size[1], size[2]);
  mesh.rotation.set(rx, ry, rz); mesh.castShadow = cast; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}

export function groupAt(parent: Object3D, x: number, z: number, yaw = 0): Group {
  const group = new Group(); group.position.set(x, 0, z); group.rotation.y = yaw;
  parent.add(group); return group;
}

/** A small repeatable random sequence, so a scene looks the same on every visit. */
export function seeded(text: string): () => number {
  let state = 7;
  for (const letter of text) state = (state * 31 + letter.charCodeAt(0)) % 2147483647;
  state = Math.max(1, state);
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}
