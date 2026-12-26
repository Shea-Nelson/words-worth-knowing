import type { RefObject } from "react";
import { ModalDialog } from "./ModalDialog";

export function BackupDialog({
  importRef,
  onExport,
  onImportFile,
  onReset,
  onClose,
}: {
  importRef: RefObject<HTMLInputElement | null>;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  return (
    <ModalDialog labelledBy="backup-title" onClose={onClose}>
      <h2 id="backup-title">Backup progress</h2>
      <p>Export or import known words, mastered times, and starred IDs as JSON.</p>
      <div className="card-actions">
        <button type="button" className="solid-btn" onClick={onExport}>
          Export JSON
        </button>
        <button type="button" className="ghost-btn" onClick={() => importRef.current?.click()}>
          Import JSON
        </button>
        <button type="button" className="danger-btn" onClick={onReset}>
          Reset progress
        </button>
        <button type="button" className="ghost-btn" onClick={onClose}>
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
          if (file) onImportFile(file);
          event.target.value = "";
        }}
      />
    </ModalDialog>
  );
}

export function ResetDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <ModalDialog labelledBy="reset-title" onClose={onCancel}>
      <h2 id="reset-title">Reset progress?</h2>
      <p>This clears known words, mastered times, and stars on this device.</p>
      <div className="card-actions">
        <button type="button" className="danger-btn" onClick={onConfirm}>
          Reset everything
        </button>
        <button type="button" className="ghost-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </ModalDialog>
  );
}
