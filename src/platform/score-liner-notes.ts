import type { JukeboxTrack } from "../core/music";
import { scores, type InstrumentVoice } from "./scores";

export type ScoreLinerNote = {
  track: JukeboxTrack;
  bpm: number;
  bars: number;
  voices: readonly string[];
  summary: string;
};

const VOICE_LABELS: Readonly<Record<InstrumentVoice, string>> = {
  piano: "Piano",
  celesta: "Celesta",
  marimba: "Marimba",
  harp: "Harp",
  flute: "Flute",
  bass: "Bass",
  pad: "Pad",
  chip: "Chime",
  shaker: "Shaker",
  woodblock: "Woodblock",
};

const linerCache = new Map<JukeboxTrack, ScoreLinerNote>();

/** Derives and caches real tempo (BPM), bar length, and chamber voices for an OST track. */
export function scoreLinerNote(track: JukeboxTrack): ScoreLinerNote {
  const cached = linerCache.get(track);
  if (cached !== undefined) return cached;

  const score = scores[track];
  const seen = new Set<InstrumentVoice>();
  const voices: string[] = [];
  for (const part of score.tracks) {
    if (part.notes.length === 0 || seen.has(part.voice)) continue;
    seen.add(part.voice);
    voices.push(VOICE_LABELS[part.voice]);
  }
  const note: ScoreLinerNote = {
    track,
    bpm: score.bpm,
    bars: score.bars,
    voices,
    summary: `${score.bpm} BPM · ${voices.join(" · ")}`,
  };
  linerCache.set(track, note);
  return note;
}

/** Steps backward (-1) or forward (+1) through an album playlist with clean wrap-around. */
export function stepAlbumPlaylist(
  tracks: readonly JukeboxTrack[],
  current: JukeboxTrack | null,
  delta: -1 | 1,
): JukeboxTrack | null {
  if (tracks.length === 0) return null;
  const idx = current === null ? -1 : tracks.indexOf(current);
  if (idx === -1) {
    return (delta === 1 ? tracks[0] : tracks[tracks.length - 1]) ?? null;
  }
  return tracks[(idx + delta + tracks.length) % tracks.length] ?? null;
}
