import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { Plugin } from "vite";

const AREA_ID_RE = /^[a-z0-9-]+$/;
const ROUTE_PREFIX = "/__area-editor/area/";
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const PATCH_KEYS: readonly string[] = [
  "walkable", "blockers", "triggers", "spawns", "interactables",
];
type AreaValidators = {
  parseArea: (value: unknown, file: string, catalogue?: unknown) => unknown;
  parsePropCatalogue: (value: unknown, file: string) => unknown;
};
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isValidators = (v: unknown): v is AreaValidators =>
  isRecord(v) && typeof v.parseArea === "function" && typeof v.parsePropCatalogue === "function";
const errMsg = (err: unknown): string => (err instanceof Error ? err.message : String(err));

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((accept, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: unknown) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8");
      total += buf.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Body too large"));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => {
      try { accept(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch (err: unknown) { reject(new Error(`Invalid JSON body: ${errMsg(err)}`)); }
    });
    req.on("error", (err: Error) => reject(err));
  });
}

async function defaultValidators(): Promise<AreaValidators> {
  const areaSpec = ["..", "src", "content", "area-parsers"].join("/");
  const propsSpec = ["..", "src", "content", "props"].join("/");
  const [a, p]: [unknown, unknown] = await Promise.all([import(areaSpec), import(propsSpec)]);
  const merged = { ...(isRecord(a) ? a : {}), ...(isRecord(p) ? p : {}) };
  if (!isValidators(merged)) throw new Error("Could not load area validators");
  return merged;
}

export type SavePatchResult =
  | { ok: true; file: string; bytes: number }
  | { ok: false; status: number; error: string };

export async function saveAreaPatchToDisk(
  rootDir: string, id: string, body: unknown, validators?: AreaValidators,
): Promise<SavePatchResult> {
  if (!AREA_ID_RE.test(id)) return { ok: false, status: 400, error: `Invalid area id: ${id}` };
  const areaPath = resolve(rootDir, "content", "areas", `${id}.json`);
  if (!existsSync(areaPath)) {
    return { ok: false, status: 404, error: `Unknown area file: content/areas/${id}.json` };
  }
  if (!isRecord(body)) return { ok: false, status: 400, error: "Patch body must be a JSON object" };
  for (const key of PATCH_KEYS) {
    if (!(key in body)) return { ok: false, status: 400, error: `Missing patch field "${key}"` };
  }
  let existing: unknown;
  try { existing = JSON.parse(readFileSync(areaPath, "utf8")); }
  catch (err: unknown) { return { ok: false, status: 500, error: `Read error: ${errMsg(err)}` }; }
  if (!isRecord(existing)) return { ok: false, status: 500, error: "Area JSON is not an object" };
  const patched: Record<string, unknown> = {
    ...existing, walkable: body.walkable, blockers: body.blockers,
    triggers: body.triggers, spawns: body.spawns, interactables: body.interactables,
  };
  const propsPath = resolve(rootDir, "content", "props", `${id}.json`);
  try {
    const v = validators ?? (await defaultValidators());
    const propsFile = `content/props/${id}.json`;
    const cat = existsSync(propsPath)
      ? v.parsePropCatalogue(JSON.parse(readFileSync(propsPath, "utf8")), propsFile)
      : undefined;
    v.parseArea(patched, `content/areas/${id}.json`, cat);
  } catch (err: unknown) {
    return { ok: false, status: 400, error: `Area validation failed: ${errMsg(err)}` };
  }
  const formatted = `${JSON.stringify(patched, null, 2)}\n`;
  const tmpPath = `${areaPath}.tmp-${process.pid}-${Date.now()}`;
  writeFileSync(tmpPath, formatted, "utf8");
  renameSync(tmpPath, areaPath);
  const bytes = Buffer.byteLength(formatted, "utf8");
  return { ok: true, file: `content/areas/${id}.json`, bytes };
}

export function areaEditorPlugin(): Plugin {
  return {
    name: "cloverhollow-area-editor",
    configureServer(server) {
      const rootDir = server.config.root;
      const loadSsr = async (): Promise<AreaValidators> => {
        const a: unknown = await server.ssrLoadModule("/src/content/area-parsers.ts");
        const p: unknown = await server.ssrLoadModule("/src/content/props.ts");
        const merged = { ...(isRecord(a) ? a : {}), ...(isRecord(p) ? p : {}) };
        if (!isValidators(merged)) throw new Error("Could not load area validators");
        return merged;
      };
      server.middlewares.use((req, res, next) => {
        const pathOnly = (req.url ?? "").split("?")[0] ?? "";
        if (!pathOnly.startsWith(ROUTE_PREFIX)) return next();
        const id = pathOnly.slice(ROUTE_PREFIX.length);
        if (!AREA_ID_RE.test(id)) return sendJson(res, 400, { ok: false, error: `Bad id: ${id}` });
        const areaPath = resolve(rootDir, "content", "areas", `${id}.json`);
        if (!existsSync(areaPath)) return sendJson(res, 404, { ok: false, error: `Missing ${id}` });
        if (req.method === "GET") {
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(readFileSync(areaPath, "utf8"));
          return;
        }
        if (req.method === "POST") {
          void readJsonBody(req)
            .then(async (b) => {
              const r = await saveAreaPatchToDisk(rootDir, id, b, await loadSsr());
              sendJson(res, r.ok ? 200 : r.status, r);
            })
            .catch((e: unknown) => sendJson(res, 400, { ok: false, error: errMsg(e) }));
          return;
        }
        sendJson(res, 405, { ok: false, error: `Method not allowed: ${req.method ?? "unknown"}` });
      });
    },
  };
}
