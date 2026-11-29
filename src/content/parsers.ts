import type { Direction, Grade, Point, Polygon } from "../core";

export { checkSpec, faeSideCheck } from "./check-parsers";

export type Box = { x: number; y: number; w: number; h: number };
export type Edge = { y: number; left: number; right: number };
export type RawCrossing = { id: string; polygon: Polygon; opens: string };

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function field(
  condition: boolean,
  file: string,
  name: string,
): asserts condition {
  if (!condition) throw new Error(`${file}: invalid ${name}`);
}

export function array(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

export function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

export function isPositive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function isNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function string(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): string {
  const item = source[key];
  field(typeof item === "string", file, label);
  return item;
}

export function optionalString(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): string | undefined {
  const item = source[key];
  field(item === undefined || typeof item === "string", file, label);
  return item;
}

export function nonEmptyString(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): string {
  const item = source[key];
  field(typeof item === "string" && item.trim().length > 0, file, label);
  return item;
}

export function number(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): number {
  const item = source[key];
  field(typeof item === "number" && Number.isFinite(item), file, label);
  return item;
}

export function integer(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): number {
  const item = source[key];
  field(typeof item === "number" && Number.isInteger(item), file, label);
  return item;
}

export function integerIn(
  source: Record<string, unknown>,
  key: string,
  minimum: number,
  file: string,
  label = key,
): number {
  const item = source[key];
  field(typeof item === "number" && Number.isInteger(item) && item >= minimum, file, label);
  return item;
}

export function positive(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): number {
  const item = source[key];
  field(typeof item === "number" && Number.isFinite(item) && item > 0, file, label);
  return item;
}

export function nonNegative(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): number {
  const item = source[key];
  field(typeof item === "number" && Number.isFinite(item) && item >= 0, file, label);
  return item;
}

export function boolean(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): boolean {
  const item = source[key];
  field(typeof item === "boolean", file, label);
  return item;
}

export function point(value: unknown): value is Point {
  return record(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y);
}

export function pointField(
  source: Record<string, unknown>,
  key: string,
  file: string,
  label = key,
): Point {
  const item = source[key];
  field(point(item), file, label);
  return { x: item.x, y: item.y };
}

export function pointTuple(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 &&
    isFiniteNumber(value[0]) && isFiniteNumber(value[1]);
}

export function polygon(value: unknown): value is Polygon {
  return Array.isArray(value) && value.length >= 3 && value.every(pointTuple);
}

export function box(value: unknown): value is Box {
  return (
    record(value) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.w) &&
    isFiniteNumber(value.h) &&
    value.w > 0 &&
    value.h > 0
  );
}

export function integerBox(value: unknown): value is Box {
  return (
    record(value) &&
    isInteger(value.x) &&
    isInteger(value.y) &&
    isInteger(value.w) &&
    isInteger(value.h) &&
    value.w > 0 &&
    value.h > 0
  );
}

export function edge(value: unknown): value is Edge {
  return (
    record(value) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.left) &&
    isFiniteNumber(value.right) &&
    value.left < value.right
  );
}

export function insideBox(inner: Box, bounds: Box): boolean {
  return (
    inner.x >= bounds.x &&
    inner.y >= bounds.y &&
    inner.x + inner.w <= bounds.x + bounds.w &&
    inner.y + inner.h <= bounds.y + bounds.h
  );
}

export function boxesApart(a: Box, b: Box): boolean {
  return a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
}

export function direction(value: unknown): value is Direction {
  return value === "up" || value === "down" || value === "left" || value === "right";
}

export function rawCrossing(value: unknown): value is RawCrossing {
  return (
    record(value) &&
    typeof value.id === "string" &&
    polygon(value.polygon) &&
    typeof value.opens === "string"
  );
}

export function gradeMap(
  value: unknown,
  file: string,
  name: string,
): Record<Grade, string> {
  field(record(value), file, name);
  return {
    great: string(value, "great", file, `${name}.great`),
    good: string(value, "good", file, `${name}.good`),
    miss: string(value, "miss", file, `${name}.miss`),
  };
}

export function calibrationHeader(
  value: unknown,
  file: string,
  options?: { positiveSize?: boolean; integerSize?: boolean },
): { raw: Record<string, unknown>; image: string; size: { w: number; h: number }; bounds: Box } {
  field(record(value) && typeof value.image === "string", file, "image");
  const check = options?.integerSize === true ? isInteger : isFiniteNumber;
  field(
    record(value.size) &&
      check(value.size.w) &&
      check(value.size.h) &&
      (options?.positiveSize !== true || (value.size.w > 0 && value.size.h > 0)),
    file,
    "size",
  );
  const size = { w: value.size.w, h: value.size.h };
  return { raw: value, image: value.image, size, bounds: { x: 0, y: 0, w: size.w, h: size.h } };
}

export function calibrationRect(
  source: Record<string, unknown>,
  key: string,
  bounds: Box,
  file: string,
): Box {
  const item = source[key];
  field(box(item), file, key);
  const result = { x: item.x, y: item.y, w: item.w, h: item.h };
  field(insideBox(result, bounds), file, `${key} (inside the image)`);
  return result;
}
