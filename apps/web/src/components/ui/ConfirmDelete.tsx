import { useEffect, useState } from "react";
import { Button } from "./Button";
import { Input } from "./Input";
import { Modal } from "./Modal";

export interface ConfirmDeleteProps {
  open: boolean;
  title: string;
  description: string;
  /** When set, the user must type this exact text before the button enables. */
  confirmText?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDelete({
  open,
  title,
  description,
  confirmText,
  busy = false,
  error,
  onConfirm,
  onClose,
}: ConfirmDeleteProps) {
  const [typed, setTyped] = useState<string>("");

  useEffect(() => {
    if (!open) setTyped("");
  }, [open]);

  const ready = confirmText === undefined || typed === confirmText;

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="space-y-5">
        <p className="text-sm text-fg-secondary">{description}</p>

        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        {confirmText !== undefined ? (
          <label className="block space-y-2">
            <span className="text-sm text-fg-secondary">
              Type <span className="mono text-fg">{confirmText}</span> to confirm
            </span>
            <Input
              autoFocus
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
              }}
            />
          </label>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} disabled={!ready} onClick={onConfirm}>
            Delete
          </Button>
        </div>
      </div>
    </Modal>
  );
}
