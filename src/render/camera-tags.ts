import {
  npcLivePoint, npcVisible, presentCritters, type Point, type State, type World,
} from "../core";

export type CameraDirective = { focus?: Point; zoom?: number; shake?: number };

export const MIN_CAMERA_ZOOM = 0.85;
export const MAX_CAMERA_ZOOM = 1.35;

const DIALOGUE_MAX_PULL = 220;
const DIALOGUE_BOX_OFFSET_Y = 44;
const NARRATION_OFFSET_Y = 28;

const CAM_TAG_RE = /^cam\s*:\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/i;
const ZOOM_TAG_RE = /^zoom\s*:\s*([+-]?\d+(?:\.\d+)?)$/i;
const SHAKE_TAG_RE = /^shake\s*:\s*([+-]?\d+(?:\.\d+)?)$/i;

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Purely extracts current Ink tags from serialized `state.ink` JSON without
 * importing `inkjs`. Supports both modern `flows[currentFlowName].outputStream`
 * (`"#" ... "/#"`) and legacy top-level `outputStream` / `{ "#": "..." }`.
 */
export function extractInkCurrentTags(inkJson: string): string[] {
  if (inkJson.trim().length === 0) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(inkJson); } catch { return []; }
  if (!isRecord(parsed)) return [];
  let stream: unknown[] | undefined;
  if (isRecord(parsed.flows)) {
    const flowName = typeof parsed.currentFlowName === "string"
      ? parsed.currentFlowName : "DEFAULT_FLOW";
    const flow = parsed.flows[flowName] ?? parsed.flows.DEFAULT_FLOW;
    if (isRecord(flow) && Array.isArray(flow.outputStream)) stream = flow.outputStream;
  } else if (Array.isArray(parsed.outputStream)) {
    stream = parsed.outputStream;
  }
  if (stream === undefined) return [];
  const tags: string[] = [];
  let inTag = false;
  const parts: string[] = [];
  for (const item of stream) {
    if (item === "#") {
      inTag = true;
      parts.length = 0;
    } else if (item === "/#") {
      if (inTag) {
        const joined = parts.join("").trim();
        if (joined.length > 0) tags.push(joined);
        inTag = false;
        parts.length = 0;
      }
    } else if (inTag) {
      if (typeof item === "string") {
        parts.push(item.startsWith("^") ? item.slice(1) : item);
      } else if (typeof item === "number" || typeof item === "boolean") {
        parts.push(String(item));
      }
    } else if (isRecord(item) && typeof item["#"] === "string") {
      const text = item["#"].trim();
      if (text.length > 0) tags.push(text);
    }
  }
  return tags;
}

/** Parses Ink presentation camera tags (`cam: x,y`, `zoom: z`, `shake: s`). */
export function parseCameraTags(tags: readonly string[]): CameraDirective {
  let focus: Point | undefined; let zoom: number | undefined; let shake: number | undefined;
  for (const raw of tags) {
    const trimmed = raw.trim().replace(/^#\s*/, "");
    const camMatch = CAM_TAG_RE.exec(trimmed);
    if (camMatch !== null) {
      const x = Number(camMatch[1]); const y = Number(camMatch[2]);
      if (Number.isFinite(x) && Number.isFinite(y)) focus = { x, y };
      continue;
    }
    const zoomMatch = ZOOM_TAG_RE.exec(trimmed);
    if (zoomMatch !== null) {
      const v = Number(zoomMatch[1]);
      if (Number.isFinite(v) && v > 0) zoom = clamp(v, MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM);
      continue;
    }
    const shakeMatch = SHAKE_TAG_RE.exec(trimmed);
    if (shakeMatch !== null) {
      const value = Number(shakeMatch[1]);
      if (Number.isFinite(value) && value >= 0) shake = clamp(value, 0, 1);
    }
  }
  return {
    ...(focus !== undefined ? { focus } : {}), ...(zoom !== undefined ? { zoom } : {}),
    ...(shake !== undefined ? { shake } : {}),
  };
}

function nearestPoint(points: readonly Point[], anchor: Point): Point | undefined {
  let best: Point | undefined;
  let bestDistSq = Infinity;
  for (const pt of points) {
    const dx = pt.x - anchor.x;
    const dy = pt.y - anchor.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = pt;
    }
  }
  return best;
}

/** Resolves the desired world focus point during active dialogue. */
export function resolveDialogueFocus(
  world: World,
  state: State,
  playerPos: Point,
  directive?: CameraDirective,
): { focus: Point; framing: "directive" | "dialogue" } | null {
  const dialogue = state.dialogue;
  if (dialogue === null) return null;
  if (directive?.focus !== undefined) {
    return { focus: directive.focus, framing: "directive" };
  }
  let partner: Point | undefined = dialogue.partnerPoint;
  const area = world.areas[state.area];
  if (partner === undefined && area !== undefined) {
    const npcPoints = area.npcs
      .filter((item) => npcVisible(world, state, item) && item.knot === dialogue.knot)
      .map((item) => npcLivePoint(state, item));
    partner = nearestPoint(npcPoints, playerPos);
  }
  if (partner === undefined) {
    const calmPoints = presentCritters(world, state)
      .filter((item) => item.mood === "calm" && item.kind.calmKnot === dialogue.knot)
      .map((item) => item.point);
    partner = nearestPoint(calmPoints, playerPos);
  }
  if (partner === undefined && area !== undefined) {
    const spotPoints: Point[] = [];
    for (const item of area.interactables) {
      if (item.knot === dialogue.knot) spotPoints.push(item.point);
    }
    for (const glow of area.glows) {
      if (glow.knot === dialogue.knot) spotPoints.push(glow.point);
    }
    partner = nearestPoint(spotPoints, playerPos);
  }
  if (partner === undefined) {
    return {
      focus: { x: playerPos.x, y: playerPos.y + NARRATION_OFFSET_Y },
      framing: "dialogue",
    };
  }
  let dx = playerPos.x * 0.55 + partner.x * 0.45 - playerPos.x;
  let dy = playerPos.y * 0.55 + partner.y * 0.45 + DIALOGUE_BOX_OFFSET_Y - playerPos.y;
  const dist = Math.hypot(dx, dy);
  if (dist > DIALOGUE_MAX_PULL) {
    const scale = DIALOGUE_MAX_PULL / dist;
    dx *= scale;
    dy *= scale;
  }
  return {
    focus: { x: playerPos.x + dx, y: playerPos.y + dy },
    framing: "dialogue",
  };
}
