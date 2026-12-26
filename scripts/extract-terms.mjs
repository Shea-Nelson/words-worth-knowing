#!/usr/bin/env node
/**
 * Extract TERMS + SOURCES from the Words worth knowing canvas source
 * into data/terms.json. Re-run whenever the canvas source is updated.
 *
 * Usage:
 *   node scripts/extract-terms.mjs <path-to-source.tsx>
 */
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
if (!process.argv[2]) {
  console.error("Usage: node scripts/extract-terms.mjs <path-to-source.tsx>");
  process.exit(1);
}
const sourcePath = resolve(process.argv[2]);
const outPath = resolve(root, "data/terms.json");

const PDF_TAX_IDS = new Set([
  "bpn", "suntax", "fourcorners", "idr", "startoutreach", "surtaxfund", "taa", "tip",
  "tolling", "compromise", "collectallow", "stiptime", "baddebt", "usetax", "ptin",
  "taggedpdf", "pdfua", "lbl", "lbody", "pdfartifact", "objr", "notoggletooff", "maxlen",
  "pdfaa", "selstart", "strokeop", "clearance", "widgetannot", "boundingbox", "acroform",
  "combfield", "tounicodecmap", "pdfsigfield", "pdfparenttree", "incorporationbyreference",
  "dropoutink", "sigflags", "pdfmcid", "binarization", "devicecmyk", "promulgation", "internaldest",
]);
const ECON_IDS = new Set(["velocity", "quantitytheory", "jubilee", "stackelberg", "fringe"]);
const GAME_EXTRA_IDS = new Set(["deadturn", "tempo", "autobattler"]);
const MEDIA_EXTRA_IDS = new Set([
  "chiaroscuro", "illuminatedmanuscript", "urnes", "contactsheet", "chromasubsampling",
  "superresolution", "seamratio", "selfloop", "twopass", "aspectmatch",
]);

const CATEGORIES = [
  { id: "ai", label: "AI & ComfyUI", heading: "AI, prompting, and local generation", blurb: "Models, LoRAs, video generation, agent harnesses, and AI safety." },
  { id: "engineering", label: "Software & testing", heading: "Software engineering, testing, and runtime", blurb: "Architecture, verification, reliability, and web internals." },
  { id: "pdf-tax", label: "PDF, forms & tax", heading: "PDF standards, forms, and tax administration", blurb: "PDF/UA accessibility, AcroForms, imaging, and Florida DOR terms." },
  { id: "ui-media", label: "UI, audio & visual", heading: "Interfaces, audio, and visual craft", blurb: "UX readability, audio loudness, video encoding, and visual styles." },
  { id: "games", label: "Games & design", heading: "Game feel, mechanics, and pacing", blurb: "Controls, combat feel, progression, and level design." },
  { id: "security", label: "Security", heading: "Security and privacy", blurb: "Vulnerabilities, malware, cryptography, and disclosure." },
  { id: "science-econ", label: "Science & economics", heading: "Science and economics", blurb: "Physics, paleontology, energy, and macroeconomics." },
  { id: "language-logic", label: "Language & logic", heading: "Language, Scripture, and logic", blurb: "Biblical terms, rhetoric, and reasoning." },
];

function categoryOf(term) {
  if (PDF_TAX_IDS.has(term.id)) return "pdf-tax";
  if (ECON_IDS.has(term.id)) return "science-econ";
  if (GAME_EXTRA_IDS.has(term.id)) return "games";
  if (MEDIA_EXTRA_IDS.has(term.id)) return "ui-media";
  switch (term.group) {
    case "ai":
      return "ai";
    case "feel":
    case "design":
      return "games";
    case "ui":
      return "ui-media";
    case "security":
      return "security";
    case "science":
      return "science-econ";
    case "language":
    case "logic":
      return "language-logic";
    case "systems":
    case "verify":
    case "runtime":
      return "engineering";
    default:
      throw new Error(`Unknown group "${term.group}" for term ${term.id}`);
  }
}

function uniquifyIds(terms) {
  const seen = new Map();
  return terms.map((term) => {
    const count = (seen.get(term.id) ?? 0) + 1;
    seen.set(term.id, count);
    if (count === 1) return term;
    const nextId = `${term.id}-${count}`;
    console.warn(`Duplicate source id "${term.id}" → stored as "${nextId}" (${term.term})`);
    return { ...term, id: nextId, sourceId: term.id };
  });
}

const raw = await readFile(sourcePath, "utf8");
const withoutWrapper = raw
  .replace(/^<cursor_untrusted_data_1337[^>]*>\s*/, "")
  .replace(/\s*<\/cursor_untrusted_data_1337>\s*$/, "");
const withoutBanner = withoutWrapper.replace(/^Canvas[\s\S]*?\n\n/, "");
const stubbed = withoutBanner.replace(
  /import\s*\{[\s\S]*?\}\s*from\s*"grok\/canvas";/,
  `function Page() { return null; }
function Section() { return null; }
function Text() { return null; }
function Quote() { return null; }
function Segmented() { return null; }
function Select() { return null; }
function Input() { return null; }
function Rows() { return null; }
function Grid() { return null; }
function Properties() { return null; }
function Status() { return null; }
function LinkCards() { return null; }
function BackToTop() { return null; }
function useState(v) { return [v, function () {}]; }
function useMemo(fn) { return fn(); }`,
);

const bundled = await build({
  stdin: {
    contents: `${stubbed}\nexport { TERMS, SOURCES };\n`,
    loader: "tsx",
    resolveDir: dirname(sourcePath),
    sourcefile: "words_worth_knowing_source.tsx",
  },
  bundle: true,
  write: false,
  format: "esm",
  platform: "neutral",
  target: "es2022",
});

const moduleUrl = `data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString("base64")}`;
const extracted = await import(moduleUrl);
const sourceTerms = extracted.TERMS;
const sources = extracted.SOURCES;

if (!Array.isArray(sourceTerms) || sourceTerms.length !== 404) {
  throw new Error(`Expected 404 terms, got ${sourceTerms?.length}`);
}

const terms = uniquifyIds(sourceTerms).map((term, index) => {
  const source = sources[term.source];
  if (!source) throw new Error(`Missing source "${term.source}" for ${term.id}`);
  const also = term.alsoIn ? sources[term.alsoIn] : undefined;
  if (term.alsoIn && !also) throw new Error(`Missing alsoIn source "${term.alsoIn}" for ${term.id}`);
  return {
    id: term.id,
    ...(term.sourceId ? { sourceId: term.sourceId } : {}),
    term: term.term,
    group: term.group,
    category: categoryOf({ ...term, id: term.sourceId ?? term.id }),
    added: term.added,
    source: term.source,
    sourceLabel: source.label,
    sourceHref: source.href,
    ...(term.alsoIn
      ? { alsoIn: term.alsoIn, alsoInLabel: also.label, alsoInHref: also.href }
      : {}),
    meaning: term.meaning,
    example: term.example,
    ask: term.ask,
    originalIndex: index,
  };
});

const ids = terms.map((t) => t.id);
if (new Set(ids).size !== ids.length) {
  throw new Error("Duplicate IDs remain after uniquify");
}

const payload = {
  title: "Words worth knowing",
  quote: {
    text: "learn new words. you can only ask for what you can imagine",
    cite: "@poteto on X, Dec 2, 2026",
    href: "https://x.com/poteto/status/2128224903812006072",
  },
  categories: CATEGORIES,
  sources,
  terms,
};

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log(`Wrote ${terms.length} terms and ${Object.keys(sources).length} sources to ${outPath}`);
