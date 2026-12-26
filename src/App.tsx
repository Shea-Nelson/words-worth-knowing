import { useEffect, useMemo, useRef, useState } from "react";
import { BackupDialog, ResetDialog } from "./components/BackupDialogs";
import { Flashcards } from "./components/Flashcards";
import { SiteHeader } from "./components/SiteHeader";
import { SurpriseCard } from "./components/SurpriseCard";
import { TermCard } from "./components/TermCard";
import { Toast, type ToastState } from "./components/Toast";
import { Toolbar } from "./components/Toolbar";
import { CATEGORIES, TERMS, VALID_IDS, copyText, matchesQuery, sortTerms } from "./glossary";
import {
  emptyProgress,
  exportProgress,
  loadProgress,
  normalizeProgress,
  saveProgress,
} from "./progress";
import { applyThemePref, cycleThemePref, readThemePref, resolvedTheme, type ThemePref } from "./theme";
import type { CategoryId, Density, Progress, SortId, Term, ViewId } from "./types";

type FlashState = {
  ids: string[];
  index: number;
  revealed: boolean;
  title: string;
} | null;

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
      <SiteHeader
        knownCount={knownCount}
        percentLabel={percentLabel}
        percentValue={percentValue}
        knownByCategory={knownByCategory}
        renderedTheme={renderedTheme}
        onCycleTheme={() => setThemePref(cycleThemePref(themePref))}
        onOpenBackup={() => setBackupOpen(true)}
      />

      <Toolbar
        searchRef={searchRef}
        query={query}
        onQuery={setQuery}
        onSurprise={surprise}
        onFlashcards={() => openFlash(view === "known" ? "known" : "visible")}
        view={view}
        onView={setView}
        knownCount={knownCount}
        remainingByCategory={remainingByCategory}
        starredCount={progress.starred.length}
        knownCategory={knownCategory}
        onKnownCategory={setKnownCategory}
        knownByCategory={knownByCategory}
        sort={sort}
        onSort={setSort}
        density={density}
        onDensity={setDensity}
        visibleCount={visible.length}
      />

      <main id="main" className="wrap">
        {surpriseTerm ? (
          <SurpriseCard
            term={surpriseTerm}
            onKnown={() => setKnown(surpriseTerm.id, true)}
            onClose={() => setSurpriseId(null)}
          />
        ) : null}

        {visible.length === 0 ? (
          <p className="empty">No terms match the current search and filters.</p>
        ) : (
          <div className={density === "cards" ? "grid" : "list"} data-testid="term-list">
            {visible.map((term: Term) => (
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
        <BackupDialog
          importRef={importRef}
          onExport={downloadBackup}
          onImportFile={(file) => void importBackup(file)}
          onReset={() => setResetOpen(true)}
          onClose={() => setBackupOpen(false)}
        />
      ) : null}

      {resetOpen ? (
        <ResetDialog
          onConfirm={() => {
            setProgress(emptyProgress());
            setResetOpen(false);
            setBackupOpen(false);
            showToast("Progress reset.");
          }}
          onCancel={() => setResetOpen(false)}
        />
      ) : null}

      {toast ? <Toast toast={toast} /> : null}
    </>
  );
}
