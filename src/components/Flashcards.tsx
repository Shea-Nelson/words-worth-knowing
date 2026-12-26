import { useEffect, useRef } from "react";
import { CATEGORY_BY_ID } from "../glossary";
import type { Term } from "../types";

export function Flashcards({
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
