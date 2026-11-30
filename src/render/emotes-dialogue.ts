import {
  effectiveAreaNpcs, npcLivePoint, npcVisible,
  type Area, type NpcEmoteKind, type NpcLifeSnapshot,
  type PresentCritter, type State, type World,
} from "../core";
import { interpolatePoint } from "./camera";
import { computeNpcOverworldHeight } from "./overworld-render";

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
