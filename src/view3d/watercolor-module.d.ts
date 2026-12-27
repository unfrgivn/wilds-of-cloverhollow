// The painter is plain JavaScript; this is the interface the pipeline relies on.
declare module "*/watercolor.js" {
  import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
  export function createWatercolor(renderer: WebGLRenderer, options?: { quality?: string }): {
    setLook: (look: { outdoor: boolean; skyTop?: string; skyLow?: string;
      sunDir?: { x: number; y: number; z: number } }) => void;
    render: (scene: Scene, camera: PerspectiveCamera) => void;
    dispose: () => void;
  };
}
