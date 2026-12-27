import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";

/** The sky and light a scene wants from the painter. */
export type PaintLook = {
  outdoor: boolean; skyTop?: string; skyLow?: string;
  sunDir?: { x: number; y: number; z: number };
};

/** The final draw. Everything on `play.html` reaches the screen through here. */
export type RenderPipeline = {
  setLook: (look: PaintLook) => void;
  render: (scene: Scene, camera: PerspectiveCamera) => void;
  dispose: () => void;
};

/** Draws the scene as it is lit and painted, with no filter over the frame. */
export function createRenderPipeline(renderer: WebGLRenderer): RenderPipeline {
  return {
    setLook: () => {}, dispose: () => {},
    render: (scene, camera) => renderer.render(scene, camera),
  };
}
