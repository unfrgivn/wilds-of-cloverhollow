import "./decor-picker-ambiance.css";
import { trackTitles, type JukeboxTrack } from "../core/music";
import { getHomeRecordTrack, setHomeRecordTrack } from "../platform/home-record-prefs";
import { getFavoriteTracks } from "../platform/jukebox-favorites";
import {
  getPinnedPostcard, getPinnedPostcardId, getPostcardAlbum, setPinnedPostcardId,
} from "../platform/postcard-album";
import { scoreLinerNote, stepAlbumPlaylist } from "../platform/score-liner-notes";
import type { DecorPickerFeedback } from "./decor-picker";
import { el } from "./decor-picker-sections";

/** Curated cozy room vinyl records cycled when the player has no Soundtrack Album favorites. */
export const CURATED_ROOM_RECORDS: readonly JukeboxTrack[] = [
  "clubhouse", "home", "morning-home", "cafe", "meadow-park", "bay", "island", "festival",
];

export type DecorRecordPlaylist = {
  tracks: readonly JukeboxTrack[];
  source: "favorites" | "curated";
};

/** Selects the player's Soundtrack Album favorites when non-empty, else cozy curated vinyls. */
export function decorRecordPlaylist(favorites: readonly JukeboxTrack[]): DecorRecordPlaylist {
  return favorites.length > 0
    ? { tracks: favorites, source: "favorites" }
    : { tracks: CURATED_ROOM_RECORDS, source: "curated" };
}

/** Steps backward (-1) or forward (+1) through saved postcard IDs with clean wrap-around. */
export function stepPinnedPostcardId(
  ids: readonly string[], currentId: string | null, delta: -1 | 1,
): string | null {
  if (ids.length === 0) return null;
  const idx = currentId === null ? -1 : ids.indexOf(currentId);
  if (idx === -1) return (delta === 1 ? ids[0] : ids[ids.length - 1]) ?? null;
  return ids[(idx + delta + ids.length) % ids.length] ?? null;
}

/** Compact signature tracking wall postcard & room record state for Decor Picker re-renders. */
export function decorAmbianceSignature(): string {
  return [
    getPinnedPostcardId() ?? "",
    getPostcardAlbum().map((entry) => entry.id).join(","),
    getHomeRecordTrack() ?? "",
    getFavoriteTracks().join(","),
  ].join(";");
}

function shortPostcardTitle(caption: string): string {
  const stripped = caption.replace(/\s*·\s*Wilds of Cloverhollow$/i, "").trim();
  return stripped.length > 0 ? stripped : caption.trim();
}

function makeAmbianceBtn(
  className: string, action: string, text: string, onClick: () => void, ariaLabel?: string,
): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = className; btn.textContent = text;
  btn.dataset.decorAmbiance = action;
  if (ariaLabel !== undefined) btn.setAttribute("aria-label", ariaLabel);
  btn.title = ariaLabel ?? text;
  btn.addEventListener("click", onClick);
  return btn;
}

function makeEqualizer(): HTMLSpanElement {
  const eq = el("span", "decor-record-eq");
  eq.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 3; i += 1) eq.append(document.createElement("span"));
  return eq;
}

function makeAmbianceCard(
  kind: "is-photo" | "is-record", active: boolean, eyebrow: string, pillCls: string, pill: string,
): HTMLDivElement {
  const card = el(
    "div", active ? `decor-ambiance-card ${kind} is-active` : `decor-ambiance-card ${kind}`,
  );
  const top = el("div", "decor-ambiance-top");
  top.append(el("span", "decor-ambiance-eyebrow", eyebrow), el("span", pillCls, pill));
  card.append(top);
  return card;
}

function buildTransport(
  prefix: "photo" | "record", prevLabel: string, nextLabel: string,
  clearText: string, clearLabel: string, clearDisabled: boolean,
  onStep: (delta: -1 | 1) => void, onClear: () => void,
): HTMLElement {
  const clearBtn = makeAmbianceBtn(
    "decor-ambiance-btn is-clear", `${prefix}-clear`, clearText, onClear, clearLabel,
  );
  clearBtn.disabled = clearDisabled;
  const actions = el("div", "decor-ambiance-actions");
  actions.append(
    makeAmbianceBtn("decor-ambiance-btn is-step", `${prefix}-prev`, "‹", () => onStep(-1),
      prevLabel),
    makeAmbianceBtn("decor-ambiance-btn is-step", `${prefix}-next`, "›", () => onStep(1),
      nextLabel),
    clearBtn,
  );
  return actions;
}

function buildPhotoCard(onChanged: (cue: DecorPickerFeedback, note: string) => void): HTMLElement {
  const postcards = getPostcardAlbum();
  const pinned = getPinnedPostcard();
  const pinnedId = getPinnedPostcardId();
  const pillCls = pinned !== null ? "decor-ambiance-pill is-gold" : "decor-ambiance-pill is-muted";
  const pillText =
    pinned !== null ? "Pinned ★" : postcards.length > 0 ? "Unpinned" : "No Photos Yet";
  const card = makeAmbianceCard("is-photo", pinned !== null, "WALL POSTCARD", pillCls, pillText);

  if (pinned !== null) {
    const preview = el("div", "decor-ambiance-preview");
    const thumb = document.createElement("img");
    thumb.className = "decor-wall-thumb"; thumb.src = pinned.dataUrl;
    thumb.alt = ""; thumb.draggable = false; thumb.decoding = "async";
    const copy = el("div", "decor-ambiance-copy");
    const sub = pinned.subcaption.length > 0 ? pinned.subcaption : "Framed on your wall";
    copy.append(
      el("span", "decor-ambiance-name", shortPostcardTitle(pinned.caption)),
      el("span", "decor-ambiance-meta", sub),
    );
    preview.append(thumb, copy);
    card.append(preview);
  } else if (postcards.length > 0) {
    const copy = el("div", "decor-ambiance-copy");
    const noun = postcards.length === 1 ? "photo" : "photos";
    copy.append(
      el("span", "decor-ambiance-name", "Empty Wall Frame"),
      el("span", "decor-ambiance-meta", `${postcards.length} ${noun} ready · step ‹ › to pin`),
    );
    card.append(copy);
  } else {
    card.append(
      el("p", "decor-empty-hint", "Snap a photo in Photo Mode (P) to frame it on your wall!"),
    );
  }

  if (postcards.length > 0) {
    const ids = postcards.map((entry) => entry.id);
    const stepPhoto = (delta: -1 | 1): void => {
      const nextId = stepPinnedPostcardId(ids, pinnedId, delta);
      if (nextId === null) return;
      setPinnedPostcardId(nextId);
      const picked = postcards.find((entry) => entry.id === nextId);
      const label = picked !== undefined ? shortPostcardTitle(picked.caption) : "photo";
      onChanged("toggle", `Pinned ${label} postcard to room wall.`);
    };
    card.append(buildTransport(
      "photo", "Pin previous photo postcard", "Pin next photo postcard",
      "Unpin", "Remove pinned postcard from Clubhouse wall", pinned === null, stepPhoto,
      () => { setPinnedPostcardId(null); onChanged("toggle", "Unpinned room wall postcard."); },
    ));
  }
  return card;
}

function buildRecordCard(onChanged: (cue: DecorPickerFeedback, note: string) => void): HTMLElement {
  const playlist = decorRecordPlaylist(getFavoriteTracks());
  const activeRecord = getHomeRecordTrack();
  const isFav = playlist.source === "favorites";
  const pillCls = isFav ? "decor-ambiance-pill is-favorites" : "decor-ambiance-pill is-vinyl";
  const pillLabel = isFav ? "♥ Favorites" : "Cozy Vinyl";
  const card = makeAmbianceCard(
    "is-record", activeRecord !== null, "ROOM RECORD", pillCls, pillLabel,
  );
  const copy = el("div", "decor-ambiance-copy");
  const titleRow = el("div", "decor-record-title-row");
  if (activeRecord !== null) {
    const liner = scoreLinerNote(activeRecord).summary;
    titleRow.append(makeEqualizer(), el("span", "decor-ambiance-name", trackTitles[activeRecord]));
    copy.append(titleRow, el("span", "decor-ambiance-meta is-liner", liner));
  } else {
    titleRow.append(el("span", "decor-ambiance-name", "Default Room Theme"));
    const idle = isFav ? "Spin from your ♥ Favorites playlist" : "Spin cozy Cloverhollow records";
    copy.append(titleRow, el("span", "decor-ambiance-meta", idle));
  }
  card.append(copy);

  const stepRecord = (delta: -1 | 1): void => {
    const next = stepAlbumPlaylist(playlist.tracks, activeRecord, delta);
    if (next === null) return;
    setHomeRecordTrack(next);
    onChanged("equip", `Room record spinning ${trackTitles[next]}.`);
  };
  const clearRecord = (): void => {
    setHomeRecordTrack(null); onChanged("equip", "Room record reset to default theme.");
  };
  card.append(buildTransport(
    "record", "Spin previous room record", "Spin next room record",
    "Default", "Reset Clubhouse room music to default", activeRecord === null,
    stepRecord, clearRecord,
  ));
  return card;
}

/** Builds the Room Keepsakes & Music studio section for live wall photo & turntable controls. */
export function buildAmbianceSection(
  onChanged: (cue: DecorPickerFeedback, note: string) => void,
): HTMLElement {
  const section = el("section", "decor-section decor-ambiance-section");
  section.dataset.decorAmbianceSection = "true";
  const head = el("div", "decor-section-head");
  head.append(el("h3", "decor-section-title", "Room Keepsakes & Music"));
  const grid = el("div", "decor-ambiance-grid");
  grid.append(buildPhotoCard(onChanged), buildRecordCard(onChanged));
  section.append(head, grid);
  return section;
}
