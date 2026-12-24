export type CategoryId =
  | "ai"
  | "engineering"
  | "pdf-tax"
  | "ui-media"
  | "games"
  | "security"
  | "science-econ"
  | "language-logic";

export type ViewId = "learning" | "starred" | "known" | CategoryId;

export type SortId = "original" | "newest" | "az" | "mastered";

export type Density = "cards" | "compact";

export type Category = {
  id: CategoryId;
  label: string;
  heading: string;
  blurb: string;
};

export type Term = {
  id: string;
  sourceId?: string;
  term: string;
  group: string;
  category: CategoryId;
  added: string;
  source: string;
  sourceLabel: string;
  sourceHref: string;
  alsoIn?: string;
  alsoInLabel?: string;
  alsoInHref?: string;
  meaning: string;
  example: string;
  ask: string;
  originalIndex: number;
};

export type GlossaryData = {
  title: string;
  quote: { text: string; cite: string; href: string };
  categories: Category[];
  sources: Record<string, { label: string; href: string }>;
  terms: Term[];
};

export type Progress = {
  version: 1;
  known: Record<string, string>;
  starred: string[];
};
