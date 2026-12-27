export const FOUNTAIN_CLIP_PATH = "assets/audio/ambience/fountain.mp3";
// The clip repeats every 12 s, with a spare 0.25 s at each end: looping between two
// points inside it hides the short silence MP3 adds to the ends of a file.
export const FOUNTAIN_LOOP = { start: 0.25, end: 12.25 } as const;
const FOUNTAIN_GAIN = 0.3;
const GLIDE_SEC = 0.18;
const STOP_AFTER_MS = 1200;

export type FountainLayer = {
  /** 0 is out of earshot, 1 is right beside the water. */
  setNearness: (nearness: number) => void;
  sync: (active: boolean) => void;
};

/** The plaza fountain's trickle: loaded on first approach, and stopped when out of earshot. */
export function createFountainLayer(context: AudioContext, destination: AudioNode): FountainLayer {
  let nearness = 0, active = false, loading = false;
  let buffer: AudioBuffer | null = null;
  let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;

  const load = (): void => {
    if (loading) return;
    loading = true;
    void fetch(FOUNTAIN_CLIP_PATH)
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .then((bytes) => (bytes === null ? null : context.decodeAudioData(bytes)))
      .then((decoded) => { buffer = decoded; reconcile(); })
      .catch(() => undefined);
  };
  const stop = (): void => {
    stopTimer = null;
    if (playing === null) return;
    playing.source.stop(); playing.source.disconnect(); playing.gain.disconnect();
    playing = null;
  };
  const reconcile = (): void => {
    const target = active ? nearness * FOUNTAIN_GAIN : 0;
    if (target > 0) {
      if (buffer === null) { load(); return; }
      if (stopTimer !== null) { clearTimeout(stopTimer); stopTimer = null; }
      if (playing === null) {
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = buffer; source.loop = true;
        source.loopStart = FOUNTAIN_LOOP.start; source.loopEnd = FOUNTAIN_LOOP.end;
        gain.gain.value = 0; source.connect(gain).connect(destination);
        source.start(context.currentTime, FOUNTAIN_LOOP.start);
        playing = { source, gain };
      }
    } else if (playing !== null && stopTimer === null) stopTimer = setTimeout(stop, STOP_AFTER_MS);
    playing?.gain.gain.setTargetAtTime(target, context.currentTime, GLIDE_SEC);
  };
  return {
    setNearness: (next) => {
      const stepped = Math.round(next * 50) / 50;
      if (stepped === nearness) return;
      nearness = stepped; reconcile();
    },
    sync: (next) => { if (next !== active) { active = next; reconcile(); } },
  };
}
