import type { AudioRecipe } from "./audio-recipes";
import { createReverbImpulse, scheduleInstrumentNote } from "./music-synth";
import type { InstrumentVoice } from "./scores-helpers";
import {
  STINGER_ARRANGEMENTS,
  STINGER_IDS,
  type StingerArrangement,
  type StingerId,
  type StingerNote,
} from "./scores-stingers";

export {
  STINGER_ARRANGEMENTS,
  STINGER_IDS,
  type StingerArrangement,
  type StingerId,
  type StingerNote,
};

const reverbCache = new WeakMap<AudioContext, AudioBuffer>();

function cachedReverb(audio: AudioContext): AudioBuffer {
  let impulse = reverbCache.get(audio);
  if (impulse === undefined) {
    impulse = createReverbImpulse(audio);
    reverbCache.set(audio, impulse);
  }
  return impulse;
}

export function stingerDuration(id: StingerId): number {
  return STINGER_ARRANGEMENTS[id].durationSec;
}

export type StingerAlbumMeta = {
  id: StingerId;
  number: number;
  title: string;
  scene: string;
  mood: string;
  instruments: string;
  durationSec: number;
  accent: string;
};

const VOICE_ORDER: readonly InstrumentVoice[] = [
  "harp", "celesta", "flute", "piano", "marimba", "woodblock", "bass", "pad", "chip", "shaker",
];

const VOICE_LABELS: Readonly<Record<InstrumentVoice, string>> = {
  piano: "Piano", celesta: "Celesta", marimba: "Marimba", harp: "Harp", flute: "Flute",
  bass: "Bass", pad: "Pad", chip: "Chime", shaker: "Shaker", woodblock: "Woodblock",
};

/** Returns a concise human-readable list of chamber voices featured in a cutscene stinger. */
export function stingerInstrumentLabel(id: StingerId): string {
  const used = new Set<InstrumentVoice>();
  for (const note of STINGER_ARRANGEMENTS[id].notes) used.add(note.voice);
  return VOICE_ORDER.filter((voice) => used.has(voice))
    .map((voice) => VOICE_LABELS[voice])
    .join(" · ");
}

function makeAlbumMeta(
  id: StingerId, number: number, title: string, scene: string, mood: string, accent: string,
): StingerAlbumMeta {
  return {
    id, number, title, scene, mood, accent,
    instruments: stingerInstrumentLabel(id),
    durationSec: stingerDuration(id),
  };
}

/** Exhaustive, §1.2 spoiler-free liner notes for all 5 dramatic cutscene musical stingers. */
export const STINGER_ALBUM: readonly StingerAlbumMeta[] = [
  makeAlbumMeta(
    "stinger-dawn", 1, "Morning Bell Chime", "Dawn Wakeup",
    "Sunlit F-major sunrise harp & music-box arpeggio", "#f4c96b",
  ),
  makeAlbumMeta(
    "stinger-hood", 2, "Purple Shadow Sting", "Purple Hood",
    "Hushed D-minor celesta & flute mystery motif", "#9f84d6",
  ),
  makeAlbumMeta(
    "stinger-party-join", 3, "Friends Together!", "Party Reunion",
    "Joyful G-major harp & flute companionship fanfare", "#72c49b",
  ),
  makeAlbumMeta(
    "stinger-seal-open", 4, "Forest Seal Awakens", "Enchanted Forest",
    "Shimmering three-tool harmonic triad bloom", "#7ecce6",
  ),
  makeAlbumMeta(
    "stinger-milo-reveal", 5, "Behind the Hood", "Story Finale",
    "Bittersweet-to-warm climax chamber flourish", "#f29ab8",
  ),
];

export type StingerAuditionHandler = (id: StingerId) => boolean;

let stingerAuditionHandler: StingerAuditionHandler | null = null;

/** Registers (or clears with `null`) the live Web Audio audition bridge for cutscene stingers. */
export function registerStingerAudition(handler: StingerAuditionHandler | null): void {
  stingerAuditionHandler = handler;
}

/** Plays a cutscene stinger live through the registered Web Audio handler, or returns `false`. */
export function auditionStinger(id: StingerId): boolean {
  return stingerAuditionHandler !== null ? stingerAuditionHandler(id) : false;
}

export const stingerCueRecipes: Readonly<Record<StingerId, AudioRecipe>> = {
  "stinger-dawn": [
    { wave: "triangle", frequency: 349.23, offset: 0, duration: 0.65, gain: 0.068, attack: 0.012 },
    { wave: "sine", frequency: 440, offset: 0.18, duration: 0.62, gain: 0.072, attack: 0.008 },
    { wave: "sine", frequency: 523.25, offset: 0.38, duration: 0.68, gain: 0.076, attack: 0.008 },
    { wave: "sine", frequency: 698.46, offset: 0.62, duration: 0.85, gain: 0.082, attack: 0.008 },
    { wave: "sine", frequency: 880, offset: 0.92, duration: 0.93, gain: 0.074, attack: 0.01 },
  ],
  "stinger-hood": [
    {
      wave: "triangle", frequency: 293.66, offset: 0, duration: 0.24, gain: 0.075, attack: 0.004,
    },
    {
      wave: "triangle", frequency: 349.23, offset: 0.18, duration: 0.24, gain: 0.072, attack: 0.004,
    },
    {
      wave: "triangle", frequency: 440, offset: 0.36, duration: 0.26, gain: 0.078, attack: 0.004,
    },
    {
      wave: "triangle", frequency: 466.16, offset: 0.54, duration: 0.32, gain: 0.08, attack: 0.005,
    },
    { wave: "sine", frequency: 880, offset: 0.7, duration: 0.42, gain: 0.068, attack: 0.006 },
    { wave: "sine", frequency: 1174.66, offset: 0.88, duration: 0.67, gain: 0.072, attack: 0.006 },
  ],
  "stinger-party-join": [
    {
      wave: "triangle", frequency: 523.25, offset: 0, duration: 0.16, gain: 0.082, attack: 0.004,
    },
    {
      wave: "triangle", frequency: 659.25, offset: 0.13, duration: 0.16, gain: 0.084, attack: 0.004,
    },
    {
      wave: "triangle", frequency: 783.99, offset: 0.26, duration: 0.22, gain: 0.088, attack: 0.004,
    },
    {
      wave: "triangle", frequency: 523.25, offset: 0.42, duration: 0.55, gain: 0.086, attack: 0.006,
    },
    { wave: "sine", frequency: 587.33, offset: 0.74, duration: 0.28, gain: 0.08, attack: 0.005 },
    { wave: "sine", frequency: 659.25, offset: 0.96, duration: 0.32, gain: 0.084, attack: 0.005 },
    {
      wave: "triangle", frequency: 783.99, offset: 1.18, duration: 0.92, gain: 0.092, attack: 0.006,
    },
    { wave: "sine", frequency: 1046.5, offset: 1.25, duration: 0.9, gain: 0.076, attack: 0.008 },
  ],
  "stinger-seal-open": [
    { wave: "triangle", frequency: 349.23, offset: 0, duration: 0.95, gain: 0.07, attack: 0.014 },
    { wave: "sine", frequency: 440, offset: 0.24, duration: 0.9, gain: 0.074, attack: 0.012 },
    { wave: "sine", frequency: 493.88, offset: 0.48, duration: 0.92, gain: 0.076, attack: 0.012 },
    { wave: "sine", frequency: 698.46, offset: 0.86, duration: 0.95, gain: 0.082, attack: 0.01 },
    { wave: "sine", frequency: 1046.5, offset: 1.38, duration: 1.17, gain: 0.08, attack: 0.014 },
  ],
  "stinger-milo-reveal": [
    { wave: "triangle", frequency: 261.63, offset: 0, duration: 0.9, gain: 0.072, attack: 0.016 },
    { wave: "sine", frequency: 311.13, offset: 0.28, duration: 0.85, gain: 0.07, attack: 0.014 },
    {
      wave: "triangle", frequency: 293.66, offset: 0.78, duration: 0.7, gain: 0.072, attack: 0.014,
    },
    {
      wave: "triangle", frequency: 311.13, offset: 1.28, duration: 1.25, gain: 0.08, attack: 0.016,
    },
    { wave: "sine", frequency: 466.16, offset: 1.48, duration: 1.05, gain: 0.074, attack: 0.014 },
    { wave: "sine", frequency: 622.25, offset: 1.72, duration: 0.93, gain: 0.076, attack: 0.014 },
  ],
};

/** Plays a lush multi-voice dramatic musical stinger through a warm filter & stereo reverb bus. */
export function playStinger(
  audio: AudioContext,
  destination: AudioNode,
  getNoiseBuffer: (context: AudioContext) => AudioBuffer,
  id: StingerId,
  now = audio.currentTime,
): void {
  const arrangement = STINGER_ARRANGEMENTS[id];
  const bus: AudioNode =
    typeof audio.createBiquadFilter === "function"
      ? (() => {
          const filter = audio.createBiquadFilter();
          filter.type = "lowpass";
          filter.Q.setValueAtTime(arrangement.filterQ, now);
          filter.frequency.setValueAtTime(arrangement.filterStartHz, now);
          filter.frequency.exponentialRampToValueAtTime(
            arrangement.filterEndHz,
            now + arrangement.durationSec,
          );
          return filter;
        })()
      : audio.createGain();

  const dry = audio.createGain();
  dry.gain.setValueAtTime(1 - arrangement.reverbMix * 0.35, now);
  bus.connect(dry).connect(destination);

  const cleanupNodes: AudioNode[] = [bus, dry];
  if (typeof audio.createConvolver === "function") {
    const convolver = audio.createConvolver();
    convolver.buffer = cachedReverb(audio);
    const wet = audio.createGain();
    wet.gain.setValueAtTime(arrangement.reverbMix, now);
    bus.connect(convolver).connect(wet).connect(destination);
    cleanupNodes.push(convolver, wet);
  }

  const supportsPan = typeof audio.createStereoPanner === "function";
  const getNoise = (): AudioBuffer => getNoiseBuffer(audio);
  for (const note of arrangement.notes) {
    let target: AudioNode = bus;
    if (supportsPan && note.pan !== undefined && note.pan !== 0) {
      const panner = audio.createStereoPanner();
      panner.pan.setValueAtTime(note.pan, now + note.offsetSec);
      panner.connect(bus);
      cleanupNodes.push(panner);
      target = panner;
    }
    scheduleInstrumentNote(
      audio,
      target,
      {
        voice: note.voice,
        gain: note.gain,
        midi: note.midi,
        durationSteps: 1,
        velocity: note.velocity,
      },
      now + note.offsetSec,
      note.durationSec,
      getNoise,
    );
  }

  setTimeout(() => {
    for (const node of cleanupNodes) node.disconnect();
  }, Math.ceil((arrangement.durationSec + 1.2) * 1000));
}
