import { CATEGORY_BY_ID } from "../glossary";
import type { Density, Term } from "../types";

export function TermCard({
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
          <button
            type="button"
            className={`star-btn${starred ? " is-on" : ""}`}
            onClick={onStar}
            aria-pressed={starred}
            aria-label={starred ? `Unstar ${term.term}` : `Star ${term.term}`}
          >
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
