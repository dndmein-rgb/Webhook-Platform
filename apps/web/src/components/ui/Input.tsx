import { forwardRef, type InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid = false, className = "", ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={`h-10 w-full rounded-xl border bg-black/30 px-3.5 text-sm text-fg placeholder:text-muted outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60 ${
        invalid ? "border-danger/60" : "border-border hover:border-border-strong"
      } ${className}`}
      {...rest}
    />
  );
});
