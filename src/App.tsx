import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import glossary from "../data/terms.json";
import {
  emptyProgress,
  exportProgress,
  loadProgress,
  normalizeProgress,
  saveProgress,
} from "./progress";
import { applyThemePref, cycleThemePref, readThemePref, resolvedTheme, type ThemePref } from "./theme";
import type { CategoryId, Density, GlossaryData, Progress, SortId, Term, ViewId } from "./types";

const data = glossary as GlossaryData;
const TERMS = data.terms;
const CATEGORIES = data.categories;
const VALID_IDS = new Set(TERMS.map((term) => term.id));
const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((category) => [category.id, category])) as Record<
  CategoryId,
  (typeof CATEGORIES)[number]
>;

type ToastState = {
  message: string;
  undo?: () => void;
} | null;

type FlashState = {
  ids: string[];
  index: number;
  revealed: boolean;
  title: string;
} | null;

function parseAdded(value: string) {
  const stamp = Date.parse(value);
  return Number.isNaN(stamp) ? 0 : stamp;
}

function matchesQuery(term: Term, query: string) {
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

function sortTerms(terms: Term[], sort: SortId, known: Record<string, string>) {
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

async function copyText(text: string) {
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

export default function App() {
  const [progress, setProgress] = useState<Progress>(() => loadProgress(VALID_IDS));
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ViewId>("learning");
  const [knownCategory, setKnownCategory] = useState<CategoryId | "all">("all");
  const [sort, setSort] = useState<SortId>("original");
  const [density, setDensity] = useState<Density>("cards");
  const [themePref, setThemePref] = useState<ThemePref>(() => readThemePref());
  const [toast, setToast] = useState<ToastState>(null);
  const [flash, setFlash] = useState<FlashState>(null);
  const [surpriseId, setSurpriseId] = useState<string | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number>(0);

  const knownCount = Object.keys(progress.known).length;
  const starredSet = useMemo(() => new Set(progress.starred), [progress.starred]);
  const q = query.trim().toLowerCase();
  const percentValue = (knownCount / TERMS.length) * 100;
  const percentLabel =
    knownCount === 0 ? "0%" : knownCount === TERMS.length ? "100%" : `${percentValue.toFixed(1)}%`;

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    applyThemePref(themePref);
  }, [themePref]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readThemePref() === "system") applyThemePref("system");
    };
    media.addEventListener("change", onChange);
    const onStorage = (event: StorageEvent) => {
      if (event.key === "color-scheme") setThemePref(readThemePref());
      if (event.key === "words-worth-knowing:progress") setProgress(loadProgress(VALID_IDS));
    };
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5200);
    return () => window.clearTimeout(toastTimer.current);
  }, [toast]);

  const remainingByCategory = useMemo(() => {
    const counts = Object.fromEntries(CATEGORIES.map((category) => [category.id, 0])) as Record<CategoryId, number>;
    for (const term of TERMS) {
      if (!progress.known[term.id]) counts[term.category] += 1;
    }
    return counts;
  }, [progress.known]);

  const knownByCategory = useMemo(() => {
    const counts = Object.fromEntries(CATEGORIES.map((category) => [category.id, 0])) as Record<CategoryId, number>;
    for (const term of TERMS) {
      if (progress.known[term.id]) counts[term.category] += 1;
    }
    return counts;
  }, [progress.known]);

  const visible = useMemo(() => {
    const filtered = TERMS.filter((term) => {
      const known = Boolean(progress.known[term.id]);
      if (view === "known") {
        if (!known) return false;
        if (knownCategory !== "all" && term.category !== knownCategory) return false;
      } else if (view === "starred") {
        if (!starredSet.has(term.id)) return false;
      } else if (view === "learning") {
        if (known) return false;
      } else {
        if (known || term.category !== view) return false;
      }
      return matchesQuery(term, q);
    });
    const activeSort = view === "known" && sort === "original" ? "mastered" : sort;
    return sortTerms(filtered, activeSort, progress.known);
  }, [view, knownCategory, progress.known, starredSet, q, sort]);

  function showToast(message: string, undo?: () => void) {
    setToast({ message, undo });
  }

  function setKnown(id: string, known: boolean, announce = true) {
    setProgress((current) => {
      const nextKnown = { ...current.known };
      if (known) nextKnown[id] = new Date().toISOString();
      else delete nextKnown[id];
      return { ...current, known: nextKnown };
    });
    if (!announce) return;
    const term = TERMS.find((item) => item.id === id);
    if (!term) return;
    showToast(known ? "Moved to Known" : "Restored to learning", () => {
      setKnown(id, !known, false);
      setToast(null);
    });
  }

  function toggleStar(id: string) {
    setProgress((current) => {
      const starred = current.starred.includes(id)
        ? current.starred.filter((item) => item !== id)
        : [...current.starred, id];
      return { ...current, starred };
    });
  }

  function surprise() {
    const pool = TERMS.filter((term) => !progress.known[term.id]);
    if (!pool.length) {
      showToast("Every word is already in Known.");
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setView("learning");
    setQuery("");
    setSurpriseId(pick.id);
    window.setTimeout(() => {
      document.getElementById(`term-${pick.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  }

  function openFlash(kind: "learning" | "known" | "starred" | "visible") {
    let ids: string[] = [];
    let title = "Quick review";
    if (kind === "known") {
      ids = TERMS.filter((term) => progress.known[term.id]).map((term) => term.id);
      title = "Review Known";
    } else if (kind === "starred") {
      ids = progress.starred.filter((id) => VALID_IDS.has(id));
      title = "Starred practice";
    } else if (kind === "visible") {
      ids = visible.map((term) => term.id);
      title = view === "known" ? "Review Known" : "Review this list";
    } else {
      ids = TERMS.filter((term) => !progress.known[term.id]).map((term) => term.id);
      title = "Still learning";
    }
    if (!ids.length) {
      showToast("No words in that review set yet.");
      return;
    }
    setFlash({ ids, index: 0, revealed: false, title });
  }

  function downloadBackup() {
    const blob = new Blob([JSON.stringify(exportProgress(progress), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "words-worth-knowing-progress.json";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Progress exported.");
  }

  async function importBackup(file: File) {
    try {
      const parsed = JSON.parse(await file.text());
      const next = normalizeProgress(parsed, VALID_IDS);
      setProgress(next);
      showToast(`Imported ${Object.keys(next.known).length} known words.`);
    } catch {
      showToast("That file could not be imported.");
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        if (flash) setFlash(null);
        else if (backupOpen) setBackupOpen(false);
        else if (resetOpen) setResetOpen(false);
        else if (query) setQuery("");
        else if (surpriseId) setSurpriseId(null);
      }
      if (!flash) return;
      if (event.key === " " || event.key === "Spacebar") {
        event.preventDefault();
        setFlash((current) => (current ? { ...current, revealed: !current.revealed } : current));
      }
      if (event.key === "ArrowRight") {
        setFlash((current) =>
          current ? { ...current, index: Math.min(current.ids.length - 1, current.index + 1), revealed: false } : current,
        );
      }
      if (event.key === "ArrowLeft") {
        setFlash((current) =>
          current ? { ...current, index: Math.max(0, current.index - 1), revealed: false } : current,
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flash, backupOpen, resetOpen, query, surpriseId]);

  const flashTerm = flash ? TERMS.find((term) => term.id === flash.ids[flash.index]) : undefined;
  const surpriseTerm = surpriseId ? TERMS.find((term) => term.id === surpriseId) : undefined;
  const renderedTheme = resolvedTheme(themePref);

  return (
    <>
      <header className="site">
        <div className="wrap header-row">
          <div className="brand-block">
            <p className="kicker">Personal glossary</p>
            <h1>Words worth knowing</h1>
            <p className="quote">
              “{data.quote.text}” <cite>{data.quote.cite}</cite>
            </p>
          </div>
          <div className="header-tools">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setThemePref(cycleThemePref(themePref))}
              aria-label={renderedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            >
              {renderedTheme === "dark" ? "Light" : "Dark"}
            </button>
            <button type="button" className="ghost-btn" onClick={() => setBackupOpen(true)}>
              Backup
            </button>
          </div>
        </div>
        <div className="wrap mastery" aria-live="polite">
          <div className="mastery-copy">
            <strong>
              {knownCount} / {TERMS.length} known · {percentLabel}
            </strong>
          </div>
          <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={TERMS.length} aria-valuenow={knownCount}>
            <span style={{ width: `${percentValue}%` }} />
          </div>
          <ul className="cat-meters">
            {CATEGORIES.map((category) => {
              const total = TERMS.filter((term) => term.category === category.id).length;
              const known = knownByCategory[category.id];
              const width = total ? Math.round((known / total) * 100) : 0;
              return (
                <li key={category.id} data-category={category.id}>
                  <span>{category.label}</span>
                  <span className="mini-meter">
                    <span style={{ width: `${width}%` }} />
                  </span>
                  <span>
                    {known}/{total}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </header>

      <div className="toolbar">
        <div className="wrap">
          <label className="search-label" htmlFor="search">
            Search
          </label>
          <div className="search-row">
            <input
              id="search"
              ref={searchRef}
              className="search-field"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search terms, meanings, or sources"
              autoComplete="off"
            />
            <button type="button" className="ghost-btn" onClick={surprise}>
              Surprise me
            </button>
            <button type="button" className="solid-btn" onClick={() => openFlash(view === "known" ? "known" : "visible")}>
              Flashcards
            </button>
          </div>
          <div className="pills" role="tablist" aria-label="Categories">
            <Pill active={view === "learning"} onClick={() => setView("learning")} label={`Learning ${TERMS.length - knownCount}`} />
            {CATEGORIES.map((category) => (
              <Pill
                key={category.id}
                active={view === category.id}
                onClick={() => setView(category.id)}
                label={`${category.label} ${remainingByCategory[category.id]}`}
                category={category.id}
              />
            ))}
            <Pill active={view === "starred"} onClick={() => setView("starred")} label={`Starred ${progress.starred.length}`} />
            <Pill active={view === "known"} onClick={() => setView("known")} label={`Known ${knownCount}`} />
          </div>
          <div className="controls">
            {view === "known" ? (
              <label>
                Original category
                <select value={knownCategory} onChange={(event) => setKnownCategory(event.target.value as CategoryId | "all")}>
                  <option value="all">All categories</option>
                  {CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label} ({knownByCategory[category.id]})
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label>
              Sort
              <select value={sort} onChange={(event) => setSort(event.target.value as SortId)}>
                <option value="original">Original order</option>
                <option value="newest">Newest first</option>
                <option value="az">A–Z</option>
                {view === "known" ? <option value="mastered">Recently mastered</option> : null}
              </select>
            </label>
            <div className="density" role="group" aria-label="Density">
              <button type="button" className={density === "cards" ? "is-on" : ""} onClick={() => setDensity("cards")}>
                Card grid
              </button>
              <button type="button" className={density === "compact" ? "is-on" : ""} onClick={() => setDensity("compact")}>
                Compact list
              </button>
            </div>
            <p className="count">
              {visible.length} shown
              {view === "known" ? " in Known / Review later" : ""}
            </p>
          </div>
        </div>
      </div>

      <main id="main" className="wrap">
        {surpriseTerm ? (
          <article className="surprise" data-category={surpriseTerm.category}>
            <p className="kicker">10-second study</p>
            <h2>{surpriseTerm.term}</h2>
            <p>{surpriseTerm.meaning}</p>
            <div className="card-actions">
              <button type="button" className="solid-btn" onClick={() => setKnown(surpriseTerm.id, true)}>
                Mark as known
              </button>
              <button type="button" className="ghost-btn" onClick={() => setSurpriseId(null)}>
                Close
              </button>
            </div>
          </article>
        ) : null}

        {visible.length === 0 ? (
          <p className="empty">No terms match the current search and filters.</p>
        ) : (
          <div className={density === "cards" ? "grid" : "list"} data-testid="term-list">
            {visible.map((term) => (
              <TermCard
                key={term.id}
                term={term}
                density={density}
                known={Boolean(progress.known[term.id])}
                starred={starredSet.has(term.id)}
                masteredAt={progress.known[term.id]}
                highlight={surpriseId === term.id}
                showCategory={view === "known" || view === "starred" || view === "learning"}
                onKnown={(known) => setKnown(term.id, known)}
                onStar={() => toggleStar(term.id)}
                onCopy={async (mode) => {
                  const text = mode === "term" ? term.term : `${term.term}: ${term.meaning}`;
                  const ok = await copyText(text);
                  showToast(ok ? (mode === "term" ? "Copied term" : "Copied term and meaning") : "Copy failed");
                }}
              />
            ))}
          </div>
        )}
      </main>

      {flash && flashTerm ? (
        <Flashcards
          title={flash.title}
          term={flashTerm}
          index={flash.index}
          total={flash.ids.length}
          revealed={flash.revealed}
          known={Boolean(progress.known[flashTerm.id])}
          onClose={() => setFlash(null)}
          onReveal={() => setFlash((current) => (current ? { ...current, revealed: !current.revealed } : current))}
          onPrev={() =>
            setFlash((current) =>
              current ? { ...current, index: Math.max(0, current.index - 1), revealed: false } : current,
            )
          }
          onNext={() =>
            setFlash((current) =>
              current ? { ...current, index: Math.min(current.ids.length - 1, current.index + 1), revealed: false } : current,
            )
          }
          onKnown={() => {
            setKnown(flashTerm.id, true);
            setFlash((current) =>
              current
                ? { ...current, index: Math.min(current.ids.length - 1, current.index + 1), revealed: false }
                : current,
            );
          }}
          onKeep={() =>
            setFlash((current) =>
              current ? { ...current, index: Math.min(current.ids.length - 1, current.index + 1), revealed: false } : current,
            )
          }
        />
      ) : null}

      {backupOpen ? (
        <ModalDialog labelledBy="backup-title" onClose={() => setBackupOpen(false)}>
          <h2 id="backup-title">Backup progress</h2>
          <p>Export or import known words, mastered times, and starred IDs as JSON.</p>
          <div className="card-actions">
            <button type="button" className="solid-btn" onClick={downloadBackup}>
              Export JSON
            </button>
            <button type="button" className="ghost-btn" onClick={() => importRef.current?.click()}>
              Import JSON
            </button>
            <button type="button" className="danger-btn" onClick={() => setResetOpen(true)}>
              Reset progress
            </button>
            <button type="button" className="ghost-btn" onClick={() => setBackupOpen(false)}>
              Close
            </button>
          </div>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importBackup(file);
              event.target.value = "";
            }}
          />
        </ModalDialog>
      ) : null}

      {resetOpen ? (
        <ModalDialog labelledBy="reset-title" onClose={() => setResetOpen(false)}>
          <h2 id="reset-title">Reset progress?</h2>
          <p>This clears known words, mastered times, and stars on this device.</p>
          <div className="card-actions">
            <button
              type="button"
              className="danger-btn"
              onClick={() => {
                setProgress(emptyProgress());
                setResetOpen(false);
                setBackupOpen(false);
                showToast("Progress reset.");
              }}
            >
              Reset everything
            </button>
            <button type="button" className="ghost-btn" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
          </div>
        </ModalDialog>
      ) : null}

      {toast ? (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.undo ? (
            <button type="button" onClick={toast.undo}>
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function ModalDialog({
  labelledBy,
  onClose,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={labelledBy} onClose={onClose}>
      <div className="sheet-card">{children}</div>
    </dialog>
  );
}

function Pill({
  active,
  onClick,
  label,
  category,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  category?: CategoryId;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={`pill${active ? " is-on" : ""}`}
      data-category={category}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function TermCard({
  term,
  density,
  known,
  starred,
  masteredAt,
  highlight,
  showCategory,
  onKnown,
  onStar,
  onCopy,
}: {
  term: Term;
  density: Density;
  known: boolean;
  starred: boolean;
  masteredAt?: string;
  highlight: boolean;
  showCategory: boolean;
  onKnown: (known: boolean) => void;
  onStar: () => void;
  onCopy: (mode: "term" | "full") => void;
}) {
  const category = CATEGORY_BY_ID[term.category];
  return (
    <article
      id={`term-${term.id}`}
      className={`term${density === "compact" ? " is-compact" : ""}${highlight ? " is-highlight" : ""}`}
      data-term-id={term.id}
      data-category={term.category}
      data-known={known ? "true" : "false"}
    >
      <div className="term-top">
        <label className="known-toggle">
          <input
            type="checkbox"
            checked={known}
            onChange={(event) => onKnown(event.target.checked)}
            aria-label={known ? `Restore ${term.term} to learning` : `Mark ${term.term} as known`}
          />
          <span>{known ? "Known" : "Mark known"}</span>
        </label>
        <div className="term-tools">
          <button type="button" className={`star-btn${starred ? " is-on" : ""}`} onClick={onStar} aria-pressed={starred} aria-label={starred ? `Unstar ${term.term}` : `Star ${term.term}`}>
            {starred ? "Starred" : "Star"}
          </button>
          <button type="button" className="ghost-btn" onClick={() => onCopy("term")}>
            Copy
          </button>
          <button type="button" className="ghost-btn" onClick={() => onCopy("full")}>
            Copy + meaning
          </button>
        </div>
      </div>
      <div className="term-heading">
        <h2>{term.term}</h2>
        {showCategory ? (
          <span className="badge" data-category={term.category}>
            {category.label}
          </span>
        ) : null}
      </div>
      <p className="meaning">{term.meaning}</p>
      {density === "cards" ? (
        <>
          <p className="example">
            <strong>Example. </strong>
            {term.example}
          </p>
          <p className="ask">
            <strong>Ask. </strong>
            {term.ask}
          </p>
        </>
      ) : null}
      <p className="meta">
        <span>{term.added}</span>
        {known && masteredAt ? <span>Mastered {new Date(masteredAt).toLocaleString()}</span> : null}
        {term.sourceHref ? (
          <a href={term.sourceHref} target="_blank" rel="noreferrer">
            {term.sourceLabel}
          </a>
        ) : (
          <span>{term.sourceLabel}</span>
        )}
        {term.alsoInLabel ? (
          term.alsoInHref ? (
            <a href={term.alsoInHref} target="_blank" rel="noreferrer">
              Also: {term.alsoInLabel}
            </a>
          ) : (
            <span>Also: {term.alsoInLabel}</span>
          )
        ) : null}
      </p>
    </article>
  );
}

function Flashcards({
  title,
  term,
  index,
  total,
  revealed,
  known,
  onClose,
  onReveal,
  onPrev,
  onNext,
  onKnown,
  onKeep,
}: {
  title: string;
  term: Term;
  index: number;
  total: number;
  revealed: boolean;
  known: boolean;
  onClose: () => void;
  onReveal: () => void;
  onPrev: () => void;
  onNext: () => void;
  onKnown: () => void;
  onKeep: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => node?.close();
  }, []);

  return (
    <dialog ref={ref} className="flash" aria-labelledby="flash-title" onClose={onClose}>
      <div className="flash-card" data-category={term.category}>
        <div className="flash-top">
          <p id="flash-title">
            {title} · {index + 1} / {total}
          </p>
          <button type="button" className="ghost-btn" onClick={onClose}>
            Close
          </button>
        </div>
        <button type="button" className="flash-face" onClick={onReveal}>
          <span className="badge" data-category={term.category}>
            {CATEGORY_BY_ID[term.category].label}
          </span>
          <h2>{term.term}</h2>
          {revealed ? (
            <>
              <p>{term.meaning}</p>
              <p className="example">{term.example}</p>
              <p className="meta">
                {term.sourceHref ? (
                  <a href={term.sourceHref} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
                    {term.sourceLabel}
                  </a>
                ) : (
                  term.sourceLabel
                )}
              </p>
            </>
          ) : (
            <p className="hint">Click or press Space to reveal the definition and source.</p>
          )}
        </button>
        <div className="card-actions">
          <button type="button" className="ghost-btn" onClick={onPrev} disabled={index === 0}>
            Previous
          </button>
          <button type="button" className="ghost-btn" onClick={onKeep}>
            Keep learning
          </button>
          <button type="button" className="solid-btn" onClick={onKnown} disabled={known}>
            Mark known
          </button>
          <button type="button" className="ghost-btn" onClick={onNext} disabled={index === total - 1}>
            Next
          </button>
        </div>
      </div>
    </dialog>
  );
}
