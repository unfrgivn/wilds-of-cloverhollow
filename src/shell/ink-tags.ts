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
