import { useState } from "react";

export default function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  danger = true,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {setArmed(true)}}
        className={
          danger
            ? "ui-btn-ghost px-2 py-1 text-xs text-danger hover:bg-danger-muted"
            : "ui-btn-ghost px-2 py-1 text-xs"
        }
      >
        {label}
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setArmed(false);
          onConfirm();
        }}
        className={danger ? "ui-btn-danger px-2 py-1 text-xs" : "ui-btn-primary px-2 py-1 text-xs"}
      >
        {confirmLabel}
      </button>
      <button
        type="button"
        onClick={() => {setArmed(false)}}
        className="ui-btn-ghost px-2 py-1 text-xs"
      >
        Cancel
      </button>
    </span>
  );
}