// Test builds only. Sends short notes to the native app, which writes each one to a file at
// once (ios/App/App/FlightRecorder.swift), so the trail outlives a page iOS kills.
// Read it back with `just ios-flight`.

const SAMPLE_MS = 1000;
type Values = Record<string, unknown>;

/** Adds up the pixels of every canvas made from here on that hasn't been collected yet. */
function watchCanvases(): () => { canvases: number; canvasMB: number } {
  const made = new Set<WeakRef<HTMLCanvasElement>>();
  const getContext = HTMLCanvasElement.prototype.getContext;
  const seen = new WeakSet<HTMLCanvasElement>();
  HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
    apply: (target, canvas: HTMLCanvasElement, args) => {
      if (!seen.has(canvas)) { seen.add(canvas); made.add(new WeakRef(canvas)); }
      return Reflect.apply(target, canvas, args);
    },
  });
  return () => {
    let pixels = 0;
    for (const ref of made) {
      const canvas = ref.deref();
      if (canvas === undefined) made.delete(ref); else pixels += canvas.width * canvas.height;
    }
    return { canvases: made.size, canvasMB: Math.round(pixels * 4 / 1048576) };
  };
}

function openOverlays(): string[] {
  return Object.entries(document.documentElement.dataset)
    .filter(([, value]) => value === "open").map(([name]) => name);
}

function describeTap(event: PointerEvent): Values {
  const at = { x: Math.round(event.clientX), y: Math.round(event.clientY) };
  if (!(event.target instanceof Element)) return at;
  const button = event.target.closest("button");
  const on = button?.getAttribute("aria-label") ?? button?.textContent?.trim().slice(0, 40)
    ?? event.target.tagName.toLowerCase();
  return { ...at, on };
}

const describeError = (error: unknown): string =>
  (error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error))
    .slice(0, 2000);

/** `clock` standing still while `state` says running is iOS having stopped the sound. */
function describeSound(): Values {
  const sound = window.__cloverhollow?.sound;
  if (sound === undefined) return {};
  const { track, playing } = sound.music();
  return { sound: { state: sound.state(), clock: Math.round(sound.clock() * 10) / 10,
    track, playing } };
}

/** Does nothing outside the iOS app, where there is nobody to send notes to. */
export function startFlightRecorder(): void {
  const sink = window.webkit?.messageHandlers?.flightRecorder;
  if (sink === undefined) return;
  const note = (kind: string, values: Values = {}): void => {
    sink.postMessage(JSON.stringify({ kind, ...values }));
  };
  const canvases = watchCanvases();
  const sample = (): void => {
    const scene = window.__play3d;
    note("sample", {
      area: scene?.area() ?? null, title: window.__cloverhollow?.boot.title() ?? null,
      fight: scene !== undefined && scene.fight() !== null, open: openOverlays(),
      ...scene?.draw(), ...scene?.tally(), ...canvases(), images: document.images.length,
      ...describeSound(),
    });
  };
  note("page-start", { width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio });
  window.setInterval(sample, SAMPLE_MS);
  window.addEventListener("pointerdown", (event) => note("tap", describeTap(event)), true);
  window.addEventListener("error", (event) =>
    note("error", { message: describeError(event.error ?? event.message) }));
  window.addEventListener("unhandledrejection", (event) =>
    note("error", { message: describeError(event.reason) }));
  for (const type of ["webglcontextlost", "webglcontextrestored"])
    document.addEventListener(type, () => note(type), true);
  window.addEventListener("pagehide", () => note("page-end"));
}
