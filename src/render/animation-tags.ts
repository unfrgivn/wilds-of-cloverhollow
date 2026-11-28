import type { State, World } from "../core";

export type DialoguePoseKind =
  | "cheer" | "shock" | "sit" | "talk" | "sketch" | "shy_wave" | "hood_down";

export type DialoguePoseDirective = { target: string | null; pose: DialoguePoseKind };

const VALID_POSE_TARGETS: ReadonlySet<string> = new Set([
  "fae", "maddie", "sue", "jordan", "milo", "milo-hoodie", "party",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeDialoguePoseToken(token: string): string {
  if (token === "shy-wave" || token === "wave") return "shy_wave";
  if (token === "hood-down" || token === "hood_drop" || token === "hood-drop") return "hood_down";
  return token;
}

function isDialoguePoseKind(value: string): value is DialoguePoseKind {
  return value === "cheer" || value === "shock" || value === "sit" || value === "talk" ||
    value === "sketch" || value === "shy_wave" || value === "hood_down";
}

export function parsePoseTags(tags: readonly string[]): DialoguePoseDirective[] {
  const directives: DialoguePoseDirective[] = [];
  for (const raw of tags) {
    const match = /^pose\s*:\s*(.+)$/i.exec(raw.trim());
    const body = match?.[1]?.trim().toLowerCase();
    if (body === undefined || body.length === 0) continue;
    const tokens = body.split(/\s+/);
    if (tokens.length === 1) {
      const rawPose = tokens[0];
      if (rawPose !== undefined) {
        const pose = normalizeDialoguePoseToken(rawPose);
        if (isDialoguePoseKind(pose)) directives.push({ target: null, pose });
      }
    } else if (tokens.length === 2) {
      const target = tokens[0];
      const rawPose = tokens[1];
      if (target !== undefined && rawPose !== undefined && VALID_POSE_TARGETS.has(target)) {
        const pose = normalizeDialoguePoseToken(rawPose);
        if (isDialoguePoseKind(pose)) directives.push({ target, pose });
      }
    }
  }
  return directives;
}

export function extractInkOutputTags(inkJson: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(inkJson);
  } catch {
    return [];
  }
  if (!isRecord(parsed)) return [];
  let stream: unknown;
  if (isRecord(parsed.flows) && isRecord(parsed.flows.DEFAULT_FLOW)) {
    stream = parsed.flows.DEFAULT_FLOW.outputStream;
  }
  if (!Array.isArray(stream)) {
    stream = parsed.outputStream;
  }
  if (!Array.isArray(stream)) return [];

  const tags: string[] = [];
  let inTag = false;
  let buffer = "";
  for (const item of stream) {
    if (item === "#") {
      inTag = true;
      buffer = "";
    } else if (item === "/#") {
      if (inTag) {
        const trimmed = buffer.trim();
        if (trimmed.length > 0) tags.push(trimmed);
      }
      inTag = false;
      buffer = "";
    } else if (inTag && typeof item === "string" && item.startsWith("^")) {
      buffer += item.slice(1);
    }
  }
  return tags;
}

const storyKnotLineCache = new WeakMap<
  Record<string, unknown>,
  Map<string, Map<string, string[]>>
>();

function recordLineTags(
  lines: Map<string, string[]>,
  lineText: string,
  lineTags: readonly string[],
): void {
  const trimmed = lineText.trim();
  if (trimmed.length === 0 || lineTags.length === 0) return;
  const existing = lines.get(trimmed);
  if (existing === undefined) {
    lines.set(trimmed, [...lineTags]);
    return;
  }
  for (const tag of lineTags) {
    if (!existing.includes(tag)) existing.push(tag);
  }
}

function hasNestedContainers(record: Record<string, unknown>): boolean {
  for (const [key, value] of Object.entries(record)) {
    if (key.startsWith("#")) continue;
    if (Array.isArray(value) || isRecord(value)) return true;
  }
  return false;
}

function indexKnotContainer(node: unknown, lines: Map<string, string[]>): void {
  if (Array.isArray(node)) {
    let evalDepth = 0;
    let inTag = false;
    let tagBuffer = "";
    let lineText = "";
    let lineTags: string[] = [];
    const flush = (): void => {
      recordLineTags(lines, lineText, lineTags);
      lineText = "";
      lineTags = [];
    };
    for (const item of node) {
      if (typeof item === "string") {
        if (item === "ev") {
          evalDepth += 1;
          continue;
        }
        if (item === "/ev") {
          evalDepth = Math.max(0, evalDepth - 1);
          continue;
        }
        if (evalDepth > 0) continue;
        if (item === "#") {
          inTag = true;
          tagBuffer = "";
          continue;
        }
        if (item === "/#") {
          if (inTag) {
            const trimmed = tagBuffer.trim();
            if (trimmed.length > 0) lineTags.push(trimmed);
          }
          inTag = false;
          tagBuffer = "";
          continue;
        }
        if (item === "\n") {
          flush();
          continue;
        }
        if (item.startsWith("^")) {
          if (inTag) tagBuffer += item.slice(1);
          else lineText += item.slice(1);
        }
      } else if (Array.isArray(item)) {
        flush();
        indexKnotContainer(item, lines);
      } else if (isRecord(item) && hasNestedContainers(item)) {
        flush();
        indexKnotContainer(item, lines);
      }
    }
    flush();
    return;
  }
  if (isRecord(node)) {
    for (const [key, value] of Object.entries(node)) {
      if (key.startsWith("#")) continue;
      if (Array.isArray(value) || isRecord(value)) {
        indexKnotContainer(value, lines);
      }
    }
  }
}

function resolveStoryKnotContainer(story: Record<string, unknown>, knot: string): unknown {
  const root = story.root;
  if (!Array.isArray(root) || root.length === 0) return undefined;
  const named = root[root.length - 1];
  if (!isRecord(named)) return undefined;
  if (Object.hasOwn(named, knot)) return named[knot];
  if (!knot.includes(".")) return undefined;
  let current: unknown = named;
  for (const segment of knot.split(".")) {
    if (Array.isArray(current)) {
      const tail = current[current.length - 1];
      current = isRecord(tail) && Object.hasOwn(tail, segment) ? tail[segment] : undefined;
    } else if (isRecord(current) && Object.hasOwn(current, segment)) {
      current = current[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

export function extractStoryKnotLineTags(
  story: Record<string, unknown>,
  knot: string,
  text: string,
): string[] {
  const trimmedText = text.trim();
  if (knot.length === 0 || trimmedText.length === 0) return [];
  let knotCache = storyKnotLineCache.get(story);
  if (knotCache === undefined) {
    knotCache = new Map();
    storyKnotLineCache.set(story, knotCache);
  }
  let knotLines = knotCache.get(knot);
  if (knotLines === undefined) {
    knotLines = new Map();
    const container = resolveStoryKnotContainer(story, knot);
    if (container !== undefined) {
      indexKnotContainer(container, knotLines);
    }
    knotCache.set(knot, knotLines);
  }
  return knotLines.get(trimmedText)?.slice() ?? [];
}

export function extractDialogueTags(
  world: Pick<World, "story">,
  state: Pick<State, "ink" | "dialogue">,
): string[] {
  if (state.dialogue === null) return [];
  const outputTags = extractInkOutputTags(state.ink);
  if (parsePoseTags(outputTags).length > 0) return outputTags;
  const knotTags = extractStoryKnotLineTags(
    world.story,
    state.dialogue.knot,
    state.dialogue.text,
  );
  if (knotTags.length === 0) return outputTags;
  const merged = outputTags.slice();
  for (const tag of knotTags) {
    if (!merged.includes(tag)) merged.push(tag);
  }
  return merged;
}
