import type { CategoryId } from "../types";

export function Pill({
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
