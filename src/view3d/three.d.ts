// The slice of three.js this view uses. `@types/three` is not a project
// dependency (spec section 2), so the shapes live here.
declare module "three" {
  export const SRGBColorSpace: string;
  export const PCFShadowMap: number;
  export const DoubleSide: number;
  export const BackSide: number;
  export const AdditiveBlending: number;
  type Shade = Color | string | number;
  export class Vector2 { constructor(x?: number, y?: number); x: number; y: number;
    set(x: number, y: number): this; }
  export class Vector3 {
    constructor(x?: number, y?: number, z?: number);
    x: number; y: number; z: number;
    set(x: number, y: number, z: number): this;
    setScalar(value: number): this;
    copy(from: Vector3): this;
    clone(): Vector3;
    sub(other: Vector3): this; normalize(): this;
    length(): number;
    lerp(to: Vector3, amount: number): this;
    project(camera: Camera): this; unproject(camera: Camera): this;
    applyMatrix4(matrix: Matrix4): this;
  }
  export class Euler { x: number; y: number; z: number;
    set(x: number, y: number, z: number): this; }
  export class Quaternion { copy(from: Quaternion): this; }
  export class Matrix4 { elements: number[]; }
  export class Color {
    constructor(value?: Shade);
    set(value: Shade): this; setHex(value: number): this;
    offsetHSL(h: number, s: number, l: number): this;
    lerp(to: Color, amount: number): this;
    getHexString(): string;
  }
  export class Object3D {
    name: string; visible: boolean; parent: Object3D | null; children: Object3D[];
    position: Vector3; rotation: Euler; scale: Vector3; quaternion: Quaternion;
    matrix: Matrix4; matrixWorld: Matrix4; matrixWorldInverse: Matrix4;
    castShadow: boolean; receiveShadow: boolean; frustumCulled: boolean; renderOrder: number;
    userData: Record<string, unknown>;
    add(...items: Object3D[]): this; remove(...items: Object3D[]): this;
    traverse(visit: (item: Object3D) => void): void;
    getObjectByName(name: string): Object3D | undefined;
    traverseVisible(visit: (item: Object3D) => void): void;
    updateMatrix(): void; updateMatrixWorld(force?: boolean): void;
    lookAt(x: number, y: number, z: number): void;
  }
  export class Box3 { max: Vector3; min: Vector3; setFromObject(item: Object3D): this; }
  export class Group extends Object3D {}
  export class Fog { constructor(color: Shade, near: number, far: number); }
  export class Scene extends Object3D { background: Color | null; fog: Fog | null; }
  export class BufferGeometry { userData: Record<string, unknown>; dispose(): void;
    setFromPoints(points: Vector3[]): this;
    translate(x: number, y: number, z: number): this; rotateX(angle: number): this;
    scale(x: number, y: number, z: number): this; }
  export class BoxGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class SphereGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class PlaneGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class CircleGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class ConeGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class CylinderGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class TorusGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class RingGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class IcosahedronGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class DodecahedronGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class OctahedronGeometry extends BufferGeometry { constructor(...size: number[]); }
  export class ExtrudeGeometry extends BufferGeometry {
    constructor(shape: Shape, options: { depth: number; bevelEnabled?: boolean }); }
  export class ShapeGeometry extends BufferGeometry { constructor(shape: Shape); }
  export class Shape { moveTo(x: number, y: number): this; lineTo(x: number, y: number): this;
    closePath(): this; }
  type MaterialOptions = {
    color?: Shade; emissive?: Shade; emissiveIntensity?: number; map?: Texture;
    transparent?: boolean; opacity?: number; depthWrite?: boolean; depthTest?: boolean;
    side?: number; blending?: number; flatShading?: boolean; fog?: boolean; alphaTest?: number;
  };
  export class Material { constructor(options?: MaterialOptions); dispose(): void;
    clone(): this;
    color: Color; opacity: number; transparent: boolean; depthTest: boolean; }
  export class MeshBasicMaterial extends Material {}
  export class MeshLambertMaterial extends Material { emissive: Color; emissiveIntensity: number; }
  export class SpriteMaterial extends Material { rotation: number; map: Texture | null; }
  export class LineBasicMaterial extends Material {}
  export class Mesh<M extends Material = Material> extends Object3D {
    constructor(geometry?: BufferGeometry, material?: M);
    geometry: BufferGeometry; material: M;
  }
  export class InstancedMesh<M extends Material = Material> extends Mesh<M> {
    constructor(geometry: BufferGeometry, material: M, count: number);
    count: number;
    instanceMatrix: { needsUpdate: boolean };
    setMatrixAt(index: number, matrix: Matrix4): void;
    setColorAt(index: number, color: Color): void;
  }
  export class Line extends Object3D {
    constructor(geometry: BufferGeometry, material: LineBasicMaterial);
    geometry: BufferGeometry; material: LineBasicMaterial;
  }
  export class Sprite extends Object3D {
    constructor(material?: SpriteMaterial); material: SpriteMaterial; }
  export const RepeatWrapping: number;
  export class Texture { colorSpace: string; needsUpdate: boolean; wrapS: number; wrapT: number;
    repeat: Vector2; userData: Record<string, unknown>; dispose(): void; }
  export class CanvasTexture extends Texture { constructor(canvas: HTMLCanvasElement); }
  export class Light extends Object3D { readonly isLight: true; intensity: number; color: Color; }
  export class PointLight extends Light {
    constructor(color?: Shade, intensity?: number, distance?: number, decay?: number); }
  export class DirectionalLight extends Light {
    constructor(color?: Shade, intensity?: number); }
  export class HemisphereLight extends Light {
    constructor(sky?: Shade, ground?: Shade, intensity?: number); }
  export class Camera extends Object3D { projectionMatrix: Matrix4;
    projectionMatrixInverse: Matrix4; }
  export class PerspectiveCamera extends Camera {
    constructor(fov: number, aspect: number, near: number, far: number);
    zoom: number; fov: number; aspect: number; near: number; far: number;
    setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number,
      width: number, height: number): void;
    clearViewOffset(): void;
    updateProjectionMatrix(): void;
    view: { enabled: boolean } | null;
    setViewOffset(fullWidth: number, fullHeight: number, x: number, y: number,
      width: number, height: number): void;
    clearViewOffset(): void;
  }
  export class Ray { origin: Vector3; direction: Vector3; }
  export class Raycaster { ray: Ray; far: number;
    setFromCamera(point: Vector2, camera: Camera): void;
    intersectObjects(items: Object3D[], deep?: boolean): { distance: number; object: Object3D }[]; }
  export class WebGLRenderer {
    constructor(options?: { antialias?: boolean; canvas?: HTMLCanvasElement;
      context?: WebGL2RenderingContext });
    domElement: HTMLCanvasElement; localClippingEnabled: boolean;
    shadowMap: { enabled: boolean; type: number; autoUpdate: boolean; needsUpdate: boolean };
    info: { render: { calls: number; triangles: number };
      memory: { geometries: number; textures: number }; autoReset: boolean; reset(): void };
    setPixelRatio(ratio: number): void; getPixelRatio(): number;
    setSize(width: number, height: number): void;
    render(scene: Scene, camera: Camera): void;
    compile(scene: Scene, camera: Camera): void;
  }
}
