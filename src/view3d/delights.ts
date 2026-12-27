import {
  Group, Sprite, SpriteMaterial, type Mesh, type MeshLambertMaterial, type Object3D,
} from "three";
import { PLAZA_SCALE } from "../scene/campaign-math.js";
import { cutsceneView, type CutsceneEmoteKind, type Point, type State } from "../core";
import {
  createBeachBallState, createPebbleSkip, stepBeachBall, stepPebbleSkip, type PebbleSkip,
  type PebbleSkipSpot,
} from "../render/micro-delights-beach";
import {
  GUIDING_BUTTERFLY_DURATION_MS, sampleGuidingButterfly, type GuidingButterflyFlight,
  type GuidingButterflyRenderInfo, type GuidingButterflySummonMeta,
} from "../render/guiding-butterfly-math";
import type { GameViewRenderInfo } from "../render/view-projections";
import { glyphTexture, sparkleTexture } from "./bursts";
import { part } from "./parts";

type OnStage = (x: number, y: number) => { x: number; z: number };
type Spot = { x: number; z: number };

/** The wayfinder's guiding butterfly. One flight at a time, carried between scenes. */
export type Butterfly = {
  summon: (origin: Point, target: Point, meta: GuidingButterflySummonMeta) => void;
  clear: () => void; isActive: () => boolean; info: () => GuidingButterflyRenderInfo | null;
  draw: (parent: Object3D, areaId: string, onStage: OnStage, reducedMotion: boolean) => void;
};

export function createButterfly(): Butterfly {
  const model = new Group(); const wings: Mesh<MeshLambertMaterial>[] = [];
  for (const side of [-1, 1]) {
    wings.push(part(model, "ball", "#f7c948", [side * 0.17, 0.06, 0], [0.32, 0.36, 0.04],
      { glow: 0.7, cast: false }));
  }
  part(model, "rod", "#6b4a30", [0, 0, 0], [0.05, 0.34, 0.05], { cast: false });
  const halo = new Sprite(new SpriteMaterial({
    map: sparkleTexture(), color: "#ffe484", transparent: true, depthWrite: false,
  }));
  model.add(halo); model.visible = false;
  let flight: GuidingButterflyFlight | null = null;
  let info: GuidingButterflyRenderInfo | null = null;
  const clear = (): void => { flight = null; info = null; model.visible = false; };
  return {
    clear, isActive: () => flight !== null, info: () => info,
    summon: (origin, target, meta) => {
      flight = {
        origin: { ...origin }, target: { ...target }, area: meta.area, targetArea: meta.targetArea,
        complete: meta.complete, startMs: meta.nowMs ?? performance.now(),
        durationMs: meta.durationMs ?? GUIDING_BUTTERFLY_DURATION_MS,
      };
    },
    draw: (parent, areaId, onStage, reducedMotion) => {
      if (flight === null) return;
      if (flight.area !== areaId) { clear(); return; }
      const now = sampleGuidingButterfly(flight, performance.now(), reducedMotion);
      if (!now.active) { clear(); return; }
      if (model.parent !== parent) parent.add(model);
      const { x, z } = onStage(now.x, now.y);
      model.visible = true; model.position.set(x, 1.75 + Math.sin(now.progress * 24) * 0.12, z);
      model.scale.setScalar(1.25); halo.material.opacity = now.haloAlpha * 0.55 * now.alpha;
      halo.scale.setScalar(1.1 * now.haloScale);
      wings.forEach((wing, i) => {
        wing.rotation.y = (i === 0 ? 1 : -1) * (1 - now.wingScaleX) * 1.4;
      });
      info = {
        active: true, area: flight.area, targetArea: flight.targetArea, complete: flight.complete,
        reducedMotion, x: now.x, y: now.y, progress: now.progress,
      };
    },
  };
}

const EMOTES: Readonly<Record<CutsceneEmoteKind, readonly [glyph: string, ink: string]>> = {
  exclaim: ["!", "#d9534f"], question: ["?", "#4d7fb8"], heart: ["\u2665", "#e0668c"],
  sparkle: ["\u2726", "#d9a520"], note: ["\u266a", "#7b61b8"], wave: ["~", "#3f9c86"],
  worry: ["\u2026", "#5b7fa6"], zzz: ["z", "#6d6fa8"],
};

/** Small set pieces of one scene: the beach ball, skipping stones and cutscene emotes. */
export type Delights = {
  step: (state: State, reducedMotion: boolean) => boolean;
  skip: (spot: PebbleSkipSpot, tick: number, reducedMotion: boolean) => void;
  draw: (state: State, find: (actor: string) => Spot | null, reducedMotion: boolean) => void;
  info: () => { ball: GameViewRenderInfo["microDelights"]["beachBall"]; skips: number };
};

export function createDelights(parent: Object3D, areaId: string, onStage: OnStage): Delights {
  const ball = createBeachBallState(); let skips: PebbleSkip[] = [];
  const toy = new Group(); const beach = areaId === "bay";
  if (beach) {
    parent.add(toy); part(toy, "ball", "#fff3dc", [0, 0, 0], [0.86, 0.86, 0.86]);
    ["#f2a0b8", "#8fd0ea", "#f6cf74"].forEach((color, i) => part(toy, "ring", color, [0, 0, 0],
      [0.82, 0.82, 1.4], { ry: (i * Math.PI) / 3 }));
  }
  const stones: Mesh[] = []; const rings: Mesh<MeshLambertMaterial>[] = [];
  const emotes: Sprite[] = [];
  const at = <M>(pool: M[], i: number, make: () => M): M => {
    const item = pool[i] ?? make(); pool[i] = item; return item;
  };
  return {
    info: () => ({ skips: skips.length, ball: beach
      ? { x: ball.x, y: ball.y, z: ball.z, kicks: ball.kicks } : null }),
    step: (state, reducedMotion) => beach && state.dialogue === null && state.battle === null &&
      !state.journalOpen && state.transition === null &&
      stepBeachBall(ball, state.player, state.motion.moving, state.tick, reducedMotion).kicked,
    skip: (spot, tick, reducedMotion) => {
      skips.push(createPebbleSkip(spot, tick, reducedMotion));
    },
    draw: (state, find, reducedMotion) => {
      if (beach) {
        const { x, z } = onStage(ball.x, ball.y);
        toy.position.set(x, 0.43 + ball.z / PLAZA_SCALE, z); toy.rotation.z = -ball.spin;
      }
      let stoneCount = 0; let ringCount = 0;
      skips = skips.filter((skip) => {
        const frame = stepPebbleSkip(skip, state.tick);
        if (frame.stone !== null) {
          const stone = at(stones, stoneCount, () => part(parent, "ball", "#8f8a94", [0, 0, 0],
            [0.24, 0.12, 0.24])); const { x, z } = onStage(frame.stone.x, frame.stone.y);
          stone.visible = true; stoneCount += 1;
          stone.position.set(x, 0.1 + frame.stone.z / PLAZA_SCALE, z);
        }
        for (const ripple of frame.ripples) {
          const ring = at(rings, ringCount, () => part(parent, "ring", "#f4ffff", [0, 0, 0],
            [1, 1, 0.3], { rx: Math.PI / 2, glow: 0.5, cast: false }));
          const { x, z } = onStage(ripple.x, ripple.y);
          const wide = (ripple.radius * 2) / PLAZA_SCALE;
          ring.visible = ripple.alpha > 0.05; ringCount += 1;
          ring.position.set(x, 0.05, z); ring.scale.set(wide, wide, 0.3);
        }
        return frame.active;
      });
      stones.forEach((stone, i) => { if (i >= stoneCount) stone.visible = false; });
      rings.forEach((ring, i) => { if (i >= ringCount) ring.visible = false; });
      let shown = 0;
      for (const emote of cutsceneView(state)?.emotes ?? []) {
        const who = find(emote.actor); if (who === null) continue;
        const bubble = at(emotes, shown, () => {
          const made = new Sprite(new SpriteMaterial({ transparent: true, depthTest: false }));
          made.renderOrder = 5; parent.add(made); return made;
        });
        const [glyph, ink] = EMOTES[emote.kind]; shown += 1;
        const left = Math.min(1, Math.max(0, (emote.duration - emote.elapsed) / 6));
        const pop = reducedMotion ? 1 : Math.min(1, 0.55 + emote.elapsed * 0.08);
        const bob = reducedMotion ? 0 : Math.sin(emote.elapsed * 0.25) * 0.06;
        bubble.visible = true; bubble.material.map = glyphTexture(glyph, ink);
        bubble.material.opacity = left; bubble.scale.setScalar(0.62 * pop);
        bubble.position.set(who.x, 2.35 + bob, who.z);
      }
      emotes.forEach((bubble, i) => { if (i >= shown) bubble.visible = false; });
    },
  };
}
