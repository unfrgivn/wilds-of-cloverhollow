import {
  array, field, integerIn, nonEmptyString, optionalString, record,
} from "./parsers";
import type {
  BadgeCatalogue, BadgeCategory, BadgeSpec, BadgeUnlock, StickerCatalogue,
} from "../core";

const badgeCategories: readonly BadgeCategory[] = [
  "timing", "defense", "status", "snack", "sparkle", "party", "tool", "explore",
];

function isBadgeCategory(value: unknown): value is BadgeCategory {
  return badgeCategories.some((category) => category === value);
}

export function parseBadges(
  value: unknown,
  file: string,
  stickers: StickerCatalogue,
  storyVariable: (name: string) => unknown,
): BadgeCatalogue {
  field(record(value), file, "badges");
  const atlas = nonEmptyString(value, "atlas", file, "atlas");
  field(atlas.endsWith(".json"), file, "atlas");
  field(array(value.badges) && value.badges.length > 0, file, "badges");
  const stickerIds = new Set(stickers.catalogue.map((entry) => entry.id));
  const seen = new Set<string>();
  const badges: BadgeSpec[] = value.badges.map((item, index): BadgeSpec => {
    const label = `badges[${index}]`;
    field(record(item), file, label);
    const id = nonEmptyString(item, "id", file, `${label}.id`);
    field(/^[a-z][a-z0-9-]*$/.test(id), file, `${label}.id`);
    field(!seen.has(id), file, `${label}.id (duplicate ${id})`);
    seen.add(id);
    const name = nonEmptyString(item, "name", file, `${label}.name`);
    const frame = nonEmptyString(item, "frame", file, `${label}.frame`);
    const pp = integerIn(item, "pp", 1, file, `${label}.pp`);
    field(pp <= 10, file, `${label}.pp`);
    const category = item.category;
    field(isBadgeCategory(category), file, `${label}.category`);
    const accent = nonEmptyString(item, "accent", file, `${label}.accent`);
    field(/^#[0-9a-fA-F]{6}$/.test(accent), file, `${label}.accent`);
    const summary = nonEmptyString(item, "summary", file, `${label}.summary`);
    field(summary.length <= 72, file, `${label}.summary`);
    const source = nonEmptyString(item, "source", file, `${label}.source`);
    const rawUnlock = item.unlock;
    field(record(rawUnlock), file, `${label}.unlock`);
    const kind = rawUnlock.kind;
    let unlock: BadgeUnlock;
    if (kind === "starter") {
      unlock = { kind: "starter" };
    } else if (kind === "sticker") {
      const stickerId = nonEmptyString(rawUnlock, "id", file, `${label}.unlock.id`);
      field(stickerIds.has(stickerId), file, `${label}.unlock.id (unknown sticker ${stickerId})`);
      unlock = { kind: "sticker", id: stickerId };
    } else if (kind === "variable") {
      const varName = nonEmptyString(rawUnlock, "name", file, `${label}.unlock.name`);
      field(
        storyVariable(varName) !== undefined,
        file,
        `${label}.unlock.name (undeclared variable ${varName})`,
      );
      unlock = { kind: "variable", name: varName };
    } else if (kind === "shop") {
      const price = integerIn(rawUnlock, "price", 1, file, `${label}.unlock.price`);
      const shop = nonEmptyString(rawUnlock, "shop", file, `${label}.unlock.shop`);
      const freeVariable = optionalString(
        rawUnlock, "freeVariable", file, `${label}.unlock.freeVariable`,
      );
      if (freeVariable !== undefined) {
        field(
          storyVariable(freeVariable) !== undefined,
          file,
          `${label}.unlock.freeVariable (undeclared variable ${freeVariable})`,
        );
      }
      const freeSticker = optionalString(
        rawUnlock, "freeSticker", file, `${label}.unlock.freeSticker`,
      );
      if (freeSticker !== undefined) {
        field(
          stickerIds.has(freeSticker),
          file,
          `${label}.unlock.freeSticker (unknown sticker ${freeSticker})`,
        );
      }
      unlock = {
        kind: "shop",
        price,
        shop,
        ...(freeVariable === undefined ? {} : { freeVariable }),
        ...(freeSticker === undefined ? {} : { freeSticker }),
      };
    } else {
      field(false, file, `${label}.unlock.kind`);
    }
    return { id, name, frame, pp, category, accent, summary, source, unlock };
  });
  return { atlas, badges };
}
