import {
  effectiveAreaNpcs,
  npcLivePoint,
  npcVisible,
  type Area,
  type NpcEmoteKind,
  type NpcLifeSnapshot,
  type Point,
  type PresentCritter,
  type State,
  type World,
} from "../core";
import { interpolatePoint } from "./camera";
import { computeNpcOverworldHeight } from "./overworld-render";

export type EmoteTextureKey =
  | "emoteQuestion"
  | "emoteExclaim"
  | "emoteNote"
  | "emoteZzz"
  | "emoteHeart"
  | "emoteSparkle"
  | "emoteWave"
  | "emoteWorry";

export type OverworldEmote = {
  texture: EmoteTextureKey;
  x: number;
  y: number;
  scale: number;
  alpha: number;
  rotation: number;
};

export type OverworldEmoteInput = {
  areaId: string;
  tick: number;
  player: Point;
  dialogueOpen: boolean;
  roamers: readonly {
    x: number;
    y: number;
    height: number;
    notice: number;
    noticeTicks: number;
    chasing: boolean;
  }[];
  calmedCritters: readonly {
    x: number;
    y: number;
    height: number;
    index: number;
  }[];
  nappingMembers: readonly {
    x: number;
    y: number;
    height: number;
    stillTicks: number;
    index: number;
  }[];
  recentTalk?: {
    x: number;
    y: number;
    height: number;
    elapsed: number;
  } | null;
  npcEmotes?: readonly {
    id: string;
    x: number;
    y: number;
    height: number;
    kind: NpcEmoteKind;
    index: number;
  }[];
  reducedMotion?: boolean;
};

const CALMED_HUM_RANGE = 185;
const NPC_EMOTE_RANGE = 360;
const NPC_WORRY_EMOTE_RANGE = 650;
const NAP_STILL_TICKS = 240;
const EXCLAIM_WINDOW_TICKS = 30;
const RECENT_TALK_TICKS = 38;

const NPC_EMOTE_TEXTURES: Record<NpcEmoteKind, EmoteTextureKey> = {
  sparkle: "emoteSparkle",
  wave: "emoteWave",
  worry: "emoteWorry",
  note: "emoteNote",
  heart: "emoteHeart",
};

export function evaluateOverworldEmotes(input: OverworldEmoteInput): OverworldEmote[] {
  if (input.areaId === "harness" || input.dialogueOpen) return [];
  const reduced = input.reducedMotion === true;
  const emotes: OverworldEmote[] = [];

  for (const roamer of input.roamers) {
    if (roamer.notice > 0 && roamer.notice < roamer.noticeTicks) {
      if (reduced) {
        emotes.push({
          texture: "emoteQuestion",
          x: roamer.x,
          y: roamer.y - roamer.height - 18,
          scale: 0.88,
          alpha: 0.94,
          rotation: 0,
        });
      } else {
        const pop = Math.min(1, roamer.notice / 8);
        const ease = pop * (2 - pop);
        const bob = Math.sin(input.tick / 9) * 2.5;
        emotes.push({
          texture: "emoteQuestion",
          x: roamer.x,
          y: roamer.y - roamer.height - 18 + bob,
          scale: 0.52 + 0.36 * ease,
          alpha: 0.94 * ease,
          rotation: 0.08 * Math.sin(input.tick / 10),
        });
      }
    } else if (
      roamer.chasing &&
      roamer.notice >= roamer.noticeTicks &&
      roamer.notice < roamer.noticeTicks + EXCLAIM_WINDOW_TICKS
    ) {
      const elapsed = roamer.notice - roamer.noticeTicks;
      const fadeOut = elapsed > EXCLAIM_WINDOW_TICKS - 7
        ? (EXCLAIM_WINDOW_TICKS - elapsed) / 7
        : 1;
      if (reduced) {
        emotes.push({
          texture: "emoteExclaim",
          x: roamer.x,
          y: roamer.y - roamer.height - 20,
          scale: 0.95,
          alpha: Math.max(0, Math.min(1, fadeOut)),
          rotation: 0,
        });
      } else {
        const scale = elapsed < 5
          ? 0.5 + (elapsed / 5) * 0.62
          : elapsed < 11
            ? 1.12 - ((elapsed - 5) / 6) * 0.17
            : 0.95;
        const bounce = elapsed < 10 ? -Math.sin((elapsed / 10) * Math.PI) * 5 : 0;
        emotes.push({
          texture: "emoteExclaim",
          x: roamer.x,
          y: roamer.y - roamer.height - 20 + bounce,
          scale,
          alpha: Math.max(0, Math.min(1, fadeOut)),
          rotation: elapsed < 10 ? Math.sin(elapsed * 0.9) * 0.09 : 0,
        });
      }
    }
  }

  for (const critter of input.calmedCritters) {
    const distance = Math.hypot(critter.x - input.player.x, critter.y - input.player.y);
    if (distance > CALMED_HUM_RANGE) continue;
    if (reduced) {
      emotes.push({
        texture: "emoteNote",
        x: critter.x,
        y: critter.y - critter.height - 20,
        scale: 0.66,
        alpha: 0.85,
        rotation: 0,
      });
    } else {
      const cycle = (((input.tick + critter.index * 29) % 90) + 90) % 90 / 90;
      const envelope = Math.sin(cycle * Math.PI);
      emotes.push({
        texture: "emoteNote",
        x: critter.x + Math.sin(cycle * Math.PI * 2) * 5,
        y: critter.y - critter.height - 14 - cycle * 18,
        scale: 0.56 + 0.16 * envelope,
        alpha: 0.9 * envelope,
        rotation: Math.sin(cycle * Math.PI * 2) * 0.14,
      });
    }
  }

  for (const member of input.nappingMembers) {
    if (member.stillTicks < NAP_STILL_TICKS) continue;
    if (reduced) {
      emotes.push({
        texture: "emoteZzz",
        x: member.x + 10,
        y: member.y - member.height - 18,
        scale: 0.66,
        alpha: 0.85,
        rotation: 0,
      });
    } else {
      const cycle = (((input.tick + member.index * 37) % 100) + 100) % 100 / 100;
      const envelope = Math.sin(cycle * Math.PI);
      emotes.push({
        texture: "emoteZzz",
        x: member.x + 10 + Math.sin(cycle * Math.PI * 2) * 6,
        y: member.y - member.height - 8 - cycle * 22,
        scale: 0.5 + 0.24 * cycle,
        alpha: 0.88 * envelope,
        rotation: -0.1 + 0.2 * cycle,
      });
    }
  }

  const talk = input.recentTalk;
  if (
    talk !== null &&
    talk !== undefined &&
    talk.elapsed >= 0 &&
    talk.elapsed < RECENT_TALK_TICKS
  ) {
    const fadeIn = Math.min(1, (talk.elapsed + 1) / 6);
    const fadeOut = Math.min(1, (RECENT_TALK_TICKS - talk.elapsed) / 12);
    if (reduced) {
      emotes.push({
        texture: "emoteHeart",
        x: talk.x,
        y: talk.y - talk.height - 18,
        scale: 0.72,
        alpha: 0.95 * fadeIn * fadeOut,
        rotation: 0,
      });
    } else {
      const progress = talk.elapsed / RECENT_TALK_TICKS;
      const pop = talk.elapsed < 8
        ? 0.56 + (talk.elapsed / 8) * 0.36
        : 0.92 - progress * 0.12;
      emotes.push({
        texture: "emoteHeart",
        x: talk.x + Math.sin(progress * Math.PI * 2) * 4,
        y: talk.y - talk.height - 14 - talk.elapsed * 0.55,
        scale: pop * 0.8,
        alpha: 0.95 * fadeIn * fadeOut,
        rotation: Math.sin(progress * Math.PI * 2) * 0.1,
      });
    }
  }

  for (const item of input.npcEmotes ?? []) {
    const distance = Math.hypot(item.x - input.player.x, item.y - input.player.y);
    const maxRange = item.kind === "worry" ? NPC_WORRY_EMOTE_RANGE : NPC_EMOTE_RANGE;
    if (distance > maxRange) continue;
    if (reduced) {
      emotes.push({
        texture: NPC_EMOTE_TEXTURES[item.kind],
        x: item.x,
        y: item.y - item.height - 16,
        scale: 0.78,
        alpha: 0.94,
        rotation: 0,
      });
    } else {
      const phase = input.tick / 14 + item.index * 1.15;
      const bob = Math.sin(phase) * 2.6;
      const pulse = 0.78 + 0.06 * Math.sin(phase * 1.3);
      const tilt = item.kind === "worry"
        ? Math.sin(input.tick * 0.45 + item.index) * 0.11
        : Math.sin(phase * 0.8) * 0.08;
      emotes.push({
        texture: NPC_EMOTE_TEXTURES[item.kind],
        x: item.x,
        y: item.y - item.height - 16 + bob,
        scale: pulse,
        alpha: 0.94,
        rotation: tilt,
      });
    }
  }

  return emotes;
}

export type DialogueEmotePartner = {
  npcId: string | null;
  x: number;
  y: number;
  height: number;
};

export type NpcEmoteEntry = {
  id: string;
  x: number;
  y: number;
  height: number;
  kind: NpcEmoteKind;
  index: number;
};

export function resolveDialoguePartner(
  world: World,
  state: State,
  area: Area,
  present: readonly PresentCritter[],
  reducedMotion: boolean,
): DialogueEmotePartner | null {
  if (state.dialogue === null) return null;
  const knot = state.dialogue.knot;
  const npc = effectiveAreaNpcs(world, state, area).find(
    (item) => item.id !== "bus-stop" && npcVisible(world, state, item) && item.knot === knot,
  );
  if (npc !== undefined) {
    const critter = npc.visibleWhenCalmed === undefined
      ? undefined
      : world.critters[npc.visibleWhenCalmed];
    const profile = world.npcProfiles[npc.id];
    const height = critter !== undefined
      ? critter.overworldHeight
      : npc.id === "oliver" || npc.id.startsWith("fairy-")
        ? 84
        : profile !== undefined
          ? (profile.adult ? 148 : 138)
          : computeNpcOverworldHeight(npc, critter);
    const live = reducedMotion && npc.stroll !== undefined ? npc.point : npcLivePoint(state, npc);
    return { npcId: npc.id, x: live.x, y: live.y, height };
  }
  const calm = present
    .filter((item) => item.mood === "calm" && item.kind.calmKnot === knot)
    .sort(
      (a, b) =>
        (a.point.x - state.player.x) ** 2 + (a.point.y - state.player.y) ** 2 -
        ((b.point.x - state.player.x) ** 2 + (b.point.y - state.player.y) ** 2),
    )[0];
  return calm === undefined
    ? null
    : { npcId: null, x: calm.point.x, y: calm.point.y, height: calm.kind.overworldHeight };
}

export function collectNpcEmoteEntries(
  world: World,
  state: State,
  area: Area,
  previousState: State | undefined,
  alpha: number,
  npcLife: NpcLifeSnapshot,
  recentTalkNpcId: string | null,
  maddieNapping: boolean,
  reducedMotion: boolean,
): NpcEmoteEntry[] {
  const activeChatterNpcId = npcLife.chatter !== null && npcLife.chatter.alpha > 0.01
    ? npcLife.chatter.npcId
    : null;
  const entries: NpcEmoteEntry[] = [];
  npcLife.npcs.forEach((entry, index) => {
    if (entry.emote === null) return;
    if (entry.id === activeChatterNpcId || entry.id === recentTalkNpcId) return;
    const height = entry.id === "oliver" || entry.id.startsWith("fairy-")
      ? 84
      : entry.adult
        ? 148
        : 138;
    const npcObj = !reducedMotion && previousState !== undefined && alpha < 1
      ? area.npcs.find((item) => item.id === entry.id && item.stroll !== undefined)
      : undefined;
    const pos = npcObj !== undefined && previousState !== undefined
      ? interpolatePoint(npcLivePoint(previousState, npcObj), entry, alpha)
      : { x: entry.x, y: entry.y };
    entries.push({ id: entry.id, x: pos.x, y: pos.y, height, kind: entry.emote, index });
  });
  npcLife.party.forEach((entry, index) => {
    if (entry.emote === null || entry.id === activeChatterNpcId) return;
    if (entry.id === "maddie" && maddieNapping) return;
    if (entry.attention !== "party-chat" && npcLife.activeToolEventId === null) return;
    const content = world.party[entry.id];
    if (content === undefined) return;
    const member = state.party.find((item) => item.id === entry.id);
    const prevMember = previousState?.party.find((item) => item.id === entry.id);
    const pos = member !== undefined && prevMember !== undefined && alpha < 1
      ? interpolatePoint(prevMember, member, alpha)
      : member ?? { x: entry.x, y: entry.y };
    entries.push({
      id: entry.id,
      x: pos.x,
      y: pos.y,
      height: content.box.height,
      kind: entry.emote,
      index: npcLife.npcs.length + index,
    });
  });
  return entries;
}
