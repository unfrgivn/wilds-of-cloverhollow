import { CanvasTexture, SRGBColorSpace, Sprite, SpriteMaterial, type Object3D } from "three";
import { PLAZA_SCALE } from "../scene/campaign-math.js";

/** A particle in authored pixels, the shape every shared 2D burst evaluator returns. */
export type BurstParticle = {
  x: number; y: number; scale: number; alpha: number; tint: number; rotation?: number;
};

function painted(draw: (brush: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64;
  const brush = canvas.getContext("2d");
  if (brush !== null) { brush.translate(32, 32); draw(brush); }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  return texture;
}

let sparkle: CanvasTexture | null = null;
/** A soft four-point sparkle, shared by every burst. */
export function sparkleTexture(): CanvasTexture {
  sparkle ??= painted((brush) => {
    brush.fillStyle = "#fff"; brush.beginPath(); brush.moveTo(0, -30);
    for (const [cx, cy, x, y] of [[4, -4, 30, 0], [4, 4, 0, 30], [-4, 4, -30, 0], [-4, -4, 0, -30]]
      .values()) brush.quadraticCurveTo(cx ?? 0, cy ?? 0, x ?? 0, y ?? 0);
    brush.fill();
  });
  return sparkle;
}

const glyphs = new Map<string, CanvasTexture>();
/** A disc of cut paper holding one glyph, for emotes. */
export function glyphTexture(glyph: string, ink: string): CanvasTexture {
  const key = `${glyph}${ink}`;
  const found = glyphs.get(key);
  if (found !== undefined) return found;
  const texture = painted((brush) => {
    for (const [paint, y] of [["#2b1b3d57", 1], ["#fffaf0", -3]] as const) {
      brush.fillStyle = paint; brush.beginPath(); brush.arc(0, y, 26, 0, Math.PI * 2); brush.fill();
    }
    brush.fillStyle = ink; brush.font = "800 34px Nunito, 'Trebuchet MS', sans-serif";
    brush.textAlign = "center"; brush.textBaseline = "middle"; brush.fillText(glyph, 0, -1);
  });
  glyphs.set(key, texture);
  return texture;
}

export type BurstPool = {
  /** Shows particles around a burst whose feet stand at `ground`, in authored pixels. */
  show: (particles: readonly BurstParticle[], groundY: number) => void;
  begin: () => void; end: () => void;
};

export function createBurstPool(
  parent: Object3D, onStage: (x: number, y: number) => { x: number; z: number },
): BurstPool {
  const pool: Sprite[] = []; let used = 0;
  return {
    begin: () => { used = 0; },
    end: () => { for (let i = used; i < pool.length; i += 1) hide(pool[i]); },
    show: (particles, groundY) => {
      for (const particle of particles) {
        let sprite = pool[used];
        if (sprite === undefined) {
          sprite = new Sprite(new SpriteMaterial({
            map: sparkleTexture(), transparent: true, depthWrite: false,
          }));
          parent.add(sprite); pool.push(sprite);
        }
        used += 1;
        const { x, z } = onStage(particle.x, groundY);
        sprite.visible = true;
        sprite.position.set(x, Math.max(0.05, (groundY - particle.y) / PLAZA_SCALE), z + 0.12);
        sprite.scale.setScalar(Math.max(0.01, particle.scale * 0.62));
        sprite.material.color.setHex(particle.tint);
        sprite.material.opacity = particle.alpha;
        sprite.material.rotation = particle.rotation ?? 0;
      }
    },
  };
}

function hide(sprite: Sprite | undefined): void {
  if (sprite !== undefined) sprite.visible = false;
}
