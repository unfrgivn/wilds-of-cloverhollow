import type { InstrumentVoice } from "./scores";

export type ScheduledNote = {
  voice: InstrumentVoice;
  gain: number;
  midi: number;
  durationSteps: number;
  velocity: number;
};

export type PhraseDynamics = {
  gainScale: number;
  microDelaySec: number;
  sparkleMidi: number | null;
};

export const VOICE_PAN: Readonly<Record<InstrumentVoice, number>> = {
  bass: 0,
  pad: 0,
  chip: 0,
  flute: -0.08,
  marimba: 0.18,
  piano: -0.22,
  woodblock: 0.26,
  shaker: -0.28,
  celesta: 0.32,
  harp: -0.34,
};

const PHRASE_SPAN_STEPS = 16;
const SPARKLE_MAX_MIDI = 76;

export function hasMicroTiming(voice: InstrumentVoice): boolean {
  switch (voice) {
    case "harp":
    case "piano":
    case "marimba":
    case "celesta":
    case "flute":
      return true;
    case "bass":
    case "woodblock":
    case "shaker":
    case "chip":
    case "pad":
      return false;
  }
}

export function phraseDynamics(
  step: number,
  totalSteps: number,
  loopCount: number,
  voice: InstrumentVoice,
  midi: number,
): PhraseDynamics {
  const safeStep = Number.isFinite(step) ? Math.trunc(step) : 0;
  const safeMidi = Number.isFinite(midi) ? Math.trunc(midi) : 0;
  const phase = ((safeStep % PHRASE_SPAN_STEPS) + PHRASE_SPAN_STEPS) % PHRASE_SPAN_STEPS;
  const gainScale = 0.995 + 0.075 * Math.sin((phase / PHRASE_SPAN_STEPS) * Math.PI * 2);

  let microDelaySec = 0;
  if (hasMicroTiming(voice)) {
    const hash = Math.imul((safeStep * 31 + safeMidi) | 0, 2654435761) >>> 0;
    microDelaySec = (hash % 801) / 100_000;
  }

  const halfStep = totalSteps > 0 ? Math.floor(totalSteps / 2) : 0;
  const isDownbeat = safeStep === 0 || (halfStep > 0 && safeStep === halfStep);
  const isShimmerVoice = voice === "harp" || voice === "piano";
  const sparkleMidi =
    loopCount >= 1 && isDownbeat && isShimmerVoice && safeMidi <= SPARKLE_MAX_MIDI
      ? safeMidi + 12
      : null;

  return { gainScale, microDelaySec, sparkleMidi };
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function rampParam(param: AudioParam, target: number, now: number, seconds: number): void {
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(target, now + seconds);
}

export function scheduleSustainedNote(
  context: AudioContext,
  target: AudioNode,
  voice: "bass" | "pad" | "chip",
  freq: number,
  amp: number,
  start: number,
  duration: number,
): void {
  if (voice === "bass") {
    const end = start + duration + 0.14;
    const osc1 = context.createOscillator();
    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, start);
    const osc2 = context.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq, start);
    const g2 = context.createGain();
    g2.gain.setValueAtTime(0.55, start);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(880, freq * 4.2), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.8), end);
    const env = context.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp * 0.72, start + 0.01);
    env.gain.exponentialRampToValueAtTime(amp * 0.34, start + Math.max(0.06, duration * 0.8));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc1.connect(filter);
    osc2.connect(g2).connect(filter);
    filter.connect(env).connect(target);
    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      g2.disconnect();
      filter.disconnect();
      env.disconnect();
    };
    osc1.start(start);
    osc2.start(start);
    osc1.stop(end + 0.02);
    osc2.stop(end + 0.02);
    return;
  }

  if (voice === "pad") {
    const end = start + duration + 0.45;
    const osc1 = context.createOscillator();
    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(freq, start);
    osc1.detune.setValueAtTime(-4, start);
    const osc2 = context.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq, start);
    osc2.detune.setValueAtTime(4, start);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1100, start);
    const env = context.createGain();
    const atk = Math.min(0.28, duration * 0.4);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(amp * 0.34, start + atk);
    env.gain.setValueAtTime(amp * 0.3, start + Math.max(atk, duration - 0.04));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env).connect(target);
    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      filter.disconnect();
      env.disconnect();
    };
    osc1.start(start);
    osc2.start(start);
    osc1.stop(end + 0.02);
    osc2.stop(end + 0.02);
    return;
  }

  // "chip": warm cozy filtered square + triangle blend
  const end = start + duration + 0.08;
  const osc1 = context.createOscillator();
  osc1.type = "square";
  osc1.frequency.setValueAtTime(freq, start);
  const osc2 = context.createOscillator();
  osc2.type = "triangle";
  osc2.frequency.setValueAtTime(freq * 0.5, start);
  const g2 = context.createGain();
  g2.gain.setValueAtTime(0.28, start);
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(2200, start);
  const env = context.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(amp * 0.36, start + 0.008);
  env.gain.exponentialRampToValueAtTime(amp * 0.22, start + Math.max(0.04, duration * 0.85));
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  osc1.connect(filter);
  osc2.connect(g2).connect(filter);
  filter.connect(env).connect(target);
  osc1.onended = () => {
    osc1.disconnect();
    osc2.disconnect();
    g2.disconnect();
    filter.disconnect();
    env.disconnect();
  };
  osc1.start(start);
  osc2.start(start);
  osc1.stop(end + 0.02);
  osc2.stop(end + 0.02);
}

/** Generates a 1-second warm stereo impulse response for the music and stinger reverb buses. */
export function createReverbImpulse(audio: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(audio.sampleRate * 1.0));
  const buffer = audio.createBuffer(2, length, audio.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i += 1) {
      const decay = Math.pow(1 - i / length, 2.6);
      const white = (Math.random() * 2 - 1) * decay;
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp;
    }
  }
  return buffer;
}
