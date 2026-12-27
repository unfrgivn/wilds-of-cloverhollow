import {
  AdditiveBlending, CanvasTexture, PointLight, SRGBColorSpace, Sprite, SpriteMaterial,
  type Object3D,
} from "three";
import { activeBlessingEffects, type Area, type Point, type State, type World } from "../core";
import { computeGlowTransform } from "../render/overworld-render";
import { computeLanternVisuals } from "../render/view-projections";
import { PLAZA_SCALE } from "../scene/campaign-math.js";

type OnStage = (x: number, y: number) => { x: number; z: number };
export type LanternLight = {
  update: (state: State, player: Point, reducedMotion: boolean) => void; glows: () => string[];
};

type Brush = CanvasRenderingContext2D;
const petal = (brush: Brush, x: number, y: number, rx: number, ry: number, turn = 0): void => {
  brush.beginPath(); brush.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); brush.fill();
};
/** Hidden ink, in the four kinds the area data names: flowers, notes, tracks and markers. */
function drawGlow(brush: Brush, frame: string): void {
  brush.strokeStyle = brush.fillStyle = "#e9d5ff"; brush.lineWidth = 4; brush.lineCap = "round";
  if (frame.startsWith("bluebell")) {
    brush.beginPath(); brush.moveTo(0, 26); brush.quadraticCurveTo(-4, 4, 0, -4); brush.stroke();
    for (let i = 0; i < 5; i += 1) {
      const turn = -Math.PI / 2 + (i - 2) * 0.62;
      petal(brush, Math.cos(turn) * 13, -6 + Math.sin(turn) * 13, 10, 5, turn);
    }
  } else if (frame === "paw_prints") {
    petal(brush, 0, 8, 11, 9);
    for (let i = 0; i < 4; i += 1) petal(brush, -13 + i * 8.6, -8 - (i % 3 === 0 ? 0 : 5), 4, 5);
  } else if (frame === "trail_marker") {
    brush.beginPath(); brush.moveTo(-14, 6); brush.lineTo(0, -14); brush.lineTo(14, 6);
    brush.moveTo(0, -14); brush.lineTo(0, 24); brush.stroke();
  } else {
    brush.strokeRect(-17, -21, 34, 42); brush.beginPath();
    for (const y of [-10, 0, 10]) { brush.moveTo(-10, y); brush.lineTo(10, y); } brush.stroke();
  }
}
const inks = new Map<string, CanvasTexture>();
function inkTexture(frame: string): CanvasTexture {
  const found = inks.get(frame); if (found !== undefined) return found;
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 96;
  const brush = canvas.getContext("2d");
  if (brush !== null) {
    brush.translate(48, 48); const halo = brush.createRadialGradient(0, 0, 4, 0, 0, 46);
    halo.addColorStop(0, "rgba(185,142,255,.6)"); halo.addColorStop(1, "rgba(185,142,255,0)");
    brush.fillStyle = halo; brush.fillRect(-48, -48, 96, 96);
    if (frame !== "halo") drawGlow(brush, frame);
  }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  inks.set(frame, texture); return texture;
}
const inkSprite = (frame: string): Sprite => new Sprite(new SpriteMaterial({
  map: inkTexture(frame), transparent: true, depthWrite: false, blending: AdditiveBlending,
}));

/** The Blacklight Lantern: a violet pool of light around Fae and the hidden ink it reveals. */
export function createLanternLight(
  world: World, parent: Object3D, area: Area, onStage: OnStage,
): LanternLight {
  // The light always exists, so switching the lantern on never recompiles a scene.
  const lamp = new PointLight("#b98eff", 0, 11, 1.4); const halo = inkSprite("halo");
  // The floor would slice a picture that faces the camera; the lamp already lights the floor.
  halo.material.depthTest = false;
  parent.add(lamp, halo);
  const sprites = area.glows.map((glow) => {
    const sprite = inkSprite(glow.frame); const { x, z } = onStage(glow.point.x, glow.point.y);
    sprite.position.set(x, 0.62, z); parent.add(sprite); return { glow, sprite };
  });
  let blend = 0; let tick: number | undefined; let shown: string[] = [];
  return {
    glows: () => shown,
    update: (state, player, reducedMotion) => {
      const look = computeLanternVisuals(state, player, blend, tick, false, reducedMotion);
      blend = look.blend; tick = state.tick; const { x, z } = onStage(player.x, player.y);
      lamp.position.set(x, 1.7, z + 0.4); lamp.intensity = blend * 16;
      halo.visible = blend > 0.01; halo.position.set(x, 0.8, z);
      halo.scale.setScalar(look.spotlightWidth * 0.5 / PLAZA_SCALE);
      halo.material.opacity = blend * 0.34;
      const bonus = activeBlessingEffects(world, state).glowVisibilityBonus + look.glowRevealBonus;
      shown = [];
      sprites.forEach(({ glow, sprite }, i) => {
        const seen = computeGlowTransform(glow, player, state.tick, i, blend, reducedMotion, bonus);
        sprite.visible = look.on && seen.alpha > 0.01; sprite.material.opacity = seen.alpha;
        sprite.scale.setScalar(1.5 * Math.abs(seen.scaleY));
        if (sprite.visible) shown.push(glow.id);
      });
    },
  };
}
