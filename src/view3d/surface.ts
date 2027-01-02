import { PCFShadowMap, PerspectiveCamera, WebGLRenderer, type Scene } from "three";
import { createCameraRig } from "../scene/stage.js";
import { budgetFor } from "../wool/budget";
import { createWoolPipeline } from "../wool/frame.js";
import { drawRate, isThermal, type Rate } from "../wool/pace";
import { toolsInReach, type ActionFrame, type World } from "../core";
import type { GameSurface } from "../shell/surface";
import { createArenaBridge } from "./arena-bridge";
import { mountArenaHud } from "./arena-hud";
import { arenaTip } from "./arena-rules";
import { createCampaignControls } from "./controls";
import { mountFriendBadges } from "./friend-badges";
import { mountGuide } from "./guide";
import { mountReadout } from "./readout";
import { sightOf } from "./sight";
import { mountStageOverlay } from "./stage-overlay";
import { mountTurnMenu } from "./turn-menu";
import { createThreeView, type ThreeView } from "./view";

// A build constant, so production drops the hook rather than skipping it.
const HOOKED = import.meta.env.DEV || import.meta.env.MODE === "harness";

/** Menus are drawn for a 900 by 480 screen and grow with the window; phones get them as drawn. */
export const menuScale = (width: number, height: number): string =>
  Math.min(2.8, Math.max(1, Math.min(width / 900, height / 480))).toFixed(3);

/** Mounts the Three.js canvas, camera and controls that `index.html` runs the shell on. */
export async function mountThreeGame(): Promise<GameSurface> {
  const root = document.querySelector<HTMLElement>("#app");
  if (root === null) throw new Error("Missing #app root");
  const query = new URLSearchParams(window.location.search);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (context === null) throw new Error("WebGL 2 is not available");
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.localClippingEnabled = true;
  root.append(canvas);
  Object.assign(renderer.shadowMap, { enabled: true, type: PCFShadowMap });
  // Several passes make one frame, so the counters are cleared by hand once per draw.
  renderer.info.autoReset = false;
  const camera = new PerspectiveCamera(38, 1, 0.12, 170);
  const budget = budgetFor(window.location.search,
    window.matchMedia("(hover: none) and (pointer: coarse)").matches);
  const pipeline = createWoolPipeline(renderer, { steady: query.has("steady"), budget });
  const readout = mountReadout(query.has("readout"));
  // When anything was last touched or steered, for easing off while nothing is.
  let active = performance.now();
  const stir = (): void => { active = performance.now(); };
  const stirBy = ({ move, confirm, cancel }: ActionFrame): void => {
    if (move.x !== 0 || move.y !== 0 || confirm || cancel) stir();
  };
  for (const type of ["keydown", "keyup", "pointerdown", "pointermove", "pointerup", "wheel"])
    window.addEventListener(type, stir, { capture: true, passive: true });
  // The iOS app says how warm the phone is, when first asked and again on every change.
  window.addEventListener("thermalstate", (event) => {
    if (event instanceof CustomEvent && isThermal(event.detail)) pipeline.feel(event.detail);
  });
  window.webkit?.messageHandlers?.thermalState?.postMessage("");
  const resize = (): void => {
    pipeline.fit(); renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    document.documentElement.style.setProperty("--menu-scale", menuScale(innerWidth, innerHeight));
  };
  resize(); window.addEventListener("resize", resize);

  const skipDraw = query.has("no-render");
  const rig = createCameraRig(); const controls = createCampaignControls(rig);
  const turnMenu = mountTurnMenu(root); const badges = mountFriendBadges(root);
  // For checks, never in production: `?foe=<critter>` starts on a fight.
  const arena = createArenaBridge(
    { jump: controls.jump, tapped: turnMenu.take }, HOOKED ? query.get("foe") : null);
  const hud = mountArenaHud(root);
  const overlay = mountStageOverlay(root);
  let shown: Scene | null = null;
  let refreshed = 0;
  // The canvas holds a picture nobody should see, so the next frame can't be skipped.
  let stale = false;
  let pacing: Rate = "live";
  let view: ThreeView | null = null;
  let loaded: World | null = null;

  return {
    canvas,
    onFrame: (fn) => {
      const loop = (time: number): void => {
        requestAnimationFrame(loop); refreshed = time;
        const began = performance.now(); fn(); readout.spent(performance.now() - began);
      };
      requestAnimationFrame(loop);
    },
    due: (force) => {
      if (shown === null || skipDraw) return true;
      pacing = drawRate(document.documentElement.dataset, refreshed - active);
      return force || stale || pipeline.due(pacing, refreshed);
    },
    render: (live = false) => {
      if (shown === null || skipDraw) return;
      const now = live ? refreshed : performance.now();
      stale = false;
      renderer.info.reset();
      pipeline.render(shown, camera, live ? pacing : null, now);
      const { quality, cap, budget: name } = pipeline.stats();
      readout.frame(now, { quality, cap, budget: name, scale: renderer.getPixelRatio() });
    },
    snapshot: () => {
      const copy = document.createElement("canvas");
      copy.width = canvas.width; copy.height = canvas.height;
      copy.getContext("2d")?.drawImage(canvas, 0, 0);
      return copy;
    },
    createView: (world) => {
      loaded = world;
      view = createThreeView(world, {
        renderer: skipDraw ? null : renderer, camera, overlay, rig, arena,
        guide: mountGuide(root, world),
        keep: Number(query.get("areas") ?? budget.areas),
        present: (scene) => { shown = scene; },
        warm: (scene) => {
          renderer.compile(scene, camera); pipeline.render(scene, camera); stale = true;
        },
        onArena: (fight, state) => {
          controls.setBattle(fight !== null);
          badges.render(arena.hand(), fight);
          hud.render(world, state, fight, turnMenu.render(arena.turn()));
        },
      });
      const current = view;
      controls.bind(() => {
        const scene = current.active();
        return scene?.stage.indoor !== true && scene?.cavern !== true;
      });
      if (HOOKED) {
        window.__play3d = {
          area: () => current.active()?.area.id ?? null,
          actors: () => current.active()?.actors.info() ?? null,
          camera: () => ({ yaw: rig.yaw, zoom: rig.zoom }),
          draw: () => ({
            ...renderer.info.render, ...renderer.info.memory, ...pipeline.stats(), rate: pacing,
          }),
          tally: readout.tally,
          puzzles: () => current.active()?.puzzles?.info() ?? null,
          fight: () => arena.view(), height: () => current.height(),
          title: () => current.titleMarks(),
          hand: () => arena.hand(), turn: () => arena.turn(),
          sight: () => {
            const scene = current.active(); return scene === null ? null : sightOf(scene, camera);
          },
          marks: () => {
            const scene = current.active(); if (scene === null) return null;
            const { marks } = scene.stage;
            return { missing: scene.area.interactables.filter(({ id }) => !marks.has(id))
              .map(({ id }) => id), at: Object.fromEntries(marks) };
          },
          props: () => current.active()?.props?.shown() ?? null,
          rides: () => current.active()?.journeys() ?? [],
          turned: () => current.active()?.turned() ?? [],
          doors: () => Object.fromEntries([...current.active()?.stage.doors ?? []]
            .map(([id, { open }]) => [id, open])),
          dig: () => current.active()?.dig() ?? null,
          treeCalls: () => current.active()?.treeCalls() ?? 0,
          errand: () => current.active()?.errand() ?? null,
        };
      }
      return view;
    },
    // A walk to a clicked spot presses nothing, so what the step is given counts too.
    step: (...given) => { stirBy(given[2]); return arena.step(...given); },
    steer: (frame, state) => {
      const next = controls.steer(frame, state);
      stirBy(frame);
      if (view === null || loaded === null) return next;
      const { pad } = controls; const prompt = view.promptView(state, true);
      const action = view.isResting() ? { label: "Get up" } : prompt.visible ? prompt : null;
      const tapped = pad.takeAction() && action !== null;
      pad.showAction(action); pad.showReach(toolsInReach(loaded, state));
      const input = tapped ? { ...next, confirm: true } : next;
      view.hop(input, state, pad.takeJump()); return input;
    }, dragCamera: controls.drag, listen: arena.listen,
    defeatTip: (world, id) => arenaTip(id === null ? undefined : world.critters[id],
      document.documentElement.dataset.touch === "on"),
  };
}
