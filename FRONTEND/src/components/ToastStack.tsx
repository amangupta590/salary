import { useNotifications } from "../contexts/NotificationContext";
import { Button } from "./ui/Button";

export function ToastStack() {
  const { items, dismiss } = useNotifications();
  if (!items.length) return null;
  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2"
      aria-live="polite"
      aria-relevant="additions"
    >
      {items.map((n) => (
        <div
          key={n.id}
          className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-lg ${
            n.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100"
              : n.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
                : "border-slate-200 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          }`}
          role="status"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">{n.title}</p>
              {n.message ? (
                <p className="mt-1 text-xs opacity-90">{n.message}</p>
              ) : null}
            </div>
            <Button
              variant="ghost"
              className="!p-1 text-xs"
              onClick={() => dismiss(n.id)}
              aria-label="Dismiss notification"
            >
              ✕
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
