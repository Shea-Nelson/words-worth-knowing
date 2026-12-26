import type { RefObject } from "react";
import { CATEGORIES, TERMS } from "../glossary";
import type { CategoryId, Density, SortId, ViewId } from "../types";
import { Pill } from "./Pill";

export function Toolbar({
  searchRef,
  query,
  onQuery,
  onSurprise,
  onFlashcards,
  view,
  onView,
  knownCount,
  remainingByCategory,
  starredCount,
  knownCategory,
  onKnownCategory,
  knownByCategory,
  sort,
  onSort,
  density,
  onDensity,
  visibleCount,
}: {
  searchRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQuery: (value: string) => void;
  onSurprise: () => void;
  onFlashcards: () => void;
  view: ViewId;
  onView: (view: ViewId) => void;
  knownCount: number;
  remainingByCategory: Record<CategoryId, number>;
  starredCount: number;
  knownCategory: CategoryId | "all";
  onKnownCategory: (value: CategoryId | "all") => void;
  knownByCategory: Record<CategoryId, number>;
  sort: SortId;
  onSort: (value: SortId) => void;
  density: Density;
  onDensity: (value: Density) => void;
  visibleCount: number;
}) {
  return (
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
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search terms, meanings, or sources"
            autoComplete="off"
          />
          <button type="button" className="ghost-btn" onClick={onSurprise}>
            Surprise me
          </button>
          <button type="button" className="solid-btn" onClick={onFlashcards}>
            Flashcards
          </button>
        </div>
        <div className="pills" role="tablist" aria-label="Categories">
          <Pill
            active={view === "learning"}
            onClick={() => onView("learning")}
            label={`Learning ${TERMS.length - knownCount}`}
          />
          {CATEGORIES.map((category) => (
            <Pill
              key={category.id}
              active={view === category.id}
              onClick={() => onView(category.id)}
              label={`${category.label} ${remainingByCategory[category.id]}`}
              category={category.id}
            />
          ))}
          <Pill
            active={view === "starred"}
            onClick={() => onView("starred")}
            label={`Starred ${starredCount}`}
          />
          <Pill active={view === "known"} onClick={() => onView("known")} label={`Known ${knownCount}`} />
        </div>
        <div className="controls">
          {view === "known" ? (
            <label>
              Original category
              <select
                value={knownCategory}
                onChange={(event) => onKnownCategory(event.target.value as CategoryId | "all")}
              >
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
            <select value={sort} onChange={(event) => onSort(event.target.value as SortId)}>
              <option value="original">Original order</option>
              <option value="newest">Newest first</option>
              <option value="az">A–Z</option>
              {view === "known" ? <option value="mastered">Recently mastered</option> : null}
            </select>
          </label>
          <div className="density" role="group" aria-label="Density">
            <button type="button" className={density === "cards" ? "is-on" : ""} onClick={() => onDensity("cards")}>
              Card grid
            </button>
            <button
              type="button"
              className={density === "compact" ? "is-on" : ""}
              onClick={() => onDensity("compact")}
            >
              Compact list
            </button>
          </div>
          <p className="count">
            {visibleCount} shown
            {view === "known" ? " in Known / Review later" : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
