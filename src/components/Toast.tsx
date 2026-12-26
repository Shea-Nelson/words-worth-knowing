export type ToastState = {
  message: string;
  undo?: () => void;
} | null;

export function Toast({ toast }: { toast: NonNullable<ToastState> }) {
  return (
    <div className="toast" role="status">
      <span>{toast.message}</span>
      {toast.undo ? (
        <button type="button" onClick={toast.undo}>
          Undo
        </button>
      ) : null}
    </div>
  );
}
