import type { Term } from "../types";

export function SurpriseCard({
  term,
  onKnown,
  onClose,
}: {
  term: Term;
  onKnown: () => void;
  onClose: () => void;
}) {
  return (
    <article className="surprise" data-category={term.category}>
      <p className="kicker">10-second study</p>
      <h2>{term.term}</h2>
      <p>{term.meaning}</p>
      <div className="card-actions">
        <button type="button" className="solid-btn" onClick={onKnown}>
          Mark as known
        </button>
        <button type="button" className="ghost-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </article>
  );
}
