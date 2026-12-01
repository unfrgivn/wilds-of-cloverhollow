import "./journal-jukebox-visualizer.css";
import { element, setAttribute, setText } from "./dom";
import { trackTitles, type JukeboxTrack } from "../core/music";
import { scoreLinerNote } from "../platform/score-liner-notes";

export const JUKEBOX_VIZ_BAR_COUNT = 9;

export type JukeboxVizProfile = {
  active: boolean; bpm: number; beatMs: number; heights: readonly number[];
};

export type JukeboxNowEnhancer = {
  sync: (activeTrack: JukeboxTrack | null, homeRecord: JukeboxTrack | null) => void;
  jumpBtn: HTMLButtonElement;
};

const RESTING_HEIGHTS: readonly number[] = [24, 34, 48, 62, 74, 60, 46, 34, 24];
const ARCH_WEIGHTS: readonly number[] = [0.32, 0.56, 0.78, 0.92, 1, 0.88, 0.74, 0.52, 0.34];
const IDLE_LINER_SUMMARY = "40 original Cloverhollow themes — select any track to listen";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hashTrackId(track: string): number {
  let hash = 2166136261;
  for (let i = 0; i < track.length; i += 1) {
    hash = Math.imul(hash ^ track.charCodeAt(i), 16777619) >>> 0;
  }
  return hash;
}

/** Converts a track's BPM (clamped to [48, 220]) into its exact single-beat duration in ms. */
export function jukeboxBeatDurationMs(bpm: number): number {
  const safe = Number.isFinite(bpm) ? bpm : 96;
  return Math.round(60_000 / clamp(safe, 48, 220));
}

/** Computes a deterministic 9-bar waveform arch shaped by each OST track's BPM and voice count. */
export function jukeboxVizProfile(track: JukeboxTrack | null): JukeboxVizProfile {
  if (track === null) return { active: false, bpm: 0, beatMs: 0, heights: RESTING_HEIGHTS };
  const note = scoreLinerNote(track);
  const beatMs = jukeboxBeatDurationMs(note.bpm);
  const energy = clamp((note.bpm - 68) / 86, 0, 1);
  const richness = clamp((note.voices.length - 2) / 5, 0, 1);
  const base = 24 + energy * 8;
  const span = 34 + energy * 24 + richness * 8;
  const seed = hashTrackId(track);
  const heights: number[] = [];
  for (let i = 0; i < JUKEBOX_VIZ_BAR_COUNT; i += 1) {
    const weight = ARCH_WEIGHTS[i] ?? 0.5;
    const ripple = (((seed >>> (i * 2)) & 3) - 1.5) * 4;
    heights.push(clamp(Math.round(base + weight * span + ripple), 28, 96));
  }
  return { active: true, bpm: note.bpm, beatMs, heights };
}

/** Mounts the BPM-synced 9-bar visualizer, tempo/meter readout, and Room Record jump chip. */
export function createJukeboxNowEnhancer(
  nowBox: HTMLElement,
  onJumpHomeRecord: (track: JukeboxTrack) => void,
): JukeboxNowEnhancer {
  const studio = element("div", "journal-jukebox-studio", nowBox);
  const viz = element("span", "journal-jukebox-viz", studio);
  setAttribute(viz, "aria-hidden", "true");
  setAttribute(viz, "data-bpm", "0");
  setAttribute(viz, "data-active", "false");

  const bars: HTMLSpanElement[] = [];
  for (let i = 0; i < JUKEBOX_VIZ_BAR_COUNT; i += 1) {
    const bar = element("span", "journal-jukebox-viz-bar", viz);
    bar.style.setProperty("--bar-h", `${RESTING_HEIGHTS[i] ?? 48}%`);
    bars.push(bar);
  }
  const tempo = element("span", "journal-jukebox-tempo", studio);
  setAttribute(tempo, "role", "status"); setAttribute(tempo, "aria-live", "polite");
  setAttribute(tempo, "aria-atomic", "true");
  setAttribute(tempo, "title", IDLE_LINER_SUMMARY);
  setAttribute(tempo, "aria-label", IDLE_LINER_SUMMARY);
  const bpmBadge = element("span", "journal-jukebox-bpm", tempo);
  bpmBadge.textContent = "40 Tracks";
  const meterText = element("span", "journal-jukebox-meter", tempo);
  meterText.textContent = "Select any theme to listen";
  const jumpBtn = element("button", "journal-jukebox-room-jump", studio);
  jumpBtn.type = "button"; jumpBtn.hidden = true;

  let pinnedHomeRecord: JukeboxTrack | null = null;
  jumpBtn.addEventListener("click", () => {
    if (pinnedHomeRecord !== null) onJumpHomeRecord(pinnedHomeRecord);
  });

  const sync = (activeTrack: JukeboxTrack | null, homeRecord: JukeboxTrack | null): void => {
    pinnedHomeRecord = homeRecord;
    const profile = jukeboxVizProfile(activeTrack);
    setAttribute(viz, "data-bpm", String(profile.bpm));
    setAttribute(viz, "data-active", String(profile.active));
    viz.style.setProperty("--jukebox-beat-ms", `${profile.beatMs > 0 ? profile.beatMs : 550}ms`);
    for (let i = 0; i < bars.length; i += 1) {
      const bar = bars[i];
      if (bar === undefined) continue;
      bar.style.setProperty("--bar-h", `${profile.heights[i] ?? 48}%`);
      const delay = profile.beatMs > 0
        ? -Math.round((i / JUKEBOX_VIZ_BAR_COUNT) * profile.beatMs) : 0;
      bar.style.setProperty("--bar-delay", `${delay}ms`);
    }
    if (activeTrack !== null) {
      const note = scoreLinerNote(activeTrack);
      const linerSummary =
        `Playing at ${note.bpm} BPM (${note.bars}-bar loop): ${note.voices.join(", ")}`;
      setText(bpmBadge, `${note.bpm} BPM`);
      setText(meterText, `${note.bars} Bars · ${note.voices.join(" · ")}`);
      setAttribute(tempo, "title", linerSummary); setAttribute(tempo, "aria-label", linerSummary);
    } else {
      setText(bpmBadge, "40 Tracks"); setText(meterText, "Select any theme to listen");
      setAttribute(tempo, "title", IDLE_LINER_SUMMARY);
      setAttribute(tempo, "aria-label", IDLE_LINER_SUMMARY);
    }
    if (homeRecord === null) {
      jumpBtn.hidden = true; jumpBtn.classList.remove("is-current");
    } else {
      const title = trackTitles[homeRecord];
      const jumpLabel = `Play pinned room record: ${title} (R)`;
      jumpBtn.hidden = false;
      setText(jumpBtn, `♪ Room: ${title}`);
      setAttribute(jumpBtn, "aria-label", jumpLabel);
      setAttribute(jumpBtn, "title", jumpLabel);
      jumpBtn.classList.toggle("is-current", activeTrack === homeRecord);
    }
  };
  return { sync, jumpBtn };
}
