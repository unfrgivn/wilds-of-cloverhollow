import { PCFShadowMap, PerspectiveCamera, WebGLRenderer, type Scene } from "three";
import { createCameraRig } from "../../stage.js";
import type { GameSurface } from "../shell/surface";
import { createArenaBridge } from "./arena-bridge";
import { mountArenaHud } from "./arena-hud";
import { arenaTip } from "./arena-rules";
import { createCampaignControls } from "./controls";
import { mountGuide } from "./guide";
import { createRenderPipeline } from "./render-pipeline";
import { sightOf } from "./sight";
import { mountStageOverlay } from "./stage-overlay";
import { createThreeView, type ThreeView } from "./view";

const MAX_PIXEL_RATIO = 1.75;

// A build constant, so production drops the hook rather than skipping it.
const HOOKED = import.meta.env.DEV || import.meta.env.MODE === "harness";

/** Mounts the Three.js canvas, camera and controls that `index.html` runs the shell on. */
export async function mountThreeGame(): Promise<GameSurface> {
  const root = document.querySelector<HTMLElement>("#app");
  if (root === null) throw new Error("Missing #app root");
  // Leaves, petals and water write low alpha, so the canvas itself must be opaque.
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: false, antialias: true });
  if (context === null) throw new Error("WebGL 2 is not available");
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.localClippingEnabled = true;
  root.append(canvas);
  Object.assign(renderer.shadowMap, { enabled: true, type: PCFShadowMap, autoUpdate: false });
  // Several passes make one frame, so the counters are cleared by hand once per draw.
  renderer.info.autoReset = false;
  const camera = new PerspectiveCamera(49, 1, 0.2, 160);
  const pipeline = createRenderPipeline(renderer);
  const resize = (): void => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
  };
  resize(); window.addEventListener("resize", resize);

  const skipDraw = new URLSearchParams(window.location.search).has("no-render");
  const rig = createCameraRig(); const controls = createCampaignControls(rig);
  const arena = createArenaBridge(controls.arena); const hud = mountArenaHud(root);
  const overlay = mountStageOverlay(root);
  let shown: Scene | null = null; let shadowed: Scene | null = null;
  let view: ThreeView | null = null;

  return {
    canvas, resolution: () => renderer.getPixelRatio(),
    ticker: {
      add: (fn) => {
        const loop = (): void => { requestAnimationFrame(loop); fn(); };
        requestAnimationFrame(loop);
      },
    },
    render: () => {
      if (shown === null || skipDraw) return;
      // Sunlight never moves, so shadows are baked once per visit to a scene.
      if (shadowed !== shown) { renderer.shadowMap.needsUpdate = true; shadowed = shown; }
      renderer.info.reset();
      pipeline.render(shown, camera);
    },
    snapshot: () => {
      const copy = document.createElement("canvas");
      copy.width = canvas.width; copy.height = canvas.height;
      copy.getContext("2d")?.drawImage(canvas, 0, 0);
      return copy;
    },
    createView: (world, options) => {
      view = createThreeView(world, {
        renderer, camera, overlay, rig, arena, guide: mountGuide(root, world),
        present: (scene, look) => { shown = scene; pipeline.setLook(look); },
        onArena: (fight, state) => {
          controls.setBattle(fight !== null); hud.render(world, state, fight);
        },
      });
      const current = view;
      controls.bind(() => {
        const scene = current.active();
        return scene?.stage.indoor !== true && scene?.cavern !== true;
      });
      if (HOOKED && options.debugLabel) {
        window.__play3d = {
          area: () => current.active()?.area.id ?? null,
          actors: () => current.active()?.actors.info() ?? null,
          camera: () => ({ yaw: rig.yaw, high: rig.high }),
          draw: () => ({ ...renderer.info.render, ...renderer.info.memory }),
          puzzles: () => current.active()?.puzzles?.info() ?? null,
          fight: () => arena.view(),
          sight: () => {
            const scene = current.active(); return scene === null ? null : sightOf(scene, camera);
          },
          props: () => current.active()?.props?.shown() ?? null,
        };
      }
      return view;
    },
    step: arena.step, steer: controls.steer, listen: arena.listen,
    defeatTip: (world, id) => arenaTip(id === null ? undefined : world.critters[id]),
  };
}
