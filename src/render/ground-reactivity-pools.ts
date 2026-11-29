import { CanvasSource, Container, Sprite, Texture } from "pixi.js";
import {
  createEmptyFootstepSlot,
  FOOTSTEP_POOL_SIZE,
  GRASS_MOVER_SLOTS,
  GRASS_TUFT_POOL_SIZE,
  type FootstepSlot,
  type GrassMover,
} from "./ground-reactivity-math";

export type GroundTextureSet = { tuft: Texture; flower: Texture; snowCrystal: Texture };

let cachedGroundTextures: GroundTextureSet | null = null;

function drawGrassBlades(ctx: CanvasRenderingContext2D, baseY: number): void {
  const cx = 24;
  const blades: readonly [number, number, number, number, string][] = [
    [-12, -16, -5.5, -8, "#477d3b"],
    [-4.5, -24, -1.5, -12, "#5c9949"],
    [4.5, -22, 2.0, -11, "#79b85c"],
    [12.5, -15, 6.2, -7.5, "#4e8740"],
  ];
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.fillStyle = "rgba(63, 94, 52, 0.36)";
  ctx.beginPath();
  ctx.ellipse(cx, baseY, 11, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(71, 50, 31, 0.68)";
  ctx.lineWidth = 1.3;
  for (const [tipX, tipY, ctrlX, ctrlY, fill] of blades) {
    ctx.beginPath();
    ctx.moveTo(cx + ctrlX * 0.4 - 2.4, baseY);
    ctx.quadraticCurveTo(cx + ctrlX - 0.8, baseY + ctrlY, cx + tipX, baseY + tipY);
    ctx.quadraticCurveTo(cx + ctrlX + 2.4, baseY + ctrlY + 1.5, cx + ctrlX * 0.4 + 2.4, baseY);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function canvasTexture(canvas: HTMLCanvasElement): Texture {
  return new Texture({
    source: new CanvasSource({
      resource: canvas,
      addressMode: "clamp-to-edge",
      scaleMode: "linear",
    }),
  });
}

function makeCanvas(
  width: number, height: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  return ctx === null ? null : [canvas, ctx];
}

function buildGrassTuftTexture(): Texture {
  const pair = makeCanvas(48, 36);
  if (pair === null) return Texture.EMPTY;
  drawGrassBlades(pair[1], 32);
  return canvasTexture(pair[0]);
}

function buildMeadowFlowerTexture(): Texture {
  const pair = makeCanvas(48, 40);
  if (pair === null) return Texture.EMPTY;
  const [canvas, ctx] = pair;
  drawGrassBlades(ctx, 36);
  ctx.save();
  ctx.translate(24.5, 13.5);
  ctx.fillStyle = "#fffdf4"; ctx.strokeStyle = "rgba(71, 50, 31, 0.72)"; ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i += 1) {
    const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 4.8, Math.sin(angle) * 4.4, 3.3, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = "#f4be3a";
  ctx.beginPath(); ctx.arc(0, 0, 2.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  return canvasTexture(canvas);
}

function buildSnowCrystalTexture(): Texture {
  const pair = makeCanvas(32, 32);
  if (pair === null) return Texture.EMPTY;
  const [canvas, ctx] = pair;
  ctx.save(); ctx.translate(16, 16); ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? 11.5 : 3.4;
    const px = Math.cos(angle) * r; const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const fill = ctx.createRadialGradient(0, 0, 1, 0, 0, 11.5);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(0.55, "#c6ecff");
  fill.addColorStop(1, "#8cc8f5");
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.4; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(74, 114, 164, 0.82)";
  ctx.stroke(); ctx.restore();
  return canvasTexture(canvas);
}

export function getGroundTextures(): GroundTextureSet {
  if (cachedGroundTextures !== null) return cachedGroundTextures;
  cachedGroundTextures = {
    tuft: buildGrassTuftTexture(),
    flower: buildMeadowFlowerTexture(),
    snowCrystal: buildSnowCrystalTexture(),
  };
  return cachedGroundTextures;
}

export function createGrassTuftPool(
  grassLayer: Container,
  tuftTexture: Texture,
): { sprites: Sprite[]; movers: GrassMover[] } {
  const sprites: Sprite[] = [];
  const movers: GrassMover[] = [];
  grassLayer.label = "grass-tufts";
  grassLayer.visible = false;
  for (let i = 0; i < GRASS_TUFT_POOL_SIZE; i += 1) {
    const tuft = new Sprite(tuftTexture);
    tuft.label = `grass:tuft:${i}`;
    tuft.anchor.set(0.5, 0.92);
    tuft.visible = false;
    sprites.push(tuft);
    grassLayer.addChild(tuft);
  }
  for (let i = 0; i < GRASS_MOVER_SLOTS; i += 1) movers.push({ x: 0, y: 0, moving: false });
  return { sprites, movers };
}

export function createFootstepPool(
  footstepLayer: Container,
  puffTexture: Texture,
): { slots: FootstepSlot[]; sprites: Sprite[] } {
  const slots: FootstepSlot[] = [];
  const sprites: Sprite[] = [];
  footstepLayer.label = "footsteps";
  for (let i = 0; i < FOOTSTEP_POOL_SIZE; i += 1) {
    slots.push(createEmptyFootstepSlot());
    const puff = new Sprite(puffTexture);
    puff.label = `footstep:${i}`;
    puff.anchor.set(0.5);
    puff.visible = false;
    sprites.push(puff);
    footstepLayer.addChild(puff);
  }
  return { slots, sprites };
}
