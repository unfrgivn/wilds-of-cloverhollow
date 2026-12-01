import { element, setAttribute, setText, syncAttachedAfter } from "./dom";
import {
  SVG_NAMESPACE, busRoutePath, busStopIcon, createAtlasPinTray,
  type JournalMapCollectionCounts, type JournalMapView,
} from "./journal-map-helpers";
import type { AtlasPinSummary } from "../core/journal";

export type MapRoutesLayer = {
  root: SVGSVGElement;
  sync: (view: JournalMapView) => void;
  setBusFocus: (focused: boolean) => void;
};

export function createMapRoutesLayer(): MapRoutesLayer {
  const root = document.createElementNS(SVG_NAMESPACE, "svg");
  root.setAttribute("class", "journal-map-routes");
  root.setAttribute("viewBox", "0 0 2400 1610");
  root.setAttribute("aria-hidden", "true");
  let routeSignature = "";
  return {
    root,
    setBusFocus: (focused) => { root.classList.toggle("is-bus-focus", focused); },
    sync: (view) => {
      const landLookup = new Map(view.lands.map((land) => [land.id, land]));
      const nextSignature = view.busRoutes.map((route) => {
        const a = landLookup.get(route.from);
        const b = landLookup.get(route.to);
        return `${route.from}-${route.to}:${route.open}:${a?.x ?? 0},${a?.y ?? 0}:` +
          `${b?.x ?? 0},${b?.y ?? 0}`;
      }).join("|");
      if (nextSignature === routeSignature) return;
      routeSignature = nextSignature;
      root.replaceChildren();
      for (const route of view.busRoutes) {
        const from = landLookup.get(route.from);
        const to = landLookup.get(route.to);
        if (from === undefined || to === undefined) continue;
        const d = busRoutePath(from, to);
        const halo = document.createElementNS(SVG_NAMESPACE, "path");
        halo.setAttribute("class",
          route.open ? "journal-map-route-halo is-open" : "journal-map-route-halo");
        halo.setAttribute("d", d);
        const line = document.createElementNS(SVG_NAMESPACE, "path");
        line.setAttribute("class", route.open ? "journal-map-route is-open" : "journal-map-route");
        line.setAttribute("data-route", `${route.from}-${route.to}`);
        line.setAttribute("data-open", String(route.open));
        line.setAttribute("d", d);
        root.append(halo, line);
      }
    },
  };
}

export type MapBadgesLayer = {
  root: HTMLDivElement;
  sync: (view: JournalMapView, pins: ReadonlyMap<string, AtlasPinSummary>) => void;
};

export function createMapBadgesLayer(): MapBadgesLayer {
  const root = element("div", "journal-map-badges");
  let badgeSignature = "";
  return {
    root,
    sync: (view, pins) => {
      const badgedLands = view.lands.flatMap((land) => {
        const pin = pins.get(land.id);
        if (pin === undefined || !pin.revealed) return [];
        const hasGem = pin.gemsRemaining > 0;
        const hasBoss = pin.hasUncalmedBoss;
        const hasGarden = pin.gardenReady === true;
        const hasComplete = pin.stickersComplete || pin.landComplete;
        if (!hasGem && !hasBoss && !hasGarden && !hasComplete) return [];
        return [{ land, pin, hasGem, hasBoss, hasGarden, hasComplete }];
      });
      const nextSignature = badgedLands
        .map(({ land, pin, hasGem, hasBoss, hasGarden, hasComplete }) =>
          `${land.id}:${land.x}:${land.y}:${hasGem ? pin.gemsRemaining : 0}:` +
          `${hasBoss ? pin.activeBosses.map((boss) => boss.id).join(",") : ""}:` +
          `${hasGarden ? "garden" : ""}:` +
          `${hasComplete ? (pin.landComplete ? "full" : "stickers") : "none"}`)
        .join("|");
      if (nextSignature === badgeSignature) return;
      badgeSignature = nextSignature;
      root.replaceChildren(
        ...badgedLands.map(({ land, pin, hasGem, hasBoss, hasGarden, hasComplete }) =>
          createAtlasPinTray(land, pin, { hasGem, hasBoss, hasGarden, hasComplete }),
        ),
      );
    },
  };
}

export type MapFooterBar = {
  root: HTMLDivElement;
  detail: HTMLSpanElement;
  treasuresBtn: HTMLButtonElement;
  syncCounts: (view: JournalMapView, counts: JournalMapCollectionCounts) => void;
};

export function createMapFooterBar(onOpenTreasures: () => void): MapFooterBar {
  const root = element("div", "journal-map-footer");
  const detail = element("span", "journal-map-detail");
  const summary = element("div", "journal-map-summary");
  const masterCrest = element("span", "journal-master-crest");
  masterCrest.textContent = "★ 100% Valley Explorer!";
  const makePill = (stat: string): HTMLSpanElement => {
    const pill = element("span", "journal-map-pill");
    setAttribute(pill, "data-stat", stat);
    return pill;
  };
  const stickersPill = makePill("stickers"); const prizesPill = makePill("prizes");
  const fishPill = makePill("fish"); const keepsakesPill = makePill("keepsakes");
  const treasuresBtn = element("button", "journal-treasures-btn");
  treasuresBtn.type = "button"; treasuresBtn.hidden = true;
  treasuresBtn.setAttribute("aria-label", "Open field treasures");
  treasuresBtn.addEventListener("click", onOpenTreasures);
  const legend = element("span", "journal-map-legend");
  legend.title = "Star-Line Bus route stop";
  legend.append(busStopIcon(), "Bus");
  summary.append(stickersPill, prizesPill, treasuresBtn, legend);
  root.append(detail, summary);
  const syncPill = (
    pill: HTMLSpanElement, tag: string, subject: string, owned: number, total: number,
  ): void => {
    setText(pill, `${tag} ${owned}/${total}`);
    setAttribute(pill, "title", `${subject}: ${owned} of ${total}`);
  };
  return {
    root, detail, treasuresBtn,
    syncCounts: (view, counts) => {
      const showMasterCrest = view.valleyComplete === true;
      if (showMasterCrest && !masterCrest.isConnected) summary.prepend(masterCrest);
      else if (!showMasterCrest && masterCrest.isConnected) masterCrest.remove();
      root.classList.toggle("has-master-crest", showMasterCrest);
      syncPill(
        stickersPill, "Stickers", "Stickers collected", view.stickersOwned, view.stickersTotal,
      );
      syncPill(prizesPill, "Prizes", "Arcade prizes won", view.prizesOwned, view.prizesTotal);
      const showFish = counts.fishOwned > 0;
      syncAttachedAfter(prizesPill, fishPill, showFish);
      if (showFish)
        syncPill(fishPill, "Fish", "Bubblegum Bay fish caught", counts.fishOwned, counts.fishTotal);
      const showKeepsakes = counts.keepsakesOwned > 0;
      syncAttachedAfter(showFish ? fishPill : prizesPill, keepsakesPill, showKeepsakes);
      if (showKeepsakes) {
        syncPill(keepsakesPill, "Keepsakes", "Clubhouse keepsakes found",
          counts.keepsakesOwned, counts.keepsakesTotal);
      }
      const treasures = view.treasures;
      const showTreasures = treasures !== undefined && treasures.hasAny;
      root.classList.toggle("is-dense", showTreasures && (showKeepsakes || showFish));
      treasuresBtn.hidden = !showTreasures;
      if (showTreasures) {
        const { unlockedKeepsakes: kept, totalKeepsakes: total } = treasures;
        setText(treasuresBtn, `Treasures · ${kept}/${total}`);
        setAttribute(
          treasuresBtn, "title",
          `Open Field Treasures Hub — ${kept} of ${total} keepsakes unlocked`,
        );
      }
    },
  };
}
