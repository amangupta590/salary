import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { ErrorFallback } from "../components/ErrorFallback";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  cartsPageKey,
  fetchCartsPageThunk,
  fetchCategoryProductIdsThunk,
} from "../store/slices";

export function OrdersPage() {
  const dispatch = useAppDispatch();
  const [sp, setSp] = useSearchParams();
  const category = sp.get("category") ?? "";
  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  const pageSize = Math.min(50, Math.max(5, Number(sp.get("pageSize") ?? "10") || 10));
  const q = (sp.get("q") ?? "").trim().toLowerCase();
  const skip = (page - 1) * pageSize;
  const key = cartsPageKey({ limit: pageSize, skip });

  const cartsQ = useAppSelector(
    (s) => s.orders.pages[key] ?? { status: "idle" as const }
  );
  const catProductsQ = useAppSelector(
    (s) => s.orders.categoryProductIds[category] ?? { status: "idle" as const }
  );

  useEffect(() => {
    void dispatch(fetchCartsPageThunk({ limit: pageSize, skip }));
  }, [dispatch, pageSize, skip]);

  useEffect(() => {
    if (!category) return;
    void dispatch(fetchCategoryProductIdsThunk(category));
  }, [dispatch, category]);

  const rows = useMemo(() => {
    let list = cartsQ.data?.carts ?? [];
    if (q) {
      list = list.filter((c) =>
        c.products.some((p) => p.title.toLowerCase().includes(q))
      );
    }
    if (category && catProductsQ.data) {
      const ids = new Set(catProductsQ.data);
      list = list.filter((c) => c.products.some((p) => ids.has(p.id)));
    }
    return list;
  }, [cartsQ.data?.carts, q, category, catProductsQ.data]);

  const total = cartsQ.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function clearCategory() {
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      n.delete("category");
      n.set("page", "1");
      return n;
    });
  }

  if (cartsQ.status === "failed") {
    return (
      <ErrorFallback
        message={cartsQ.error}
        onRetry={() => void dispatch(fetchCartsPageThunk({ limit: pageSize, skip }))}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-ink">Orders</h2>
          <p className="text-sm text-ink-muted">
            Operational orders list. Drill-down from{" "}
            <Link className="text-accent hover:underline" to="/analytics">
              Analytics
            </Link>{" "}
            applies a category filter.
          </p>
        </div>
      </div>
      {category ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm dark:border-indigo-800 dark:bg-indigo-950/40"
          role="status"
        >
          <span>
            Filtered by category: <strong>{category}</strong>
          </span>
          <Button variant="secondary" className="!py-1 text-xs" onClick={clearCategory}>
            Clear
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          placeholder="Search product title…"
          value={sp.get("q") ?? ""}
          onChange={(e) => {
            setSp((prev) => {
              const n = new URLSearchParams(prev);
              const v = e.target.value;
              if (v) n.set("q", v);
              else n.delete("q");
              n.set("page", "1");
              return n;
            });
          }}
          aria-label="Search orders"
        />
      </div>
      {cartsQ.status === "loading" ? (
        <div className="rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          <LoadingSpinner label="Loading orders..." />
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface dark:border-slate-700">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-surface-muted/80 text-xs uppercase text-ink-muted dark:border-slate-600">
            <tr>
              <th className="px-4 py-3" scope="col">
                Order
              </th>
              <th className="px-4 py-3" scope="col">
                Items
              </th>
              <th className="px-4 py-3 text-right" scope="col">
                Total
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-surface-muted/40">
                <td className="px-4 py-3 font-mono text-xs">#{c.id}</td>
                <td className="px-4 py-3 text-ink-muted">
                  <ul className="max-w-xl space-y-1">
                    {c.products.slice(0, 4).map((p) => (
                      <li key={p.id} className="truncate">
                        {p.title} ×{p.quantity}
                      </li>
                    ))}
                    {c.products.length > 4 ? (
                      <li className="text-xs">+{c.products.length - 4} more</li>
                    ) : null}
                  </ul>
                </td>
                <td className="px-4 py-3 text-right font-medium tabular-nums">
                  {new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(
                    c.discountedTotal
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <p className="text-xs text-ink-muted">
          Page {page} / {totalPages} · {total} carts in API
        </p>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => {
              setSp((p) => {
                const n = new URLSearchParams(p);
                n.set("page", String(page - 1));
                return n;
              });
            }}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => {
              setSp((p) => {
                const n = new URLSearchParams(p);
                n.set("page", String(page + 1));
                return n;
              });
            }}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
