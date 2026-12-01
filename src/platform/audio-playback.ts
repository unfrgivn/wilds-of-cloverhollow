import type { AudioRecipe, AudioSegment } from "./audio-recipes";
import { createReverbImpulse } from "./music-synth";

export { createReverbImpulse };
export {
  ambientChatterSegments,
  extractBlipChar,
  resolveCueRecipe,
  scaleChoiceRecipe,
  scaleRecipePitch,
  voiceBlipSegments,
} from "./audio-cue-recipes-pitch";

export type AudioOutputGraph = {
  master: GainNode;
  musicOutput: GainNode;
  ambienceOutput: GainNode;
};

/** Generates a shared quarter-second mono white-noise buffer for filtered noise cues. */
export function createNoiseBuffer(audio: AudioContext): AudioBuffer {
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate / 4), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.random() * 2 - 1;
  }
  return buffer;
}

/** Builds the shared dynamics compressor, SFX master, dry/wet music bus, and ambience bus. */
export function createAudioOutputGraph(
  audio: AudioContext,
  masterGain: number,
): AudioOutputGraph {
  const compressor = audio.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.15;
  compressor.connect(audio.destination);

  const master = audio.createGain();
  master.gain.value = masterGain;
  master.connect(compressor);

  const musicOutput = audio.createGain();
  musicOutput.gain.value = 1;
  const musicDry = audio.createGain();
  musicDry.gain.value = 0.85;
  musicOutput.connect(musicDry).connect(compressor);
  if (typeof audio.createConvolver === "function") {
    const convolver = audio.createConvolver();
    convolver.buffer = createReverbImpulse(audio);
    const musicWet = audio.createGain();
    musicWet.gain.value = 0.22;
    musicOutput.connect(convolver).connect(musicWet).connect(compressor);
  }

  const ambienceOutput = audio.createGain();
  ambienceOutput.gain.value = 1;
  ambienceOutput.connect(compressor);

  return { master, musicOutput, ambienceOutput };
}

/** Schedules a single gain-enveloped oscillator or lowpass noise segment onto `destination`. */
export function playSegment(
  audio: AudioContext,
  destination: AudioNode,
  getNoiseBuffer: (context: AudioContext) => AudioBuffer,
  segment: AudioSegment,
  start: number,
): void {
  const gain = audio.createGain();
  const end = start + segment.duration;
  const attack = Math.min(segment.attack ?? 0.006, segment.duration * 0.4);
  gain.gain.setValueAtTime(0.001, start);
  if (segment.attack !== undefined) {
    gain.gain.linearRampToValueAtTime(segment.gain, start + attack);
  } else {
    gain.gain.exponentialRampToValueAtTime(segment.gain, start + attack);
  }
  gain.gain.exponentialRampToValueAtTime(0.001, end);

  if (segment.wave === "noise") {
    const source = audio.createBufferSource();
    source.buffer = getNoiseBuffer(audio);
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = segment.lowpass;
    source.connect(filter).connect(gain).connect(destination);
    source.start(start);
    source.stop(end);
    return;
  }

  const oscillator = audio.createOscillator();
  oscillator.type = segment.wave;
  // Square blips get a hair of pitch wobble so text doesn't sound like a dial tone.
  const jitter = segment.wave === "square" ? (Math.random() - 0.5) * 18 : 0;
  oscillator.frequency.setValueAtTime(segment.frequency + jitter, start);
  if (segment.endFrequency !== undefined) {
    oscillator.frequency.linearRampToValueAtTime(segment.endFrequency, end);
  }
  if (segment.vibrato !== undefined) {
    const vibrato = audio.createOscillator();
    const depth = audio.createGain();
    vibrato.frequency.value = segment.vibrato.rate;
    depth.gain.value = segment.vibrato.depth;
    vibrato.connect(depth).connect(oscillator.frequency);
    vibrato.start(start);
    vibrato.stop(end);
  }
  oscillator.connect(gain).connect(destination);
  oscillator.start(start);
  oscillator.stop(end);
}

/** Schedules every segment in an audio recipe relative to `now` (default `audio.currentTime`). */
export function scheduleRecipe(
  audio: AudioContext,
  destination: AudioNode,
  getNoiseBuffer: (context: AudioContext) => AudioBuffer,
  recipe: AudioRecipe,
  now = audio.currentTime,
): void {
  recipe.forEach((segment) => {
    playSegment(audio, destination, getNoiseBuffer, segment, now + segment.offset);
  });
}
