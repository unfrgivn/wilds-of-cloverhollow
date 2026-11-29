import { Container, Graphics } from "pixi.js";
import type { BattleMemberVitalsView, Point } from "../core";

type StageHealthState = "ok" | "caution" | "danger" | "resting";

const PLAQUE_WIDTH = 72;
const BAR_WIDTH = 62;
const BAR_LEFT = -BAR_WIDTH / 2;
const HP_HEIGHT = 6;
const MP_HEIGHT = 4.5;
const PLAQUE_OFFSET_Y = 6;

const COLOR_INK = 0x47321f;
const COLOR_INK_ACTIVE = 0x8a5612;
const COLOR_INK_DANGER = 0xb53434;
const COLOR_PAPER = 0xfbf5e6;
const COLOR_PAPER_ACTIVE = 0xfff3c4;
const COLOR_PAPER_DANGER = 0xfff0ec;
const COLOR_PAPER_RESTING = 0xeee6ea;
const COLOR_GOLD_RING = 0xf5b82e;
const COLOR_TRACK_HP = 0xc3b297;
const COLOR_TRACK_RESTING = 0xb9adb5;
const COLOR_TRACK_MP = 0xb8c3e0;
const COLOR_HP_OK = 0x6db34c;
const COLOR_HP_CAUTION = 0xe5a232;
const COLOR_HP_DANGER = 0xe25555;
const COLOR_MP_FILL = 0x4e89e8;
const COLOR_MP_RESTING = 0x8ea4cc;

function classifyStageHealth(life: number, lifeMax: number): StageHealthState {
  const max = Math.max(0, Math.floor(lifeMax));
  const current = Math.max(0, Math.min(max, Math.floor(life)));
  if (max <= 0 || current <= 0) return "resting";
  if (current <= 1 || current / max <= 0.35) return "danger";
  if (current / max <= 0.5) return "caution";
  return "ok";
}

function hpFillColor(state: StageHealthState): number {
  switch (state) {
    case "ok":
      return COLOR_HP_OK;
    case "caution":
      return COLOR_HP_CAUTION;
    case "danger":
      return COLOR_HP_DANGER;
    case "resting":
      return COLOR_TRACK_RESTING;
  }
}

type PooledBar = {
  gfx: Graphics;
  key: string;
};

export type BattleVitalsBarsRenderParams = {
  visible: boolean;
  anchors: ReadonlyMap<string, Point>;
  partyVitals: readonly BattleMemberVitalsView[];
  tick: number;
  reducedMotion: boolean;
};

/**
 * Compact storybook HP/MP mini plaques rendered right beneath each fighting
 * team member's feet on the Pixi battle stage.
 */
export class BattlePartyVitalsBars {
  readonly root = new Container();
  private readonly pool: PooledBar[] = [];

  constructor() {
    this.root.label = "battle:party-vitals-bars";
    this.root.visible = false;
  }

  hide(): void {
    this.root.visible = false;
    for (const slot of this.pool) {
      slot.gfx.visible = false;
    }
  }

  render(params: BattleVitalsBarsRenderParams): void {
    const { visible, anchors, partyVitals, tick, reducedMotion } = params;
    if (!visible || partyVitals.length === 0) {
      this.hide();
      return;
    }
    this.root.visible = true;

    let used = 0;
    for (const member of partyVitals) {
      const anchor = anchors.get(member.id);
      if (anchor === undefined) continue;

      let slot = this.pool[used];
      if (slot === undefined) {
        const gfx = new Graphics();
        gfx.label = `battle:vitals:${used}`;
        this.root.addChild(gfx);
        slot = { gfx, key: "" };
        this.pool.push(slot);
      }
      used += 1;

      const healthState = member.resting
        ? "resting"
        : classifyStageHealth(member.life, member.lifeMax);
      const showMp = member.magicMax > 0;
      const pulsePhase =
        healthState === "danger" && !reducedMotion ? 0.5 + 0.5 * Math.sin(tick * 0.16) : 0.5;
      const pulseBucket =
        healthState === "danger" && !reducedMotion ? Math.round(pulsePhase * 12) : 0;
      const key =
        `${member.life}/${member.lifeMax}|${member.magic}/${member.magicMax}|` +
        `${member.active ? 1 : 0}|${healthState}|${showMp ? 1 : 0}|${pulseBucket}`;

      slot.gfx.visible = true;
      slot.gfx.position.set(anchor.x, anchor.y + PLAQUE_OFFSET_Y);
      const scalePulse =
        healthState === "danger" && !reducedMotion ? 1 + 0.035 * Math.sin(tick * 0.16) : 1;
      slot.gfx.scale.set(scalePulse);

      if (slot.key !== key) {
        slot.key = key;
        this.drawPlaque(slot.gfx, member, healthState, showMp, pulsePhase);
      }
    }

    for (let i = used; i < this.pool.length; i += 1) {
      const slot = this.pool[i];
      if (slot !== undefined) slot.gfx.visible = false;
    }
  }

  private drawPlaque(
    gfx: Graphics,
    member: BattleMemberVitalsView,
    healthState: StageHealthState,
    showMp: boolean,
    pulsePhase: number,
  ): void {
    gfx.clear();
    const plaqueH = showMp ? 17.5 : 12;
    const halfW = PLAQUE_WIDTH / 2;

    // Soft danger halo or active-turn warm golden frame glow.
    if (healthState === "danger") {
      const glowAlpha = 0.24 + 0.24 * pulsePhase;
      gfx.roundRect(-halfW - 3, -3, PLAQUE_WIDTH + 6, plaqueH + 6, 8)
        .fill({ color: COLOR_HP_DANGER, alpha: glowAlpha });
    } else if (member.active) {
      gfx.roundRect(-halfW - 2.5, -2.5, PLAQUE_WIDTH + 5, plaqueH + 5, 7.5)
        .fill({ color: COLOR_GOLD_RING, alpha: 0.92 });
    }

    // Outer storybook ink rim + paper interior.
    const inkColor =
      healthState === "danger"
        ? COLOR_INK_DANGER
        : member.active
          ? COLOR_INK_ACTIVE
          : COLOR_INK;
    const paperColor =
      healthState === "danger"
        ? COLOR_PAPER_DANGER
        : healthState === "resting"
          ? COLOR_PAPER_RESTING
          : member.active
            ? COLOR_PAPER_ACTIVE
            : COLOR_PAPER;

    gfx.roundRect(-halfW, 0, PLAQUE_WIDTH, plaqueH, 5.5).fill({ color: inkColor });
    gfx.roundRect(-halfW + 1.5, 1.5, PLAQUE_WIDTH - 3, plaqueH - 3, 4.2)
      .fill({ color: paperColor });

    // HP bar (top row).
    const hpY = 3.5;
    const hpTrack = healthState === "resting" ? COLOR_TRACK_RESTING : COLOR_TRACK_HP;
    gfx.roundRect(BAR_LEFT, hpY, BAR_WIDTH, HP_HEIGHT, 2.5).fill({ color: hpTrack });
    const hpRatio = member.lifeMax > 0 ? Math.max(0, Math.min(1, member.life / member.lifeMax)) : 0;
    const hpFillW =
      healthState === "resting" ? 0 : Math.max(hpRatio > 0 ? 4 : 0, BAR_WIDTH * hpRatio);
    if (hpFillW > 0) {
      gfx.roundRect(BAR_LEFT, hpY, hpFillW, HP_HEIGHT, 2.5)
        .fill({ color: hpFillColor(healthState) });
      gfx.roundRect(BAR_LEFT + 1, hpY + 0.7, Math.max(0, hpFillW - 2), 1.4, 1)
        .fill({ color: 0xffffff, alpha: 0.3 });
    }

    // MP bar (bottom row, when actor has MP).
    if (showMp) {
      const mpY = hpY + HP_HEIGHT + 2;
      gfx.roundRect(BAR_LEFT, mpY, BAR_WIDTH, MP_HEIGHT, 1.75).fill({ color: COLOR_TRACK_MP });
      const mpRatio =
        member.magicMax > 0 ? Math.max(0, Math.min(1, member.magic / member.magicMax)) : 0;
      const mpFillW = mpRatio > 0 ? Math.max(3.5, BAR_WIDTH * mpRatio) : 0;
      if (mpFillW > 0) {
        gfx.roundRect(BAR_LEFT, mpY, mpFillW, MP_HEIGHT, 1.75)
          .fill({ color: healthState === "resting" ? COLOR_MP_RESTING : COLOR_MP_FILL });
      }
    }

    // Small vivid warning dot on top-right corner when in danger.
    if (healthState === "danger") {
      const dotX = halfW - 1;
      const dotY = 1;
      gfx.circle(dotX, dotY, 4.5).fill({ color: 0xfffdf7 });
      gfx.circle(dotX, dotY, 3.4).fill({ color: COLOR_HP_DANGER });
      gfx.circle(dotX, dotY, 1.1).fill({ color: 0xfffdf7 });
    }
  }
}
