import { forwardRef, type ButtonHTMLAttributes } from "react";
import type { Size } from "./types";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: Size;
  loading?: boolean;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-accent to-accent-strong text-white shadow-[0_6px_20px_-6px_rgb(95_132_255/0.7)] hover:brightness-110",
  secondary: "bg-surface-strong text-fg border border-border hover:border-border-strong",
  ghost: "text-fg-secondary hover:bg-surface-strong hover:text-fg",
  danger: "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25",
};

const SIZE: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-9 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    disabled,
    className = "",
    children,
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled === true || loading}
      aria-busy={loading || undefined}
      className={`relative inline-flex items-center justify-center rounded-xl font-medium whitespace-nowrap transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden
          className="absolute h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
      <span className={loading ? "invisible" : undefined}>{children}</span>
    </button>
  );
});
