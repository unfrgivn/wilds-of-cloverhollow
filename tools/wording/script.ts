// Gathers everything the player can read into a script a person can read through.
//   bun tools/wording/script.ts [commit]
// Lines already in the game at `commit`, the owner's last review of the wording, are left
// unmarked; everything newer has a • in front of it. Writes docs/wording/.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const REVIEWED = process.argv[2] ?? "f6489c48";
const OUT = "docs/wording";
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const words = (value: unknown): string => typeof value === "string" ? value : "";
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const load = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const git = (...args: string[]): string =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 1e8 });

/** Text as it appears on screen: no colour or wave marks, no Ink escapes. */
const plain = (text: string): string => text.replace(/\\\{\/?[a-z]+(:[^}]*)?\\\}/g, "")
  .replace(/\\(.)/g, "$1").replace(/\s+/g, " ").trim();
const before = (): string => {
  const paths = git("ls-tree", "-r", "--name-only", REVIEWED, "content").split("\n")
    .filter((path) => /\.(ink|json)$/.test(path) && !path.endsWith(".ink.json"));
  return plain(paths.map((path) => git("show", `${REVIEWED}:${path}`)).join("\n")
    .replace(/\\"/g, '"'));
};
const old = before();
let fresh = 0;
let total = 0;
/** Splits at `mark` wherever no brace is open. */
function split(text: string, mark: string): string[] {
  const out = [""];
  let open = 0;
  for (let i = 0; i < text.length; i += 1) {
    const at = text.charAt(i);
    const escaped = text.charAt(i - 1) === "\\";
    if (!escaped && at === "{") open += 1;
    if (!escaped && at === "}") open -= 1;
    if (!escaped && at === mark && open === 0) out.push("");
    else out[out.length - 1] += at;
  }
  return out;
}
/** `{now: this|that}` and `{first|later}` inside a sentence, in words. */
function spelled(text: string): string {
  const next = text.replace(/(?<!\\)\{((?:[^{}\\]|\\.)*)\}/g, (_, inner: string) => {
    const when = /^([^:"|]*(?:"[^"]*"[^:"|]*)*):(.*)$/.exec(inner);
    const parts = split(when?.[2] ?? inner, "|").map((part) => part.trim());
    if (when !== null)
      return `[if ${condition(when[1] ?? "")}: ${parts.filter(Boolean).join(" / otherwise: ")}]`;
    return parts.length > 1 ? `[${parts.filter(Boolean).join(" / next time: ")}]`
      : `<${condition(inner)}>`;
  });
  return next === text ? text : spelled(next);
}
/** One line of the script, marked when the owner has not seen it. */
function line(text: string, who = "", indent = 0): string {
  const shown = plain(spelled(text));
  const seen = old.includes(plain(text));
  total += 1;
  if (!seen) fresh += 1;
  return `${"  ".repeat(indent)}- ${seen ? "" : "• "}${who === "" ? "" : `**${who}:** `}${shown}`;
}
const title = (id: string): string => {
  const spaced = id.replace(/[_-]+/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

// ---------- where each conversation starts ----------
const places = new Map<string, string>();
const areaNames = new Map<string, string>();
for (const file of readdirSync("content/areas")) {
  const area = load(`content/areas/${file}`);
  if (!isRecord(area) || area.id === "harness") continue;
  const name = words(area.name) || title(words(area.id));
  areaNames.set(words(area.id), name);
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (isRecord(value)) {
      if (typeof value.knot === "string" && !places.has(value.knot)) places.set(value.knot, name);
      Object.values(value).forEach(walk);
    }
  };
  walk(area);
}

// ---------- the story ----------
const REWARD = /^(gift|heal|buy|trade|feed):?\s*(.*)$/;
/** What a tag tells a reader: who is speaking, and anything they hand over. */
function tagged(raw: string): { text: string; who: string; gives: string } {
  const [text = "", ...tags] = raw.split(/(?<!\\)#\s*/);
  const who = tags.find((tag) => tag.startsWith("speaker:"))?.slice(8).trim() ?? "";
  const gives = tags.map((tag) => REWARD.exec(tag.trim())).filter((hit) => hit !== null)
    .map((hit) => `${hit[1]} ${hit[2]}`.trim()).join(", ");
  return { text, who, gives };
}
const condition = (raw: string): string => raw.replace(/calmed\("([^"]+)"\)/g, "$1 is calm")
  .replace(/withParty\("([^"]+)"\)/g, "$1 is along").replace(/_/g, " ").replace(/\(\)/g, "")
  .replace(/^not (\S.*? is (calm|along))$/, "before $1").trim();

/** `{when: one|other}` filling a line. Longer branches have heads and tails of their own. */
const WHOLE = /^(?:-\s*)?\{([^{}:"|]*(?:"[^"]*"[^{}:"|]*)*):\s*(.+)\}\s*$/;
/** Drops a condition that leads to nothing said. */
const spare = (rows: string[]): string[] => rows.filter((row, index) => {
  if (!/^\s*- _(If|Otherwise).*:_$/.test(row)) return true;
  const deep = (one: string): number => one.length - one.trimStart().length;
  const next = rows[index + 1];
  return next !== undefined && next !== "" && deep(next) > deep(row);
});

function story(path: string): string {
  const out: string[] = [];
  let knot = "";
  let inFunction = false;
  const say = (raw: string, depth: number): void => {
    const inline = WHOLE.exec(raw);
    if (inline !== null) {
      const spoken = split(inline[2] ?? "", "|").map((one) => one.trim());
      spoken.forEach((one, index) => {
        if (one === "" || one.startsWith("->")) return;
        out.push(`${"  ".repeat(depth)}- _${index === 0 ? `If ${condition(inline[1] ?? "")}`
          : "Otherwise"}:_`);
        say(one, depth + 1);
      });
      return;
    }
    const { text: whole, who, gives } = tagged(raw);
    const text = whole.replace(/(?<!\\)->\s*[\w.]+/g, "");
    if (!/[A-Za-z]/.test(text)) return;
    out.push(line(text, who, depth) + (gives === "" ? "" : ` _(${gives})_`));
  };
  for (const row of readFileSync(path, "utf8").split("\n")) {
    const raw = row.trim();
    const depth = Math.min(3, Math.floor((row.length - row.trimStart().length) / 4));
    if (raw === "" || raw.startsWith("//") || /^(~|VAR|LIST|CONST|EXTERNAL|INCLUDE|->)/.test(raw))
      continue;
    const head = /^={2,}\s*(function\s+)?(\w+)/.exec(raw);
    if (head !== null) {
      inFunction = head[1] !== undefined; knot = head[2] ?? "";
      if (!inFunction) {
        const place = places.get(knot);
        out.push("", `### ${title(knot)}${place === undefined ? "" : ` (${place})`}`, "");
      }
      continue;
    }
    if (inFunction) continue;
    const stitch = /^=\s*(\w+)/.exec(raw);
    if (stitch !== null) { out.push(`- _${title(stitch[1] ?? "")}:_`); continue; }
    const pick = /^[*+]+\s*(?:\{(.+?)\}\s*)?\[(.+?)\]\s*(.*)$/.exec(raw);
    if (pick !== null) {
      const when = pick[1] === undefined ? "" : ` _(if ${condition(pick[1])})_`;
      out.push(line(tagged(pick[2] ?? "").text, "Choice", depth) + when);
      if (pick[3] !== undefined) say(pick[3], depth + 1);
      continue;
    }
    // `{when: one|other}` on one line, then the heads and tails of longer branches.
    if (WHOLE.test(raw)) { say(raw, depth); continue; }
    const branch = /^(?:-\s*|\{\s*)([^{}#:"|]*(?:"[^"]*"[^{}#:"|]*)*):\s*(.*)$/.exec(raw);
    const closes = /^(?:-\s*)?\{/.test(raw) && split(raw.replace(/^-\s*/, ""), "#")[0]
      ?.includes("}") === true;
    if (branch !== null && !closes && !/speaker/.test(branch[1] ?? "")) {
      const when = condition(branch[1] ?? "");
      if (!/^\s*->/.test(branch[2] ?? "") || (branch[2] ?? "") === "")
        out.push(`${"  ".repeat(depth)}- _${when === "else" ? "Otherwise" : `If ${when}`}:_`);
      if (!/^->/.test(branch[2] ?? "")) say(branch[2] ?? "", depth + 1);
      continue;
    }
    say(raw.replace(/^-\s+(?!>)/, "").replace(/->\s*\w+(\.\w+)?\s*$/, ""), depth);
  }
  return spare(spare(out)).join("\n");
}

// ---------- fights, bubbles and things ----------
const TEXT_KEYS = new Set(["title", "calmTitle", "blurb", "trophyName", "summary", "description",
  "flavor", "line", "name", "label", "calmName", "source", "region", "shortLabel", "bloomName"]);
// A fight hides the line that reads it out until the reward, so nobody sees these.
const UNSEEN = new Set(["hints", "surprise", "oldFriends", "together", "fluteAssist",
  "lassoAssist", "talk", "firstTouch"]);
/** Every readable string in a piece of content. Under `lines`, every key is something said. */
function readable(value: unknown, spoken: boolean, key = "", said = false): string[] {
  if (typeof value === "string")
    return /[A-Za-z]{2}/.test(value) ? [line(value, title(key))] : [];
  if (Array.isArray(value)) return value.flatMap((item) =>
    typeof item === "string" && !said ? [] : readable(item, spoken, key, said));
  if (!isRecord(value)) return [];
  return Object.entries(value).flatMap(([name, child]) => UNSEEN.has(name) ? []
    : typeof child === "string" ? (said || TEXT_KEYS.has(name) ? readable(child, spoken, name) : [])
      : readable(child, spoken, name, said || name === "rewards" || (name === "lines" && spoken)));
}

const critters = (): string[] => readdirSync("content/critters").flatMap((file) => {
  const critter = load(`content/critters/${file}`);
  return isRecord(critter)
    ? [line(`${words(critter.name)}, then ${words(critter.calmName)}`)] : [];
});

function bubbles(): string {
  const all = load("content/npc-profiles.json");
  if (!isRecord(all)) return "";
  const profiles = list(all.profiles).filter(isRecord);
  const names = new Map(profiles.map((who) => [words(who.id), words(who.name)]));
  const named = (id: unknown): string => names.get(words(id)) ?? title(words(id));
  const talk = (heading: string, key: string): string[] => ["", `## ${heading}`, "",
    ...list(all[key]).filter(isRecord).flatMap((item) => {
      const speakers = list(item.speakers);
      const said = list(item.turns).filter(isRecord).map((turn) =>
        line(words(turn.text), named(turn.speaker)));
      const lines = list(item.lines).map((text, index) =>
        line(words(text), named(speakers[index % Math.max(1, speakers.length)])));
      const place = areaNames.get(words(item.area)) ?? "Anywhere";
      return ["", `_${place}, ${title(words(item.id)).toLowerCase()}:_`, "", ...said, ...lines];
    })];
  return ["## What people say as Fae walks by", ...profiles.flatMap((who) => ["",
    `### ${words(who.name)}`, "", ...list(who.rules).filter(isRecord).map((rule) =>
      line(words(rule.text), title(words(rule.id))))]),
  ...talk("Neighbours talking to each other", "banter"),
  ...talk("Friends talking on the way", "partyBanter"),
  ...talk("When Fae uses a tool", "toolEvents")].join("\n");
}

function things(): string {
  const files: [string, string][] = [
    ["Fights: commands, feelings and rewards", "battle"], ["Skills", "skills"],
    ["Dream rematches", "encore"], ["Minigames", "arcade"], ["Garden and workbench", "garden"],
    ["Treats", "treats"], ["Charm pins", "badges"], ["Prizes", "prizes"], ["Stickers", "stickers"],
    ["Lands", "lands"]];
  const out = files.flatMap(([heading, file]) =>
    ["", `## ${heading}`, "", ...readable(load(`content/${file}.json`), file === "arcade")]);
  return ["## Critters, fizzy and then calm", "", ...critters(), ...out, "", "## Places", "",
    ...[...areaNames.values()].map((name) => line(name))]
    .join("\n");
}

const ACTS = ["act1_morning", "act1_school", "exp_act1", "act2_bay", "exp_act2", "act3_pass",
  "exp_act3", "act4_forest", "exp_act4"];
const ACT_NAMES: Readonly<Record<string, string>> = {
  act1_morning: "Act 1: the morning", act1_school: "Act 1: school", exp_act1: "Act 1: side trips",
  act2_bay: "Act 2: Bubblegum Bay", exp_act2: "Act 2: side trips",
  act3_pass: "Act 3: Pinecone Pass", exp_act3: "Act 3: side trips",
  act4_forest: "Act 4: the Enchanted Forest", exp_act4: "Act 4: side trips",
};
const part = (folder: string, names: string[]): string => names.map((name) =>
  `## ${ACT_NAMES[name] ?? title(name)}\n${story(
    `content/story/${folder}/${name}.ink`)}`).join("\n\n");
const inkIn = (folder: string): string[] => readdirSync(`content/story/${folder}`)
  .filter((file) => file.endsWith(".ink")).map((file) => file.slice(0, -4));
const PARTS: [string, string, () => string][] = [
  ["1-story", "The story, in order", () => part("chapters", ACTS)],
  ["2-friends", "Friends, homes and heart-to-hearts", () => part("party", inkIn("party"))],
  ["3-town", "Townspeople, shops and errands", () => part("town", inkIn("town"))],
  ["4-journal-and-travel", "Journal notes, travel, gems and the arcade",
    () => part("systems", inkIn("systems"))],
  ["5-walking-by", "Little speech bubbles", bubbles],
  ["6-things", "Names and descriptions of things", things],
];
mkdirSync(OUT, { recursive: true });
const contents = PARTS.map(([file, heading, make]) => {
  const [lines, unseen] = [total, fresh];
  const body = make();
  writeFileSync(`${OUT}/${file}.md`, `# ${heading}\n\nA • marks a line the owner has not `
    + `reviewed. Made by \`bun tools/wording/script.ts\`; edit the game's files, not this one.\n`
    + `\n${body.trim()}\n`);
  return `| [${heading}](${file}.md) | ${total - lines} | ${fresh - unseen} |`;
});
writeFileSync(`${OUT}/README.md`, `# Everything the game says\n\nFor reading through. A • marks `
  + "a line added or changed since the owner's last review of the wording (2026-10-06, "
  + "Milestones 9 to 15).\n\n| Part | Lines | Not reviewed |\n| --- | --- | --- |\n"
  + `${contents.join("\n")}\n| **All** | **${total}** | **${fresh}** |\n\n`
  + "Not here: button and menu labels, toasts, and the journal pages written in code.\n"
  + "Left out on purpose: what critters, skills and treats say in a fight (about 1,000 lines). "
  + "Since fights\nmoved to the wool arena nothing shows them.\n\n"
  + "To refresh it after the wording changes, run `bun tools/wording/script.ts`.\n");
console.log(`${total} lines, ${fresh} not reviewed`);
