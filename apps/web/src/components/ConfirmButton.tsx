import { useState } from "react";

interface Props {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
}

/** Two-step click: first press arms, second press runs the action. */
export default function ConfirmButton({
  label,
  confirmLabel = "Confirm",
  onConfirm,
  disabled,
}: Props) {
  const [armed, setArmed] = useState(false);

  if (!armed) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setArmed(false);
        }}
        className="rounded-md px-3 py-1.5 text-sm text-danger hover:bg-danger/10 disabled:opacity-50"
      >
        {label}
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        setArmed(false);
        onConfirm();
      }}
      onBlur={() => {
        setArmed(false);
      }}
      className="rounded-md bg-danger px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
    >
      {confirmLabel}
    </button>
  );
}
