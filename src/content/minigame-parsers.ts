import {
  array, boxesApart, calibrationHeader, calibrationRect, field, insideBox, integerIn,
  isFiniteNumber, isPositive, number, pointField, record, strings, type Box,
} from "./parsers";
import { tacoToppings } from "../core/taco-view";
import type {
  CookCalibration, CookContent, CookDish, CookZone, FishCalibration, FishCatchSpec,
  FishContent, FishRarity, TacoCalibration, TacoContent,
} from "../core";
// The clubhouse microwave (spec 8.2): positive integers throughout; each dish
// frozen, then under, golden, and over in turn before it burns, and stopped
// after that; every way out pays a snack or more, and says how many; the start
// line names the box's `{time}`.
export function parseCook(value: unknown, file: string): CookContent {
  field(record(value), file, "cook");
  const integer = (source: Record<string, unknown>, name: string, minimum: number,
    label = `cook.${name}`): number => integerIn(source, name, minimum, file, label);
  const golden = integer(value, "golden", 1);
  field(record(value.dishes), file, "cook.dishes");
  const dishes = value.dishes;
  const dish = (name: CookDish): CookContent["dishes"][CookDish] => {
    const item = dishes[name];
    field(record(item) && typeof item.label === "string" && item.label !== "", file,
      `cook.dishes.${name}`);
    const at = (key: string): number => integer(item, key, 1, `cook.dishes.${name}.${key}`);
    const [time, frozen, burnt, stop] = [at("time"), at("frozen"), at("burnt"), at("stop")];
    field(frozen < time - golden && time + golden < burnt && burnt < stop, file,
      `cook.dishes.${name} (frozen, then under, golden, and over, then burnt, then the stop)`);
    return { label: item.label, time, frozen, burnt, stop };
  };
  field(record(value.snacks), file, "cook.snacks");
  const snacks = value.snacks;
  const paid = (zone: CookZone): number => integer(snacks, zone, 1, `cook.snacks.${zone}`);
  const lines = value.lines;
  field(record(lines) && typeof lines.start === "string" && lines.start.includes("{time}") &&
    typeof lines.frozen === "string", file, "cook.lines");
  const said = (zone: CookZone): string => {
    const line = lines[zone];
    field(typeof line === "string" && line.includes("{snacks}"), file, `cook.lines.${zone}`);
    return line;
  };
  return {
    ticksPerSecond: integer(value, "ticksPerSecond", 1),
    golden,
    dishes: { nuggets: dish("nuggets"), mac: dish("mac") },
    snacks: { under: paid("under"), golden: paid("golden"), over: paid("over"),
      burnt: paid("burnt") },
    dingTicks: integer(value, "dingTicks", 1),
    lines: { start: lines.start, frozen: lines.frozen, under: said("under"),
      golden: said("golden"), over: said("over"), burnt: said("burnt") },
  };
}
function isFishRarity(value: unknown): value is FishRarity {
  return value === "common" || value === "uncommon" || value === "rare";
}
export function parseFish(value: unknown, file: string): FishContent {
  field(record(value), file, "fish");
  const integer = (source: Record<string, unknown>, name: string, minimum: number,
    label = `fish.${name}`): number => integerIn(source, name, minimum, file, label);
  const ratio = (source: Record<string, unknown>, name: string, min: number, max: number,
    label = `fish.${name}`): number => {
    const item = source[name];
    field(typeof item === "number" && Number.isFinite(item) && item >= min && item <= max,
      file, label);
    return item;
  };
  const nibbleGapMin = integer(value, "nibbleGapMin", 1);
  const nibbleGapMax = integer(value, "nibbleGapMax", nibbleGapMin);
  field(array(value.catches) && value.catches.length > 0, file, "fish.catches");
  const seen = new Set<string>();
  const catches: FishCatchSpec[] = value.catches.map((item, index) => {
    const label = `fish.catches[${index}]`;
    field(record(item) && typeof item.id === "string" && /^[a-z][a-z0-9-]*$/.test(item.id) &&
      typeof item.name === "string" && item.name.length > 0 &&
      typeof item.frame === "string" && item.frame.length > 0 &&
      isFishRarity(item.rarity) && typeof item.line === "string" && item.line.length > 0,
    file, label);
    field(!seen.has(item.id), file, `${label} (duplicate catch ${item.id})`);
    seen.add(item.id);
    return {
      id: item.id,
      name: item.name,
      frame: item.frame,
      coins: integer(item, "coins", 1, `${label}.coins`),
      snacks: integer(item, "snacks", 0, `${label}.snacks`),
      rarity: item.rarity,
      minPower: ratio(item, "minPower", 0, 1, `${label}.minPower`),
      weight: integer(item, "weight", 1, `${label}.weight`),
      fightSpeed: ratio(item, "fightSpeed", 0.001, 0.2, `${label}.fightSpeed`),
      line: item.line,
    };
  });
  field(catches.some((item) => item.minPower === 0), file,
    "fish.catches (at least one catch must unlock at power 0)");
  const lines = value.lines;
  field(record(lines) && typeof lines.aim === "string" && typeof lines.wait === "string" &&
    typeof lines.bite === "string" && typeof lines.reel === "string" &&
    typeof lines.early === "string" && typeof lines.missed === "string", file, "fish.lines");
  let trade: FishContent["trade"];
  if (value.trade !== undefined) {
    field(record(value.trade), file, "fish.trade");
    trade = {
      ticketsPerCatch: integer(value.trade, "ticketsPerCatch", 1, "fish.trade.ticketsPerCatch"),
      coinsPerCatch: integer(value.trade, "coinsPerCatch", 1, "fish.trade.coinsPerCatch"),
    };
  }
  return {
    aimPeriod: integer(value, "aimPeriod", 8),
    castTicks: integer(value, "castTicks", 1),
    biteTicks: integer(value, "biteTicks", 8),
    nibbleGapMin,
    nibbleGapMax,
    reelStart: ratio(value, "reelStart", 0.05, 0.9),
    reelGain: ratio(value, "reelGain", 0.001, 0.2),
    reelDrain: ratio(value, "reelDrain", 0.001, 0.2),
    zoneHalf: ratio(value, "zoneHalf", 0.04, 0.4),
    hookAccel: ratio(value, "hookAccel", 0.0005, 0.1),
    hookGravity: ratio(value, "hookGravity", 0.0005, 0.1),
    hookMaxSpeed: ratio(value, "hookMaxSpeed", 0.005, 0.2),
    reelMaxTicks: integer(value, "reelMaxTicks", 60),
    ...(trade === undefined ? {} : { trade }),
    catches,
    lines: {
      aim: lines.aim,
      wait: lines.wait,
      bite: lines.bite,
      reel: lines.reel,
      early: lines.early,
      missed: lines.missed,
    },
  };
}
export function parseTaco(value: unknown, file: string): TacoContent {
  field(record(value), file, "taco");
  const section = (name: string): Record<string, unknown> => {
    const found = value[name];
    field(record(found), file, `taco.${name}`);
    return found;
  };
  const integer = (source: Record<string, unknown>, name: string, minimum: number,
    label: string): number => integerIn(source, name, minimum, file, label);
  const top = (name: string, minimum: number): number =>
    integer(value, name, minimum, `taco.${name}`);
  const above = (source: Record<string, unknown>, name: string, label: string): number => {
    const found = source[name];
    field(isPositive(found), file, label);
    return found;
  };
  const share = (source: Record<string, unknown>, name: string, label: string): number => {
    const found = source[name];
    field(isFiniteNumber(found) && found >= 0 && found <= 1, file, label);
    return found;
  };
  const word = (name: string): ((key: string) => string) => {
    const source = section(name);
    return (key) => {
      const found = source[key];
      field(typeof found === "string" && found.length > 0, file, `taco.${name}.${key}`);
      return found;
    };
  };
  field(array(value.orders) && value.orders.length > 0, file, "taco.orders");
  const orders = value.orders.map((item, index) => {
    const at = `taco.orders[${index}]`;
    field(record(item), file, at);
    const toppings = integer(item, "toppings", 1, `${at}.toppings`);
    field(toppings <= tacoToppings.length, file, `${at}.toppings`);
    return {
      toppings,
      atTicks: integer(item, "atTicks", 0, `${at}.atTicks`),
      patienceTicks: integer(item, "patienceTicks", 1, `${at}.patienceTicks`),
      speed: above(item, "speed", `${at}.speed`),
      decoys: share(item, "decoys", `${at}.decoys`),
      open: integer(item, "open", 1, `${at}.open`),
    };
  });
  const rawBelt = section("belt");
  const beltNumber = (name: string, minimum = 1): number =>
    integer(rawBelt, name, minimum, `taco.belt.${name}`);
  const belt = {
    length: beltNumber("length"), grabAt: beltNumber("grabAt"), zone: beltNumber("zone"),
    reach: beltNumber("reach"), gap: beltNumber("gap"), within: beltNumber("within"),
    emptyTicks: beltNumber("emptyTicks"),
  };
  field(belt.grabAt < belt.length && belt.gap <= belt.grabAt && 2 * belt.zone < belt.gap &&
    belt.reach >= belt.zone && belt.within > tacoToppings.length, file, "taco.belt (shape)");
  const gentle = section("gentle");
  const points = section("points");
  field(strings(value.customers) && value.customers.length >= Math.max(...orders.map((o) =>
    o.open)) && value.customers.every((item) => item.trim().length > 0), file, "taco.customers");
  const line = word("lines");
  const lines = {
    ready: line("ready"), readyTouch: line("readyTouch"), serving: line("serving"),
    servingTouch: line("servingTouch"), oops: line("oops"), lost: line("lost"),
    orderUp: line("orderUp"), spotless: line("spotless"), great: line("great"),
    good: line("good"), none: line("none"),
  };
  const item = word("items");
  const items = {
    beans: item("beans"), cheese: item("cheese"), salsa: item("salsa"),
    avocado: item("avocado"), lime: item("lime"), burnt: item("burnt"),
    seashell: item("seashell"), fish: item("fish"), jelly: item("jelly"),
    nuggets: item("nuggets"), mac: item("mac"),
  };
  field(lines.oops.includes("{item}") && lines.lost.includes("{customer}") &&
    lines.orderUp.includes("{customer}") && lines.spotless.includes("{coins}") &&
    lines.spotless.includes("{snacks}") && lines.great.includes("{orders}") &&
    lines.great.includes("{coins}") && lines.great.includes("{snacks}") &&
    lines.good.includes("{orders}") && lines.good.includes("{coins}"), file, "taco.lines");
  return {
    orders,
    belt,
    lostLimit: top("lostLimit", 1),
    beatTicks: top("beatTicks", 1),
    binTicks: top("binTicks", 1),
    lullTicks: top("lullTicks", 1),
    gentle: {
      speed: above(gentle, "speed", "taco.gentle.speed"),
      patience: above(gentle, "patience", "taco.gentle.patience"),
      decoys: share(gentle, "decoys", "taco.gentle.decoys"),
    },
    coinsPerOrder: top("coinsPerOrder", 1),
    spotlessBonus: top("spotlessBonus", 0),
    snacksFrom: top("snacksFrom", 1),
    snacks: top("snacks", 0),
    snacksSpotless: top("snacksSpotless", 0),
    points: {
      topping: integer(points, "topping", 0, "taco.points.topping"),
      order: integer(points, "order", 0, "taco.points.order"),
      spotless: integer(points, "spotless", 0, "taco.points.spotless"),
    },
    customers: [...value.customers],
    items,
    lines,
  };
}
// The microwave's close-up: every part inside the image; the turntable inside
// the glass; the display and the button clear of the glass; the fridge's front
// below everything else.
export function parseCookCalibration(value: unknown, file: string): CookCalibration {
  const { raw, image, size, bounds } = calibrationHeader(value, file);
  const glass = calibrationRect(raw, "glass", bounds, file);
  const radius = record(raw.glass) ? raw.glass.r : undefined;
  field(isFiniteNumber(radius) && radius >= 0 && 2 * radius <= Math.min(glass.w, glass.h), file,
    "glass.r");
  const plate = raw.plate;
  field(record(plate) && isFiniteNumber(plate.cx) && isFiniteNumber(plate.cy) &&
    isPositive(plate.rx) && isPositive(plate.ry) &&
    insideBox({ x: plate.cx - plate.rx, y: plate.cy - plate.ry, w: 2 * plate.rx,
      h: 2 * plate.ry }, glass), file, "plate (inside the glass)");
  const display = calibrationRect(raw, "display", bounds, file);
  const button = raw.button;
  field(record(button) && isFiniteNumber(button.cx) && isFiniteNumber(button.cy) &&
    isPositive(button.r), file, "button");
  const buttonBox: Box = {
    x: button.cx - button.r, y: button.cy - button.r, w: 2 * button.r, h: 2 * button.r,
  };
  field(insideBox(buttonBox, bounds) && boxesApart(buttonBox, glass) &&
    boxesApart(display, glass) && boxesApart(display, buttonBox),
  file, "display and button (clear of the glass and each other)");
  const front = calibrationRect(raw, "front", bounds, file);
  field([glass, display, buttonBox].every((item) => item.y + item.h <= front.y), file,
    "front (below the glass, the display, and the button)");
  return { image, size, glass: { ...glass, r: radius },
    plate: { cx: plate.cx, cy: plate.cy, rx: plate.rx, ry: plate.ry }, display,
    button: { cx: button.cx, cy: button.cy, r: button.r }, front };
}
export function parseFishCalibration(value: unknown, file: string): FishCalibration {
  const { raw, image, size, bounds } = calibrationHeader(value, file, { positiveSize: true });
  const water = calibrationRect(raw, "water", bounds, file);
  const front = calibrationRect(raw, "front", bounds, file);
  const horizonY = number(raw, "horizonY", file);
  const dockY = number(raw, "dockY", file);
  field(horizonY >= 0 && horizonY <= water.y, file, "horizonY");
  field(dockY >= water.y + water.h && dockY <= front.y, file, "dockY");
  const rodTip = pointField(raw, "rodTip", file);
  field(rodTip.x >= 0 && rodTip.x <= size.w && rodTip.y >= 0 && rodTip.y <= size.h, file, "rodTip");
  return { image, size, water, horizonY, dockY, rodTip, front };
}
export function parseTacoCalibration(value: unknown, file: string): TacoCalibration {
  const { raw, image, size, bounds } = calibrationHeader(value, file, { positiveSize: true });
  const servingWindow = calibrationRect(raw, "window", bounds, file);
  const placemat = calibrationRect(raw, "placemat", bounds, file);
  const front = calibrationRect(raw, "front", bounds, file);
  const counterY = number(raw, "counterY", file);
  field(counterY >= servingWindow.y + servingWindow.h && counterY <= placemat.y, file, "counterY");
  field(front.y >= counterY, file, "front");
  return { image, size, servingWindow, counterY, placemat, front };
}
