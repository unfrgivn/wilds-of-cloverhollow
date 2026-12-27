import type {
  Area, Direction, Npc, NpcAttention, NpcEmoteKind, NpcLifeSnapshot, NpcStoryStage,
  PartyAttention,
} from "../core";

export type NpcLifeRenderInfo = {
  stage: NpcStoryStage;
  activeToolEventId: string | null;
  npcs: {
    id: string; x: number; y: number; moving: boolean; attention: NpcAttention;
    facing: Direction; emote: NpcEmoteKind | null;
  }[];
  party: { id: string; attention: PartyAttention; emote: NpcEmoteKind | null }[];
  chatter: { npcId: string; speakerName: string; text: string; tone: string } | null;
};

/** Pins strolling NPCs and chatter anchors to home positions when Reduced Motion is active. */
export function applyReducedMotionNpcSnapshot(
  rawLife: NpcLifeSnapshot, area: Area | undefined, reducedMotion: boolean,
): NpcLifeSnapshot {
  if (!reducedMotion || area === undefined) return rawLife;
  const strollingHome = new Map<string, Npc>();
  for (const npc of area.npcs) if (npc.stroll !== undefined) strollingHome.set(npc.id, npc);
  if (strollingHome.size === 0) return rawLife;
  const npcs = rawLife.npcs.map((entry) => {
    const home = strollingHome.get(entry.id);
    if (home === undefined) return entry;
    return {
      ...entry, x: home.point.x, y: home.point.y, moving: false,
      facing: entry.attention === "idle" ? home.facing : entry.facing,
    };
  });
  const chatterHome = rawLife.chatter === null
    ? undefined : strollingHome.get(rawLife.chatter.npcId);
  const chatter = rawLife.chatter === null || chatterHome === undefined
    ? rawLife.chatter : { ...rawLife.chatter, x: chatterHome.point.x, y: chatterHome.point.y };
  return { ...rawLife, npcs, chatter };
}

/** Projects the latest NPC life snapshot into the compact render diagnostics payload. */
export function buildNpcLifeRenderInfo(snap: NpcLifeSnapshot | null): NpcLifeRenderInfo {
  return {
    stage: snap?.situation.storyStage ?? "morning",
    activeToolEventId: snap?.activeToolEventId ?? null,
    npcs: (snap?.npcs ?? []).map((e) => ({
      id: e.id, x: e.x, y: e.y, moving: e.moving,
      attention: e.attention, facing: e.facing, emote: e.emote,
    })),
    party: (snap?.party ?? []).map((e) => ({
      id: e.id, attention: e.attention, emote: e.emote,
    })),
    chatter: snap?.chatter === null || snap?.chatter === undefined ? null : {
      npcId: snap.chatter.npcId, speakerName: snap.chatter.speakerName,
      text: snap.chatter.text, tone: snap.chatter.tone,
    },
  };
}
