import { useEffect, useState } from "react";

interface Props {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  /** Disarm automatically after this many ms. */
  timeoutMs?: number;
  className?: string;
}

/**
 * Two-step destructive action. First click arms; second click within the timeout confirms.
 * Disarms on timeout, Escape, or when focus leaves the button.
 */
export default function ConfirmButton({
  label,
  confirmLabel = "Confirm",
  onConfirm,
  disabled = false,
  timeoutMs = 4000,
  className,
}: Props) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => {
      setArmed(false);
    }, timeoutMs);
    return () => {
      clearTimeout(timer);
    };
  }, [armed, timeoutMs]);

  const base =
    "inline-flex items-center rounded-md px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-danger/60 disabled:cursor-not-allowed disabled:opacity-50";

  if (!armed) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setArmed(true);
        }}
        className={`${base} text-danger hover:bg-danger/10 ${className ?? ""}`}
      >
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      autoFocus
      disabled={disabled}
      onClick={() => {
        setArmed(false);
        onConfirm();
      }}
      onBlur={() => {
        setArmed(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setArmed(false);
      }}
      className={`${base} bg-danger text-white hover:bg-danger/90 ${className ?? ""}`}
    >
      {confirmLabel}
    </button>
  );
}