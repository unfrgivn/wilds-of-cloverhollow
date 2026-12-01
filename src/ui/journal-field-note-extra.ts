import "./journal-field-note-extra.css";
import { element, setAttribute, setStyle, setText } from "./dom";
import type { InspectedJournalItem, JournalFieldNoteSource } from "./journal-field-note-data";
import { bestiaryRegionHint } from "../core/bestiary";
import { bossPhase2Profile } from "../core/boss-ai";
import { fishWeatherBonus } from "../core/weather-effects";

export type FieldNoteExtraKind = "fish" | "encore" | "prize" | "critter";

export type FieldNoteExtraProgress = {
  current: number; total: number; percent: number; label: string;
};

export type FieldNoteExtraSpec = {
  kind: FieldNoteExtraKind; eyebrow: string; title: string; badge: string;
  summary: string; accent: string; complete?: boolean; progress?: FieldNoteExtraProgress;
};

export type FieldNoteExtraPlaque = {
  root: HTMLElement;
  update: (item: InspectedJournalItem | null, view: JournalFieldNoteSource | null) => void;
  hide: () => void;
};

const ACTIVE_BAY_SKIES = [
  "sunshower", "twilight-fireflies", "breeze-petals", "snow-flurry",
] as const;
const STICKER_TO_ENCORE_ID: Readonly<Record<string, string>> = {
  "lookout-gull": "gull",
  "starry-owl": "moon-owl",
};

const makeProgress = (current: number, total: number, label: string): FieldNoteExtraProgress => {
  const safeTotal = Math.max(1, total);
  const cur = Math.max(0, Math.min(safeTotal, current));
  return { current: cur, total: safeTotal, percent: Math.round((cur / safeTotal) * 100), label };
};

/** Computes the Bubblegum Bay active-sky catch forecast plaque for a caught fish species. */
export function fishWeatherFieldExtra(fishId: string): FieldNoteExtraSpec {
  const matched = ACTIVE_BAY_SKIES
    .map((mode) => fishWeatherBonus("bay", 0, mode))
    .filter((bonus) => bonus.signatureFishIds.includes(fishId))
    .sort((left, right) => right.signatureWeightMultiplier - left.signatureWeightMultiplier);

  const best = matched[0];
  if (best !== undefined) {
    const pct = Math.round((best.signatureWeightMultiplier - 1) * 100);
    return {
      kind: "fish",
      eyebrow: "SKY FORECAST · BUBBLEGUM BAY",
      title: matched.map((item) => item.label).join(" · "),
      badge: `+${pct}% Catch Boost`,
      summary: "Set this sky in Ranger Fern's Sky Almanac for extra bites & a wider catch zone!",
      accent: "#49a8c9",
    };
  }
  return {
    kind: "fish",
    eyebrow: "SKY FORECAST · BUBBLEGUM BAY",
    title: "All Bay Skies",
    badge: "+15% Active Sky Bite",
    summary: "Bites happily in any sky; active weather widens the green catch zone!",
    accent: "#5ea892",
  };
}

/** Projects live enrichment plaque data for Fish, Critter/Boss Stickers & Prizes (null else). */
export function resolveFieldNoteExtra(
  item: InspectedJournalItem | null,
  view: JournalFieldNoteSource | null,
): FieldNoteExtraSpec | null {
  if (item === null || view === null || item.kind === "keepsake") return null;
  if (item.kind === "fish") return fishWeatherFieldExtra(item.id);

  if (item.kind === "sticker") {
    const bossId = STICKER_TO_ENCORE_ID[item.id] ?? item.id;
    const boss = view.encoreSummary?.entries.find((entry) => entry.id === bossId);
    if (boss === undefined) {
      const sticker = view.stickers.find((s) => s.id === item.id);
      const note = sticker?.fieldNote ?? null;
      if (sticker?.owned !== true || note === null) return null;
      const oldFriend = note.oldFriend;
      return {
        kind: "critter",
        eyebrow: "FIELD SCOUT · CRITTER BOND",
        title: oldFriend
          ? "Old Friend Bond Reached!"
          : note.calms >= 2
            ? "Almost Old Friends!"
            : "Budding Valley Friendship",
        badge: oldFriend ? "★ Old Friend!" : `${note.calms} ${note.calms === 1 ? "Calm" : "Calms"}`,
        summary: bestiaryRegionHint(item.id),
        accent: "#5c9e64",
        complete: oldFriend,
        progress: makeProgress(oldFriend ? 3 : note.calms, 3, "Old Friend bond progress"),
      };
    }
    const maxStars = boss.maxStars > 0 ? boss.maxStars : 3;
    const stars = Math.max(0, Math.min(maxStars, boss.stars));
    const pips = "★".repeat(stars) + "☆".repeat(maxStars - stars);
    const complete = stars >= maxStars;
    const p2 = bossId === "hooded-kid" ? null : bossPhase2Profile(bossId);
    return {
      kind: "encore",
      eyebrow: "DREAM ENCORE · SHRINE BOSS",
      title: p2 !== null ? `Phase 2: ${p2.phaseTitle}` : "Dream Memory Rematch",
      badge: `${pips} · ${stars}/${maxStars} ★`,
      summary: complete
        ? "★ All 3 Star Challenges conquered at the Dream Memory Shrine!"
        : "Rematch at the Wildlife Sanctuary Dream Memory Shrine to earn Star Trophy ranks!",
      accent: "#8c6ec9",
      complete,
      progress: makeProgress(stars, maxStars, "Dream Encore star mastery"),
    };
  }

  const owned = view.prizesOwned ?? view.prizes?.filter((prize) => prize.owned).length ?? 0;
  const total = view.prizesTotal ?? view.prizes?.length ?? 13;
  const complete = total > 0 && owned >= total;
  return {
    kind: "prize",
    eyebrow: "PLUSH COLLECTION · BEDROOM SHELF",
    title: complete ? "Complete Arcade Plush Set!" : "Bedroom Shelf Display Ready",
    badge: complete ? `★ ${owned}/${total} Complete!` : `${owned}/${total} Plushes`,
    summary: "Arrange Fae's collected plushes on her Bedroom Shelf via Room Decor!",
    accent: "#d97a9e",
    complete,
    progress: makeProgress(owned, total, "Arcade plush collection"),
  };
}

/** Creates the pastel storybook enrichment plaque mounted inside the Field Note inspection card. */
export function createFieldNoteExtraPlaque(): FieldNoteExtraPlaque {
  const root = element("section", "journal-field-extra-plaque");
  root.hidden = true;
  const eyebrowRow = element("div", "journal-field-extra-eyebrow-row");
  const dot = element("span", "journal-field-extra-dot");
  dot.setAttribute("aria-hidden", "true");
  const eyebrow = element("span", "journal-field-extra-eyebrow");
  eyebrowRow.append(dot, eyebrow);
  const mainRow = element("div", "journal-field-extra-main");
  const title = element("span", "journal-field-extra-title");
  const badge = element("span", "journal-field-extra-badge");
  mainRow.append(title, badge);
  const summary = element("p", "journal-field-extra-summary");
  const meter = element("div", "journal-field-extra-meter");
  setAttribute(meter, "role", "progressbar");
  setAttribute(meter, "aria-valuemin", "0");
  meter.hidden = true;
  const fill = element("span", "journal-field-extra-fill");
  setAttribute(fill, "aria-hidden", "true");
  meter.append(fill);
  root.append(eyebrowRow, mainRow, summary, meter);

  let lastSig = "";
  const hide = (): void => { lastSig = ""; meter.hidden = true; root.hidden = true; };
  return {
    root,
    update: (item, view) => {
      const spec = resolveFieldNoteExtra(item, view);
      if (spec === null) { hide(); return; }
      const complete = spec.complete === true;
      const p = spec.progress;
      const nextSig = [
        spec.kind, spec.eyebrow, spec.title, spec.badge, spec.summary, spec.accent, complete,
        p === undefined ? "" : `${p.current}/${p.total}/${p.percent}/${p.label}`,
      ].join("|");
      root.hidden = false;
      if (nextSig === lastSig) return;
      lastSig = nextSig;
      root.classList.toggle("is-fish", spec.kind === "fish");
      root.classList.toggle("is-encore", spec.kind === "encore");
      root.classList.toggle("is-prize", spec.kind === "prize");
      root.classList.toggle("is-critter", spec.kind === "critter");
      root.classList.toggle("is-complete", complete);
      setAttribute(root, "data-extra-kind", spec.kind);
      setStyle(root, "border-left-color", spec.accent);
      setStyle(dot, "background-color", spec.accent);
      setText(eyebrow, spec.eyebrow);
      setText(title, spec.title);
      setText(badge, spec.badge);
      setText(summary, spec.summary);
      if (p !== undefined) {
        meter.hidden = false;
        setAttribute(meter, "aria-valuemax", String(p.total));
        setAttribute(meter, "aria-valuenow", String(p.current));
        setAttribute(meter, "aria-valuetext", `${p.current}/${p.total} (${p.percent}%)`);
        setAttribute(meter, "aria-label", `${p.label}: ${p.current} of ${p.total} (${p.percent}%)`);
        setAttribute(meter, "title", `${p.label}: ${p.current}/${p.total} (${p.percent}%)`);
        setStyle(fill, "width", `${p.percent}%`);
        setStyle(fill, "background-color", complete ? "" : spec.accent);
      } else {
        meter.hidden = true;
      }
    },
    hide,
  };
}
