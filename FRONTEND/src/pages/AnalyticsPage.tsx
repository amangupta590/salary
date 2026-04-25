import { useEffect, useMemo, useState } from "react";
import { CategoryBarChart, type CategoryDatum } from "../components/charts/CategoryBarChart";
import { Button } from "../components/ui/Button";
import { ErrorFallback } from "../components/ErrorFallback";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { downloadCsv, rowsToCsv } from "../utils/csv";
import { useTransitionWork } from "../hooks/useTransitionWork";
import { useNotifications } from "../contexts/NotificationContext";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { fetchAnalyticsProductsThunk } from "../store/slices";

export function AnalyticsPage() {
  const dispatch = useAppDispatch();
  const { push } = useNotifications();
  const { run, isPending } = useTransitionWork();
  const [categoryFilter, setCategoryFilter] = useState<string>("");

  const productsQ = useAppSelector((s) => s.analytics.products);

  useEffect(() => {
    void dispatch(fetchAnalyticsProductsThunk());
  }, [dispatch]);

  const chartData: CategoryDatum[] = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of productsQ.data ?? []) {
      const v = p.price * (p.stock || 1) * (1 - p.discountPercentage / 100);
      map.set(p.category, (map.get(p.category) ?? 0) + v);
    }
    return Array.from(map.entries()).map(([category, value]) => ({
      category,
      value,
    }));
  }, [productsQ.data]);

  const filteredChart = useMemo(() => {
    if (!categoryFilter) return chartData;
    return chartData.filter((d) => d.category === categoryFilter);
  }, [chartData, categoryFilter]);

  function exportCsv() {
    run(() => {
      const rows = chartData.map((d) => ({
        category: d.category,
        estimated_value_usd: Math.round(d.value * 100) / 100,
      }));
      downloadCsv("analytics-by-category.csv", rowsToCsv(rows));
      push({ type: "success", title: "CSV exported", message: "analytics-by-category.csv" });
    });
  }

  if (productsQ.status === "failed") {
    return (
      <ErrorFallback
        message={productsQ.error}
        onRetry={() => void dispatch(fetchAnalyticsProductsThunk())}
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-ink">Analytics</h2>
          <p className="text-sm text-ink-muted">
            D3 bar chart of estimated inventory value by category. Click a bar to open orders
            filtered by that slice.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportCsv} disabled={isPending}>
            {isPending ? "Exporting…" : "Export CSV"}
          </Button>
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            Focus category
            <select
              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All</option>
              {chartData.map((d) => (
                <option key={d.category} value={d.category}>
                  {d.category}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-surface p-4 dark:border-slate-700 sm:p-6">
        <h3 className="mb-4 text-sm font-semibold text-ink">Value by category</h3>
        <div className="min-h-[300px]">
          {productsQ.status === "loading" ? (
            <LoadingSpinner label="Loading chart..." />
          ) : (
            <CategoryBarChart data={filteredChart} />
          )}
        </div>
      </section>
    </div>
  );
}
