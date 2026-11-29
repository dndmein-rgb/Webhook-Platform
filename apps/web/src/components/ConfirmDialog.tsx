import type { ReactNode } from "react";
import Modal from "./Modal";

export default function ConfirmDialog({
  open,
  title,
  confirmLabel,
  busy,
  danger,
  onClose,
  onConfirm,
  children,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  busy?: boolean;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void;
  children: ReactNode;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="space-y-3 text-sm text-fg-secondary">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="ui-btn-secondary" disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={danger ? "ui-btn-danger" : "ui-btn-primary"}
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}