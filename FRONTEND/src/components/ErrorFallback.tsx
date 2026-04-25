import { Button } from "./ui/Button";

export function ErrorFallback({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-8 text-center dark:border-rose-900 dark:bg-rose-950/40"
      role="alert"
    >
      <p className="text-lg font-semibold text-rose-800 dark:text-rose-200">{title}</p>
      {message ? (
        <p className="max-w-md text-sm text-rose-700/90 dark:text-rose-300/90">{message}</p>
      ) : null}
      {onRetry ? (
        <Button type="button" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
