import type { ButtonHTMLAttributes, ReactNode } from "react";

const variants = {
  primary:
    "bg-accent text-white hover:bg-accent-hover shadow-sm disabled:opacity-50",
  secondary:
    "bg-surface-muted text-ink border border-slate-200 dark:border-slate-600 hover:bg-slate-200/80 dark:hover:bg-slate-700",
  ghost: "text-ink-muted hover:bg-surface-muted hover:text-ink",
  danger: "bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50",
} as const;

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
