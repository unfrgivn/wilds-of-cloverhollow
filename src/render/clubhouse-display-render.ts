import { Assets, Container, Graphics, Sprite, Spritesheet } from "pixi.js";
import { hasPlushPedestals, type Area, type State, type World } from "../core";
import { getPinnedPostcard } from "../platform/postcard-album";
import { makeShadowSprite } from "./battle-view";
import {
  evaluateBedroomDisplay, evaluateClubhouseDisplay, evaluateRoomPostcardPerch,
  type PinnedPostcardRenderInfo, type RoomDisplayPlacement,
} from "./clubhouse-display";
import { ClubhouseDisplayDecorRenderer } from "./clubhouse-display-decor";
import { ClubhouseEncoreTrophyRenderer, ENCORE_TROPHY_ASSET_PATH } from "./clubhouse-encore-render";
import { ClubhouseGardenRenderer } from "./clubhouse-garden-render";
import { ClubhousePostcardRenderer } from "./clubhouse-postcard-render";
import type { VfxTextures } from "./vfx-textures";

export { ENCORE_TROPHY_ASSET_PATH };
export const CLUBHOUSE_PRIZES_ALIAS = "clubhouse-prizes";

type PrizeEntry = { container: Container; shadow: Sprite; pedestal: Graphics; item: Sprite };
type KeepsakeEntry = {
  container: Container; shadow: Sprite; glow: Sprite; item: Sprite; sparkle: Sprite;
};

/** Living Clubhouse & Bedroom display items, keepsakes, decor, trophies, postcards & garden. */
export class ClubhouseDisplayRenderer {
  readonly rugLayer: Container;
  readonly bannerLayer: Container;

  private readonly prizePool: PrizeEntry[] = [];
  private readonly keepsakePool: KeepsakeEntry[] = [];
  private readonly decor: ClubhouseDisplayDecorRenderer;
  private readonly encoreTrophy: ClubhouseEncoreTrophyRenderer;
  private readonly postcard: ClubhousePostcardRenderer;
  private readonly magicalGarden: ClubhouseGardenRenderer;
  private activeDisplayCount = 0;

  constructor(
    private readonly world: World,
    private readonly vfx: VfxTextures,
    private readonly depthLayer: Container,
    onAssetReady?: () => void,
  ) {
    this.decor = new ClubhouseDisplayDecorRenderer(world, vfx, depthLayer);
    this.rugLayer = this.decor.rugLayer;
    this.bannerLayer = this.decor.bannerLayer;
    this.encoreTrophy = new ClubhouseEncoreTrophyRenderer(vfx, depthLayer);
    this.postcard = new ClubhousePostcardRenderer(depthLayer, onAssetReady);
    this.magicalGarden = new ClubhouseGardenRenderer(world, vfx, depthLayer);
  }

  get displayCount(): number {
    return this.activeDisplayCount;
  }
  get pinnedPostcard(): PinnedPostcardRenderInfo | null {
    return this.postcard.info();
  }

  hide(): void {
    for (const entry of this.prizePool) {
      entry.container.visible = false;
      entry.pedestal.visible = false;
    }
    for (const entry of this.keepsakePool) entry.container.visible = false;
    this.decor.hide();
    this.encoreTrophy.hide();
    this.postcard.hide();
    this.magicalGarden.hide();
    this.activeDisplayCount = 0;
  }

  private renderPrizePlacements(
    placements: readonly RoomDisplayPlacement[],
    labelPrefix: "clubhouse" | "bedroom",
  ): number {
    const prizeSheet = Assets.get<Spritesheet | undefined>(CLUBHOUSE_PRIZES_ALIAS);
    let prizeShown = 0;
    for (const placement of placements) {
      const texture = prizeSheet?.textures[placement.frame];
      if (texture === undefined) continue;
      let entry = this.prizePool[prizeShown];
      if (entry === undefined) {
        const container = new Container();
        const shadow = makeShadowSprite(this.vfx.contactShadow, `shadow:prize:${prizeShown}`);
        const pedestal = new Graphics();
        pedestal.label = `pedestal:prize:${prizeShown}`;
        pedestal
          .ellipse(0, -0.5, 16.5, 5.8).fill({ color: 0xd9a84e, alpha: 0.85 })
          .stroke({ width: 1.1, color: 0x47321f, alpha: 0.65 })
          .ellipse(0, -1.8, 13.5, 4.4).fill({ color: 0x994968, alpha: 0.86 })
          .ellipse(-2.5, -2.8, 6.5, 1.9).fill({ color: 0xc97b9b, alpha: 0.45 });
        pedestal.visible = false;
        const item = new Sprite();
        container.addChild(shadow, pedestal, item);
        this.depthLayer.addChild(container);
        entry = { container, shadow, pedestal, item };
        this.prizePool.push(entry);
      }
      entry.container.visible = true;
      entry.container.label = `${labelPrefix}:prize:${placement.id}`;
      entry.container.position.set(placement.x, placement.y);
      entry.container.zIndex = placement.zIndex;
      entry.shadow.position.set(0, -1);
      entry.shadow.width = 48 * (placement.scale / 0.3);
      entry.shadow.height = 16 * (placement.scale / 0.3);
      entry.shadow.alpha = 0.24;
      entry.pedestal.visible = placement.pedestal;
      if (placement.pedestal) entry.pedestal.scale.set(placement.scale / 0.24);
      entry.item.texture = texture;
      if (texture.defaultAnchor !== undefined) entry.item.anchor.copyFrom(texture.defaultAnchor);
      else entry.item.anchor.set(0.5, 0.9375);
      entry.item.position.set(0, placement.pedestal ? -3 : 0);
      entry.item.scale.set(placement.scale);
      entry.item.rotation = placement.rotation;
      prizeShown += 1;
    }
    for (let i = prizeShown; i < this.prizePool.length; i += 1) {
      const entry = this.prizePool[i];
      if (entry !== undefined) { entry.container.visible = false; entry.pedestal.visible = false; }
    }
    return prizeShown;
  }

  render(state: State, area: Area, reducedMotion: boolean): void {
    const roomVisible =
      (area.id === "clubhouse" || area.id === "bedroom") &&
      state.battle === null &&
      state.arcade === null;
    if (!roomVisible) { this.hide(); return; }
    this.postcard.update(evaluateRoomPostcardPerch(area.id, getPinnedPostcard(), reducedMotion));

    if (area.id === "bedroom") {
      this.decor.hide();
      for (const entry of this.keepsakePool) entry.container.visible = false;
      this.encoreTrophy.hide();
      this.magicalGarden.hide();
      this.activeDisplayCount = this.renderPrizePlacements(
        evaluateBedroomDisplay(this.world, state),
        "bedroom",
      );
      return;
    }

    const display = evaluateClubhouseDisplay(this.world, state);
    const pedestal = hasPlushPedestals(state);
    const prizeShown = this.renderPrizePlacements(
      display.prizes.map((placement) => ({ ...placement, pedestal })),
      "clubhouse",
    );

    let keepsakeShown = 0;
    for (const placement of display.keepsakes) {
      let entry = this.keepsakePool[keepsakeShown];
      if (entry === undefined) {
        const container = new Container();
        const shadow = makeShadowSprite(this.vfx.contactShadow, `shadow:keepsake:${keepsakeShown}`);
        const glow = new Sprite(this.vfx.softGlow);
        glow.anchor.set(0.5);
        glow.blendMode = "add";
        const item = new Sprite();
        item.anchor.set(0.5, 0.85);
        const sparkle = new Sprite(this.vfx.sparkle);
        sparkle.anchor.set(0.5);
        sparkle.blendMode = "normal";
        container.addChild(shadow, glow, item, sparkle);
        this.depthLayer.addChild(container);
        entry = { container, shadow, glow, item, sparkle };
        this.keepsakePool.push(entry);
      }
      const phase = state.tick * 0.055 + keepsakeShown * 1.4;
      const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(phase);
      entry.container.visible = true;
      entry.container.label = `clubhouse:keepsake:${placement.id}`;
      entry.container.position.set(placement.x, placement.y);
      entry.container.zIndex = placement.zIndex;
      entry.shadow.position.set(0, -1);
      entry.shadow.width = 26 * placement.scale;
      entry.shadow.height = 10 * placement.scale;
      entry.shadow.alpha = 0.22;
      entry.glow.position.set(0, -14 * placement.scale);
      entry.glow.tint = placement.sparkleTint;
      entry.glow.scale.set(0.42 * placement.scale * (0.94 + 0.12 * pulse));
      entry.glow.alpha = 0.18 + 0.1 * pulse;
      entry.item.texture = this.vfx[placement.texture];
      entry.item.scale.set(placement.scale);
      entry.item.position.set(0, 0);
      entry.sparkle.position.set(
        10 * placement.scale + (reducedMotion ? 0 : Math.sin(phase * 0.9) * 3),
        -24 * placement.scale + (reducedMotion ? 0 : Math.cos(phase * 1.1) * 2.5),
      );
      entry.sparkle.tint = placement.sparkleTint;
      entry.sparkle.scale.set(0.32 + 0.16 * pulse);
      entry.sparkle.alpha = 0.55 + 0.4 * pulse;
      keepsakeShown += 1;
    }
    for (let i = keepsakeShown; i < this.keepsakePool.length; i += 1) {
      const entry = this.keepsakePool[i];
      if (entry !== undefined) entry.container.visible = false;
    }
    this.decor.render(state, reducedMotion);
    const encoreShown = this.encoreTrophy.render(display.encoreTrophy, state.tick, reducedMotion);
    this.magicalGarden.render(state, reducedMotion);
    this.activeDisplayCount = prizeShown + keepsakeShown + encoreShown;
  }
}
