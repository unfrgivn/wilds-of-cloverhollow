import type { JukeboxTrack, State, World } from "../core";
import { weatherForArea, type CozyWeatherKind, type CozyWeatherMode } from "../core/weather";
import {
  createPostcardId, getPostcardFrame, savePostcardToAlbum, type PostcardFrameId,
} from "../platform/postcard-album";
import { markAreaVisited } from "../platform/visited-areas";
import {
  areaBannerInfo,
  type AreaBannerContext,
  type AreaBannerFirstVisit,
  type AreaBannerView,
} from "../ui/area-banner";
import { areaBannerTheme } from "../ui/area-banner-theme";
import {
  composePostcardFrame, createPostcardAlbumCopy, deliverPostcard, postcardMetadata,
  type PostcardCapture, type PostcardDeliveryResult,
} from "../ui/postcard";

export type AreaBannerTracker = {
  clear: () => void;
  update: (world: World, previous: State, next: State) => void;
  view: (
    world: World,
    state: State,
    eligible: boolean,
    qaOffset: boolean,
    context?: AreaBannerContext,
  ) => AreaBannerView;
};

/** Resolves live weather & Home Record flavor context for the area arrival banner. */
export function resolveAreaBannerContext(
  state: Pick<State, "area" | "tick">,
  weatherMode: CozyWeatherMode,
  homeRecord: JukeboxTrack | null,
): AreaBannerContext {
  return {
    weather: weatherForArea(state.area, state.tick, weatherMode).kind,
    homeRecord,
  };
}

/** Tracks arrival banner lifecycle across area crossings and fade-ins. */
export function createAreaBannerTracker(duration = 150): AreaBannerTracker {
  let area: string | null = null;
  let startTick = -1;
  let pendingFade = false;
  let firstVisit: AreaBannerFirstVisit | null = null;

  const clear = (): void => {
    area = null; startTick = -1; pendingFade = false; firstVisit = null;
  };

  return {
    clear,
    update: (world, previous, next) => {
      if (previous.area !== "harness") markAreaVisited(previous.area);
      if (previous.area !== next.area) {
        if (areaBannerInfo(world, next.area) !== null) {
          area = next.area;
          startTick = next.tick;
          pendingFade = next.transition !== null;
          const res = markAreaVisited(next.area);
          const total = Object.keys(world.areas).filter((id) => id !== "harness").length;
          firstVisit = res.isNew ? { count: res.count, total } : null;
        } else {
          clear();
        }
      } else if (
        previous.transition !== null && next.transition === null &&
        pendingFade && area === next.area
      ) {
        startTick = next.tick;
        pendingFade = false;
      }
    },
    view: (world, state, eligible, qaOffset, context) => {
      if (startTick >= 0 && state.tick < startTick) clear();
      const info = area !== null && area === state.area && !pendingFade
        ? areaBannerInfo(world, state.area, context)
        : null;
      const elapsed = startTick >= 0 ? state.tick - startTick : -1;
      if (elapsed >= duration) clear();
      const visible =
        eligible && info !== null && elapsed >= 0 && elapsed < duration &&
        state.area !== "harness" && state.dialogue === null && state.battle === null &&
        state.arcade === null && !state.journalOpen &&
        state.finale === null && state.transition === null;
      const theme = visible ? areaBannerTheme(world, state, state.area) : null;
      return {
        visible,
        title: info?.title ?? "",
        region: info?.region ?? null,
        progress: visible ? (elapsed + 1) / (duration + 1) : 0,
        qaOffset,
        ...(theme !== null ? { biome: theme.biome, tags: theme.tags } : {}),
        firstVisit: visible ? firstVisit : null,
      };
    },
  };
}

/** Composes a framed Postcard PNG from a rendered canvas. */
export function captureAreaPostcard(
  world: Pick<World, "areas" | "lands">, areaId: string, sourceCanvas: HTMLCanvasElement,
  partyNames?: readonly string[], weather?: CozyWeatherKind, frame?: PostcardFrameId,
): PostcardCapture | null {
  const area = world.areas[areaId];
  const areaName = area?.name ?? areaId;
  const land =
    area?.land === undefined ? undefined : world.lands.find((entry) => entry.id === area.land);
  const meta = postcardMetadata(areaId, areaName, land?.name ?? "", partyNames, weather);
  const composed = composePostcardFrame(
    sourceCanvas, meta.caption, meta.subcaption, weather, frame,
  );
  if (composed === null) return null;
  return {
    filename: meta.filename, caption: meta.caption, subcaption: meta.subcaption,
    width: composed.width, height: composed.height, dataUrl: composed.dataUrl,
  };
}

/** Composes a framed Postcard PNG and optionally delivers it via share sheet or download. */
export async function deliverAreaPostcard(
  world: Pick<World, "areas" | "lands" | "party">,
  state: Pick<State, "area" | "party">,
  sourceCanvas: HTMLCanvasElement,
  options?: {
    download?: boolean;
    preferShare?: boolean;
    partyNames?: readonly string[];
    weather?: CozyWeatherKind;
    frame?: PostcardFrameId;
    onDelivered?: (
      capture: PostcardCapture,
      delivery: Exclude<PostcardDeliveryResult, "cancelled">,
      weather?: CozyWeatherKind,
    ) => void;
  },
): Promise<PostcardCapture | null> {
  const partyNames =
    options?.partyNames ??
    state.party
      .map((member) => world.party[member.id]?.name ?? "")
      .filter((name) => name.length > 0);
  const frame = options?.frame ?? getPostcardFrame();
  const capture = captureAreaPostcard(
    world, state.area, sourceCanvas, partyNames, options?.weather, frame,
  );
  if (capture === null) return null;
  const copy = createPostcardAlbumCopy(
    sourceCanvas, capture.caption, capture.subcaption, options?.weather, 640, frame,
  );
  if (copy !== null) {
    savePostcardToAlbum({
      id: createPostcardId(state.area), filename: capture.filename,
      caption: capture.caption, subcaption: capture.subcaption,
      ...(options?.weather !== undefined ? { weather: options.weather } : {}),
      dataUrl: copy.dataUrl,
    });
  }
  if (options?.download !== false) {
    const delivery = await deliverPostcard(capture, { preferShare: options?.preferShare });
    if (delivery !== "cancelled") options?.onDelivered?.(capture, delivery, options?.weather);
  }
  return capture;
}
