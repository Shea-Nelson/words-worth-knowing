import { CATEGORIES, TERMS, data } from "../glossary";
import type { CategoryId } from "../types";

export function SiteHeader({
  knownCount,
  percentLabel,
  percentValue,
  knownByCategory,
  renderedTheme,
  onCycleTheme,
  onOpenBackup,
}: {
  knownCount: number;
  percentLabel: string;
  percentValue: number;
  knownByCategory: Record<CategoryId, number>;
  renderedTheme: "light" | "dark";
  onCycleTheme: () => void;
  onOpenBackup: () => void;
}) {
  return (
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
            onClick={onCycleTheme}
            aria-label={renderedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          >
            {renderedTheme === "dark" ? "Light" : "Dark"}
          </button>
          <button type="button" className="ghost-btn" onClick={onOpenBackup}>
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
  );
}
