import {
  buildBestiarySummary, creditEntries, creditsSummary, currentMemberVitals, journalBadges,
  levelForXp, maxMemberVitals, memberSkillsInfo, statsForCommand, type State, type World,
} from "../core";
import type { JournalEncoreSummary } from "../core/encore";
import { evaluateMeritRibbons } from "../core/ribbons";
import type { MinigameRecords } from "../platform/minigame-records";
import type { AtlasFrame, AtlasImage } from "../ui/atlas";
import { DEFAULT_ENDING_POSTCARD, type CreditsView } from "../ui/credits";
import type { JournalView } from "../ui/journal";
import type { JournalBestiaryRenderView } from "../ui/journal-bestiary";
import type { BestiaryEncoreRecord } from "../ui/journal-bestiary-detail";
import { cropPortraitFrame, expressionPortraitSource } from "../ui/portraits";

export type StickerPrizeArt = {
  stickerArt: (critterId: string, frameName: string) => AtlasImage | null;
  prizeArt: (frameName: string) => AtlasImage | null;
};

export type JournalArt = StickerPrizeArt & {
  fishArt: (frameName: string) => AtlasImage | null;
  badgeArt?: (frameName: string) => AtlasImage | null;
};

export type AtlasFrameResolver = {
  atlasFrame: (file: string, frameName: string) => AtlasImage | null;
};

/**
 * Tightly crops small animal party frames (`<= 280x280`, where the figure sits in the lower half)
 * so they fill Credits cards at the same scale as larger character and critter frames.
 */
export function cropCreditFrame(frame: AtlasFrame): AtlasFrame {
  if (frame.w > 280 || frame.h > 280) return frame;
  const w = Math.max(1, Math.min(frame.w, Math.round(frame.w * 0.64)));
  const h = Math.max(1, Math.min(frame.h, Math.round(frame.h * 0.58)));
  const x = Math.max(
    frame.x,
    Math.min(frame.x + frame.w - w, Math.round(frame.x + frame.w * 0.18)),
  );
  const y = Math.max(
    frame.y,
    Math.min(frame.y + frame.h - h, Math.round(frame.y + frame.h * 0.4)),
  );
  return { x, y, w, h };
}

export function buildBadgesView(
  world: World, state: State, art: JournalArt,
): JournalView["badges"] {
  const view = journalBadges(world, state);
  return {
    ...view,
    coins: state.coins,
    entries: view.entries.map((entry) => ({
      ...entry,
      image: art.badgeArt?.(entry.frame) ?? null,
    })),
  };
}

export function buildBestiaryView(
  world: World, state: State, art: JournalArt,
  equippedBadgeIds: readonly string[], encoreSummary?: JournalEncoreSummary,
): JournalBestiaryRenderView {
  const summary = buildBestiarySummary(world, state);
  const encoreByCritter: Record<string, BestiaryEncoreRecord> = {};
  for (const item of encoreSummary?.entries ?? []) {
    encoreByCritter[item.id] = { won: item.won, bestStars: item.stars };
  }
  return {
    ...summary,
    equippedBadgeIds,
    encoreUnlocked: encoreSummary?.unlocked === true,
    encoreByCritter,
    entries: summary.entries.map((entry) => ({
      ...entry,
      image: entry.calmed ? art.stickerArt(entry.critterId, entry.frame) : null,
    })),
  };
}

export function buildJournalMembers(
  world: World, state: State,
): NonNullable<JournalView["members"]> {
  const faeLevel = levelForXp(world.levels, state.xp);
  return [
    {
      id: "fae",
      name: "Fae",
      level: faeLevel,
      xp: state.xp,
      startXp: world.levels.thresholds[faeLevel - 1] ?? 0,
      nextXp: world.levels.thresholds[faeLevel] ?? state.xp,
      stats: statsForCommand(world.levels, "soothe", faeLevel),
      vitals: {
        ...currentMemberVitals(world, state, "fae"),
        ...maxMemberVitals(world, state, "fae"),
      },
      friend: false,
      skills: memberSkillsInfo(world, "fae", faeLevel),
    },
    ...state.party.map((member) => {
      const party = world.party[member.id];
      const level = levelForXp(world.levels, member.xp);
      const isFighter = party?.command !== undefined && party.command !== null;
      return {
        id: member.id,
        name: party?.name ?? member.id,
        level,
        xp: member.xp,
        startXp: world.levels.thresholds[level - 1] ?? 0,
        nextXp: world.levels.thresholds[level] ?? member.xp,
        stats: statsForCommand(world.levels, party?.command?.id ?? "soothe", level),
        ...(isFighter
          ? {
              vitals: {
                ...currentMemberVitals(world, state, member.id),
                ...maxMemberVitals(world, state, member.id),
              },
              skills: memberSkillsInfo(world, member.id, level),
            }
          : {}),
        friend: true,
      };
    }),
  ];
}

function normalizeCreditPortraitName(name: string): string {
  const trimmed = name.trim();
  const lower = trimmed.toLowerCase();
  if (lower === "hooded kid") return "milo";
  if (lower.startsWith("calm ")) return trimmed.slice(5).trim();
  if (lower.startsWith("fizzy ")) return trimmed.slice(6).trim();
  return trimmed;
}

/**
 * Resolves a hand-painted `"happy"` watercolor bust portrait for cast members
 * in Ending Credits, falling back cleanly to the entry's cropped sticker/sprite
 * art for wild critters or when portrait atlases are unavailable.
 */
export function resolveCreditPortrait(
  entry: { name: string; image: { atlas: string; frame: string } },
  art: AtlasFrameResolver,
): AtlasImage | null {
  const source = expressionPortraitSource(normalizeCreditPortraitName(entry.name), "happy");
  if (source !== null) {
    const portrait = art.atlasFrame(source.atlas, source.frame);
    if (portrait !== null) {
      return { ...portrait, frame: cropPortraitFrame(portrait.frame, "bust") };
    }
  }
  const fallback = art.atlasFrame(entry.image.atlas, entry.image.frame);
  return fallback === null ? null : { ...fallback, frame: cropCreditFrame(fallback.frame) };
}

/** Projects the credits finale state and cropped character frames onto CreditsView. */
export function buildCreditsView(
  world: World, state: State, art: AtlasFrameResolver, records?: MinigameRecords,
): CreditsView {
  const visible = state.finale === "credits";
  const ribbons = visible ? evaluateMeritRibbons(world, state, records) : null;
  return {
    visible,
    entries: visible
      ? creditEntries(world, state).map((entry) => ({
          ...entry,
          image: resolveCreditPortrait(entry, art),
        }))
      : [],
    summary: visible
      ? creditsSummary(world, state, {
          ribbonsEarned: ribbons?.earned,
          ribbonsTotal: ribbons?.total,
        })
      : [],
    postcard: visible ? DEFAULT_ENDING_POSTCARD : null,
  };
}
