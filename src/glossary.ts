import glossary from "../data/terms.json";
import type { CategoryId, GlossaryData, SortId, Term } from "./types";

export const data = glossary as GlossaryData;
export const TERMS = data.terms;
export const CATEGORIES = data.categories;
export const VALID_IDS = new Set(TERMS.map((term) => term.id));
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((category) => [category.id, category])) as Record<
  CategoryId,
  (typeof CATEGORIES)[number]
>;

export function parseAdded(value: string) {
  const stamp = Date.parse(value);
  return Number.isNaN(stamp) ? 0 : stamp;
}

export function matchesQuery(term: Term, query: string) {
  if (!query) return true;
  const haystack = [
    term.term,
    term.meaning,
    term.example,
    term.ask,
    CATEGORY_BY_ID[term.category].label,
    term.sourceLabel,
    term.alsoInLabel ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

export function sortTerms(terms: Term[], sort: SortId, known: Record<string, string>) {
  const copy = [...terms];
  if (sort === "az") {
    copy.sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: "base" }));
  } else if (sort === "newest") {
    copy.sort((a, b) => parseAdded(b.added) - parseAdded(a.added) || a.originalIndex - b.originalIndex);
  } else if (sort === "mastered") {
    copy.sort((a, b) => (known[b.id] ?? "").localeCompare(known[a.id] ?? "") || a.term.localeCompare(b.term));
  } else {
    copy.sort((a, b) => a.originalIndex - b.originalIndex);
  }
  return copy;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}
