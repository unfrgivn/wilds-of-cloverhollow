// Static offline catalog for authoring sheets.
//
// Usage: bun tools/workshop/workshop.mjs
//
// Reads parsed game content, asks the cast and scene sheet builders for their
// records, validates ids, and writes:
//   art/scratch/workshop/index.html
//   art/scratch/workshop/<kind>-<id>.html
//
// Open index.html directly in a browser: everything is local and dependency-free.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadContent } from "../../src/content/load.ts";
import { castSheets } from "./workshop-cast.mjs";
import { sceneSheets } from "./workshop-scenes.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const OUTPUT_DIR = join(ROOT, "art/scratch/workshop");
const STYLESHEET_HREF = "../../../tools/workshop/workshop.css";
const KINDS = ["scene", "character", "foe"];
const KIND_LABEL = { scene: "Scene", character: "Character", foe: "Foe" };
const KIND_PLURAL = { scene: "Scenes", character: "Characters", foe: "Foes" };
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const GENERATED_PAGE_PATTERN = /^(?:index\.html|(?:scene|character|foe)-[^/]+\.html)$/;
const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

function describeValue(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  return typeof value;
}

function showValue(value) {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  return typeof value === "undefined" ? "undefined" : describeValue(value);
}

function cleanTags(value, where, errors) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    errors.push(`${where} must be an array of strings`);
    return [];
  }
  const tags = [];
  for (const [index, item] of value.entries()) {
    if (typeof item !== "string") {
      errors.push(`${where}[${index}] must be a string`);
      continue;
    }
    const tag = item.trim();
    if (tag !== "" && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function collectRecords(source, rawRecords, errors) {
  if (!Array.isArray(rawRecords)) {
    errors.push(`${source} must return an array (got ${describeValue(rawRecords)})`);
    return [];
  }
  const records = [];
  rawRecords.forEach((raw, index) => {
    const where = `${source}[${index}]`;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
      errors.push(`${where} must be a sheet record object`);
      return;
    }
    const kind = raw.kind;
    if (!KINDS.includes(kind)) {
      errors.push(`${where}: kind must be one of ${KINDS.join(", ")} (got ${showValue(kind)})`);
      return;
    }
    const rawId = raw.id;
    if (typeof rawId !== "string" || rawId.trim() === "") {
      errors.push(`${where} (${kind}): missing id`);
      return;
    }
    const id = rawId.trim();
    if (!ID_PATTERN.test(id)) {
      errors.push(`${where} (${kind}): invalid id ${JSON.stringify(id)}; use a filename-safe slug`);
      return;
    }
    const label = `${where} (${kind}-${id})`;
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    if (name === "") errors.push(`${label}: missing name`);
    if (typeof raw.html !== "string") errors.push(`${label}: html must be a string`);
    const roles = cleanTags(raw.roles, `${label} roles`, errors);
    const areas = cleanTags(raw.areas, `${label} areas`, errors);
    records.push({
      kind,
      id,
      name: name === "" ? id : name,
      roles,
      areas,
      html: typeof raw.html === "string" ? raw.html : "",
      source,
      index,
    });
  });
  return records;
}

function validateUniqueIds(records, errors) {
  const seen = new Map();
  for (const record of records) {
    const key = `${record.kind}-${record.id}`.toLowerCase();
    const first = seen.get(key);
    if (first !== undefined) {
      errors.push(
        `duplicate id ${JSON.stringify(record.id)} for kind "${record.kind}" at ` +
        `${record.source}[${record.index}]; already defined at ${first.source}[${first.index}]`,
      );
      continue;
    }
    seen.set(key, record);
  }
}

function sortRecords(records) {
  return records
    .map((record, order) => ({ record, order }))
    .sort((left, right) => {
      const kindDiff =
        KINDS.indexOf(left.record.kind) - KINDS.indexOf(right.record.kind);
      if (kindDiff !== 0) return kindDiff;
      return (
        collator.compare(left.record.name, right.record.name) ||
        collator.compare(left.record.id, right.record.id) ||
        left.order - right.order
      );
    })
    .map((entry) => entry.record);
}

function renderTagList(tags) {
  if (tags.length === 0) return `<span class="tag-empty">None</span>`;
  return tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
}

function renderCard(record) {
  const searchText = [
    KIND_LABEL[record.kind],
    KIND_PLURAL[record.kind],
    record.kind,
    record.name,
    record.id,
    ...record.roles,
    ...record.areas,
  ]
    .join(" ")
    .toLowerCase();
  return `        <article class="card" data-kind="${record.kind}" data-search="${escapeHtml(searchText)}">
          <div class="card-top">
            <span class="kind-badge kind-${record.kind}">${KIND_LABEL[record.kind]}</span>
            <code class="card-id">${escapeHtml(record.id)}</code>
          </div>
          <h2 class="card-title"><a href="${record.kind}-${record.id}.html">${escapeHtml(record.name)}</a></h2>
          <dl class="card-meta">
            <div class="meta-row">
              <dt>Roles</dt>
              <dd>${renderTagList(record.roles)}</dd>
            </div>
            <div class="meta-row">
              <dt>Areas</dt>
              <dd>${renderTagList(record.areas)}</dd>
            </div>
          </dl>
          <p class="card-open" aria-hidden="true">Open sheet <span class="card-arrow">→</span></p>
        </article>`;
}

function renderIndex(records) {
  const counts = {};
  for (const kind of KINDS) {
    counts[kind] = records.filter((record) => record.kind === kind).length;
  }
  const total = records.length;
  const totalLabel = `${total} ${total === 1 ? "sheet" : "sheets"}`;
  const filterButtons = [
    `<button type="button" class="filter-button" data-filter="all" aria-pressed="true">All <span class="count">${total}</span></button>`,
    ...KINDS.map(
      (kind) =>
        `<button type="button" class="filter-button" data-filter="${kind}" aria-pressed="false">${KIND_PLURAL[kind]} <span class="count">${counts[kind]}</span></button>`,
    ),
  ].join("\n            ");
  const cards = records.map(renderCard).join("\n");
  const emptyHidden = records.length === 0 ? "" : " hidden";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Workshop catalog · Cloverhollow</title>
  <link rel="stylesheet" href="${STYLESHEET_HREF}">
</head>
<body class="catalog">
  <a class="skip-link" href="#catalog">Skip to catalog</a>
  <header class="catalog-header">
    <p class="eyebrow">Cloverhollow authoring</p>
    <h1>Workshop catalog</h1>
    <p class="lede">Scene, character and foe reference sheets for building the world. Search names, ids, roles and areas, or narrow the list by category.</p>
  </header>
  <main class="catalog-main">
    <section class="controls" aria-label="Search and filter sheets">
      <div class="search-field">
        <label for="catalog-search">Search sheets</label>
        <div class="search-input-wrap">
          <svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/>
            <path d="m16.5 16.5 4.2 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <input id="catalog-search" type="search" placeholder="Name, id, role or area" autocomplete="off" spellcheck="false" aria-describedby="catalog-help" aria-keyshortcuts="/">
        </div>
        <p id="catalog-help" class="hint">Press <kbd>/</kbd> to search and <kbd>Esc</kbd> to clear. Matches name, id, role and area.</p>
      </div>
      <div class="filter-bar">
        <div class="category-filters" role="group" aria-label="Filter by category">
            ${filterButtons}
        </div>
        <p class="result-count" id="result-count" role="status" aria-live="polite">Showing ${totalLabel}</p>
      </div>
    </section>
    <noscript>
      <p class="noscript">Search and category filters need JavaScript. Every sheet is listed below.</p>
    </noscript>
    <section id="catalog" class="catalog" aria-label="Sheets">
      <div class="cards" id="cards">
${cards}
      </div>
      <div class="empty-state" id="empty-state"${emptyHidden}>
        <h2>No sheets found</h2>
        <p>Try a different search or category filter.</p>
        <button type="button" class="filter-button" id="reset-filters">Clear filters</button>
      </div>
    </section>
  </main>
  <script>
    (() => {
      const cards = Array.from(document.querySelectorAll(".card"));
      const search = document.getElementById("catalog-search");
      const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
      const resultCount = document.getElementById("result-count");
      const emptyState = document.getElementById("empty-state");
      const cardsGrid = document.getElementById("cards");
      const resetButton = document.getElementById("reset-filters");
      if (!search || !resultCount || !emptyState || !cardsGrid) return;
      const total = cards.length;
      let category = "all";

      function plural(count) {
        return count === 1 ? "sheet" : "sheets";
      }

      function applyFilters() {
        const tokens = search.value.trim().toLowerCase().split(/\\s+/).filter(Boolean);
        let visible = 0;
        for (const card of cards) {
          const kindMatches = category === "all" || card.dataset.kind === category;
          const haystack = card.dataset.search || "";
          const queryMatches = tokens.every((token) => haystack.includes(token));
          const show = kindMatches && queryMatches;
          card.hidden = !show;
          if (show) visible += 1;
        }
        cardsGrid.hidden = visible === 0;
        emptyState.hidden = visible !== 0;
        const filtered = tokens.length > 0 || category !== "all";
        resultCount.textContent = filtered
          ? "Showing " + visible + " of " + total + " " + plural(total)
          : "Showing all " + total + " " + plural(total);
      }

      function setCategory(next) {
        category = next;
        for (const button of filterButtons) {
          const active = button.dataset.filter === category;
          button.setAttribute("aria-pressed", active ? "true" : "false");
        }
        applyFilters();
      }

      function resetFilters() {
        search.value = "";
        setCategory("all");
        search.focus();
      }

      for (const button of filterButtons) {
        button.addEventListener("click", () => {
          const next = button.dataset.filter;
          if (next) setCategory(next);
        });
      }
      if (resetButton) resetButton.addEventListener("click", resetFilters);
      search.addEventListener("input", applyFilters);
      search.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && search.value !== "") {
          event.preventDefault();
          search.value = "";
          applyFilters();
        }
      });
      document.addEventListener("keydown", (event) => {
        if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
        const target = event.target;
        const tagName = target && target.tagName ? target.tagName : "";
        const isEditing = tagName === "INPUT" || tagName === "TEXTAREA" ||
          tagName === "SELECT" || Boolean(target && target.isContentEditable);
        if (isEditing) return;
        event.preventDefault();
        search.focus();
        search.select();
      });
      applyFilters();
    })();
  </script>
</body>
</html>
`;
}

function renderSheet(record) {
  const title = `${record.name} · ${KIND_LABEL[record.kind]} · Cloverhollow Workshop`;
  const facts = [];
  if (record.roles.length > 0) {
    facts.push(
      `<div class="sheet-fact"><dt>Roles</dt><dd>${renderTagList(record.roles)}</dd></div>`,
    );
  }
  if (record.areas.length > 0) {
    facts.push(
      `<div class="sheet-fact"><dt>Areas</dt><dd>${renderTagList(record.areas)}</dd></div>`,
    );
  }
  const factsHtml =
    facts.length > 0 ? `\n    <dl class="sheet-facts">${facts.join("")}</dl>` : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="${STYLESHEET_HREF}">
</head>
<body class="sheet">
  <a class="skip-link" href="#main">Skip to sheet</a>
  <header class="sheet-header">
    <nav class="sheet-nav" aria-label="Breadcrumb">
      <a class="back-link" href="index.html"><span aria-hidden="true">←</span> Back to catalog</a>
    </nav>
    <p class="eyebrow">
      <span class="kind-badge kind-${record.kind}">${KIND_LABEL[record.kind]}</span>
      <code class="sheet-id">${escapeHtml(record.id)}</code>
    </p>
    <h1>${escapeHtml(record.name)}</h1>${factsHtml}
  </header>
  <main class="sheet-main" id="main">
    <article class="sheet-content">
${record.html}
    </article>
  </main>
</body>
</html>
`;
}

async function main() {
  const { world } = loadContent();
  const cast = await castSheets(world);
  if (!Array.isArray(cast)) {
    throw new Error(`castSheets must return an array (got ${describeValue(cast)})`);
  }
  const scenes = await sceneSheets(world, cast);

  const errors = [];
  const records = [
    ...collectRecords("castSheets", cast, errors),
    ...collectRecords("sceneSheets", scenes, errors),
  ];
  validateUniqueIds(records, errors);

  if (errors.length > 0) {
    process.stderr.write(
      `Workshop catalog validation failed:\n${errors.map((error) => `- ${error}`).join("\n")}\n`,
    );
    process.exitCode = 1;
    return;
  }

  const ordered = sortRecords(records);
  mkdirSync(OUTPUT_DIR, { recursive: true });
  // Drop pages from earlier runs so removed records do not linger in the catalog.
  for (const entry of readdirSync(OUTPUT_DIR, { withFileTypes: true })) {
    if (entry.isFile() && GENERATED_PAGE_PATTERN.test(entry.name)) {
      rmSync(join(OUTPUT_DIR, entry.name), { force: true });
    }
  }
  for (const record of ordered) {
    const filename = `${record.kind}-${record.id}.html`;
    writeFileSync(join(OUTPUT_DIR, filename), renderSheet(record), "utf8");
  }
  writeFileSync(join(OUTPUT_DIR, "index.html"), renderIndex(ordered), "utf8");

  const counts = KINDS.map((kind) => {
    const count = ordered.filter((record) => record.kind === kind).length;
    const label = count === 1 ? KIND_LABEL[kind] : KIND_PLURAL[kind];
    return `${count} ${label.toLowerCase()}`;
  }).join(", ");
  process.stdout.write(
    `Workshop catalog: ${ordered.length} sheets (${counts})\n` +
    `Index: art/scratch/workshop/index.html\n`,
  );
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
