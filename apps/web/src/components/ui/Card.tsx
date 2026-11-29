import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  header?: ReactNode;
  footer?: ReactNode;
  padded?: boolean;
}

export function Card({
  header,
  footer,
  padded = true,
  className = "",
  children,
  ...rest
}: CardProps) {
  return (
    <div className={`glass overflow-hidden ${className}`} {...rest}>
      {header ? <div className="border-b border-border px-5 py-3.5">{header}</div> : null}
      <div className={padded ? "p-5" : ""}>{children}</div>
      {footer ? <div className="border-t border-border px-5 py-3">{footer}</div> : null}
    </div>
  );
}
