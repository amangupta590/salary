import type { HTMLAttributes } from "react";

export function LoadingSpinner({
  size = "md",
  className = "",
  label = "Loading",
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const dims = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-10 w-10" : "h-6 w-6";
  return (
    <div
      className={`inline-flex items-center gap-2 text-ink-muted ${className}`}
      role="status"
      aria-live="polite"
      {...rest}
    >
      <span
        className={`${dims} animate-spin rounded-full border-2 border-slate-300 border-t-accent dark:border-slate-600 dark:border-t-accent`}
      />
      <span className="text-sm">{label}</span>
    </div>
  );
}
