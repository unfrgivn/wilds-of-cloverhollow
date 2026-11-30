import { Container, Graphics, Sprite } from "pixi.js";
import type { State, World } from "../core";
import {
  evaluateClubhouseDecor, evaluateSunberryMotes, type ClubhouseDecorVisuals,
} from "./clubhouse-display";
import type { VfxTextures } from "./vfx-textures";

/** Renders Clubhouse rug, pennant banners, twinkling fairy bulbs, and sunberry motes. */
export class ClubhouseDisplayDecorRenderer {
  readonly rugLayer = new Container();
  readonly bannerLayer = new Container();

  private readonly rugGraphics = new Graphics();
  private readonly bannerGraphics = new Graphics();
  private readonly fairyBulbs: Sprite[] = [];
  private readonly sunberryPool: Sprite[] = [];
  private decorSwatch = "";

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly depthLayer: Container,
  ) {
    this.rugLayer.label = "clubhouse:rug";
    this.rugLayer.visible = false;
    this.rugLayer.addChild(this.rugGraphics);
    this.bannerLayer.label = "clubhouse:decor-banners";
    this.bannerLayer.visible = false;
    this.bannerLayer.addChild(this.bannerGraphics);
    for (let i = 0; i < 12; i += 1) {
      const bulb = new Sprite(this.vfx.softGlow);
      bulb.label = `clubhouse:fairy-bulb:${i}`;
      bulb.anchor.set(0.5); bulb.blendMode = "add"; bulb.visible = false;
      this.fairyBulbs.push(bulb);
      this.bannerLayer.addChild(bulb);
    }
  }

  hide(): void {
    this.hideDecorLayers();
    for (const mote of this.sunberryPool) mote.visible = false;
  }

  private hideDecorLayers(): void {
    this.rugLayer.visible = false; this.bannerLayer.visible = false;
    for (const bulb of this.fairyBulbs) bulb.visible = false;
  }

  private drawDecorGraphics(decor: NonNullable<ClubhouseDecorVisuals>): void {
    const { rug, pennants, ropeSegments } = decor;
    const rg = this.rugGraphics;
    rg.clear();
    const toPts = (poly: readonly (readonly [number, number])[], dy = 0) =>
      poly.map(([x, y]) => ({ x, y: y + dy }));
    rg.poly(toPts(rug.outerPoly, 3), true).fill({ color: 0x47321f, alpha: 0.14 });
    rg.poly(toPts(rug.outerPoly), true).fill({ color: rug.borderTint, alpha: 0.78 })
      .stroke({ width: 1.5, color: 0x47321f, alpha: 0.48 });
    rg.poly(toPts(rug.innerPoly), true).fill({ color: rug.fillTint, alpha: 0.76 })
      .stroke({ width: 1.4, color: 0xfff8e6, alpha: 0.55 });
    const tasselStroke = { width: 2, color: 0xf7ebd2, alpha: 0.78, cap: "round" as const };
    for (const [x0, y0, x1, y1] of rug.tasselPoints) {
      rg.moveTo(x0, y0).lineTo(x1, y1).stroke(tasselStroke);
    }
    const [cx, cy] = rug.center;
    if (rug.motifStyle === "meadow") {
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        rg.ellipse(cx + Math.cos(a) * 11, cy + Math.sin(a) * 5.5, 5.2, 3)
          .fill({ color: 0xfff9d4, alpha: 0.92 });
      }
      rg.ellipse(cx, cy, 6.5, 3.6).fill({ color: rug.accentTint, alpha: 0.96 });
    } else if (rug.motifStyle === "starlight") {
      rg.poly([
        cx, cy - 11, cx + 6, cy - 2, cx + 22, cy, cx + 6, cy + 2,
        cx, cy + 11, cx - 6, cy + 2, cx - 22, cy, cx - 6, cy - 2,
      ], true).fill({ color: rug.accentTint, alpha: 0.92 });
      rg.circle(cx - 28, cy + 6, 2.2).fill({ color: 0xfff4d6, alpha: 0.85 });
      rg.circle(cx + 28, cy - 6, 2.2).fill({ color: 0xfff4d6, alpha: 0.85 });
    } else if (rug.motifStyle === "beach") {
      for (const offset of [-10, 10]) {
        rg.moveTo(cx - 32, cy + offset + 12).lineTo(cx, cy + offset)
          .lineTo(cx + 32, cy + offset - 12)
          .stroke({ width: 3, color: 0xfff1e6, alpha: 0.82, cap: "round" });
      }
      rg.ellipse(cx, cy, 12, 6).fill({ color: rug.accentTint, alpha: 0.88 });
    } else {
      rg.moveTo(cx - 34, cy + 17).lineTo(cx + 34, cy - 17)
        .stroke({ width: 5, color: rug.borderTint, alpha: 0.42 });
      rg.moveTo(cx - 24, cy - 12).lineTo(cx + 24, cy + 12)
        .stroke({ width: 5, color: rug.accentTint, alpha: 0.56 });
      rg.poly([cx, cy - 8, cx + 16, cy, cx, cy + 8, cx - 16, cy], true)
        .fill({ color: 0xffdfb5, alpha: 0.85 });
    }
    const bg = this.bannerGraphics;
    bg.clear();
    const ropeStroke = { width: 2, color: 0x6b4c35, alpha: 0.85, cap: "round" as const };
    for (const seg of ropeSegments) {
      bg.moveTo(seg.x0, seg.y0).lineTo(seg.x1, seg.y1).stroke(ropeStroke);
    }
    for (const flag of pennants) {
      bg.poly([
        flag.baseA[0], flag.baseA[1], flag.baseB[0], flag.baseB[1], flag.tip[0], flag.tip[1],
      ], true).fill({ color: flag.tint, alpha: 0.92 })
        .stroke({ width: 1.5, color: 0x47321f, alpha: 0.72 });
      const mx = (flag.baseA[0] + flag.baseB[0] + flag.tip[0]) / 3;
      const my = (flag.baseA[1] + flag.baseB[1] + flag.tip[1]) / 3;
      bg.circle(mx, my, 1.8).fill({ color: 0xfffaf0, alpha: 0.78 });
    }
  }

  render(state: State, reducedMotion: boolean): void {
    const decor = evaluateClubhouseDecor(state, reducedMotion);
    if (decor === null) {
      this.hideDecorLayers();
    } else {
      if (this.decorSwatch !== decor.swatch) {
        this.decorSwatch = decor.swatch;
        this.drawDecorGraphics(decor);
      }
      this.rugLayer.visible = true; this.bannerLayer.visible = true;
      for (let i = 0; i < this.fairyBulbs.length; i += 1) {
        const sprite = this.fairyBulbs[i];
        const spec = decor.fairyBulbs[i];
        if (sprite === undefined) continue;
        if (spec === undefined) { sprite.visible = false; continue; }
        sprite.visible = true; sprite.position.set(spec.x, spec.y);
        sprite.tint = spec.tint; sprite.scale.set(spec.scale); sprite.alpha = spec.alpha;
      }
    }
    const sunberryMotes = evaluateSunberryMotes(this.world, state, reducedMotion);
    for (let i = 0; i < sunberryMotes.length; i += 1) {
      const mote = sunberryMotes[i];
      if (mote === undefined) continue;
      let sprite = this.sunberryPool[i];
      if (sprite === undefined) {
        sprite = new Sprite(this.vfx.sparkle);
        sprite.anchor.set(0.5); sprite.blendMode = "add";
        sprite.label = `clubhouse:sunberry:${i}`;
        this.depthLayer.addChild(sprite);
        this.sunberryPool.push(sprite);
      }
      sprite.visible = true; sprite.position.set(mote.x, mote.y);
      sprite.zIndex = mote.zIndex; sprite.scale.set(mote.scale);
      sprite.alpha = mote.alpha; sprite.tint = mote.tint;
    }
    for (let i = sunberryMotes.length; i < this.sunberryPool.length; i += 1) {
      const sprite = this.sunberryPool[i];
      if (sprite !== undefined) sprite.visible = false;
    }
  }
}
