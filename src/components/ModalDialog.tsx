import { useEffect, useRef, type ReactNode } from "react";

export function ModalDialog({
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
