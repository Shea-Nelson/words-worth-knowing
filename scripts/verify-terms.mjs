#!/usr/bin/env node
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(await readFile(resolve(root, "data/terms.json"), "utf8"));
const sourcePath = process.argv[2] ?? null;

const errors = [];
const terms = data.terms ?? [];
const sources = data.sources ?? {};

const REQUIRED_FIELDS = ["id", "term", "category", "meaning", "example", "ask", "source", "sourceLabel"];
const ALLOWED_FIELDS = new Set([
  "id",
  "sourceId",
  "term",
  "group",
  "category",
  "added",
  "source",
  "sourceLabel",
  "sourceHref",
  "alsoIn",
  "alsoInLabel",
  "alsoInHref",
  "meaning",
  "example",
  "ask",
  "originalIndex",
]);

if (terms.length < 404) errors.push(`Expected at least 404 terms, found ${terms.length}`);

const ids = terms.map((t) => t.id);
const unique = new Set(ids);
if (unique.size !== ids.length) errors.push("Duplicate term IDs found");

const names = new Map();
for (const term of terms) {
  const name = String(term.term ?? "")
    .trim()
    .toLowerCase();
  if (!name) continue;
  const seen = names.get(name) ?? [];
  seen.push(term.id);
  names.set(name, seen);
}
for (const [name, termIds] of names) {
  if (termIds.length > 1) {
    errors.push(`Duplicate term name "${name}" used by ${termIds.join(", ")}`);
  }
}

for (const term of terms) {
  for (const field of REQUIRED_FIELDS) {
    if (!term[field] && term[field] !== "") errors.push(`Term ${term.id} missing ${field}`);
  }
  for (const field of Object.keys(term)) {
    if (!ALLOWED_FIELDS.has(field)) errors.push(`Term ${term.id} has unknown field ${field}`);
  }
  if (!(term.source in sources)) errors.push(`Term ${term.id} source ${term.source} missing from sources map`);
  if (sources[term.source] && sources[term.source].href !== term.sourceHref) {
    errors.push(`Term ${term.id} sourceHref does not match sources map`);
  }
  if (sources[term.source] && sources[term.source].label !== term.sourceLabel) {
    errors.push(`Term ${term.id} sourceLabel does not match sources map`);
  }
  if (term.alsoIn) {
    if (!(term.alsoIn in sources)) errors.push(`Term ${term.id} alsoIn ${term.alsoIn} missing`);
    if (sources[term.alsoIn] && sources[term.alsoIn].href !== term.alsoInHref) {
      errors.push(`Term ${term.id} alsoInHref mismatch`);
    }
  }
}

if (sourcePath && existsSync(sourcePath)) {
  const before = await readFile(resolve(root, "data/terms.json"), "utf8");
  const extract = spawnSync(process.execPath, [resolve(root, "scripts/extract-terms.mjs"), sourcePath], {
    encoding: "utf8",
  });
  if (extract.status !== 0) {
    errors.push(`Re-extract failed: ${extract.stderr || extract.stdout}`);
  } else {
    const fresh = JSON.parse(await readFile(resolve(root, "data/terms.json"), "utf8"));
    if (fresh.terms.length < 404) errors.push("Re-extract lost terms");
    if (JSON.stringify(fresh) !== JSON.stringify(JSON.parse(before))) {
      errors.push("Re-extract changed terms.json; data drifted from source");
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(
  `Verified ${terms.length} terms, ${unique.size} unique IDs, ${names.size} unique names, ${Object.keys(sources).length} sources.`,
);
