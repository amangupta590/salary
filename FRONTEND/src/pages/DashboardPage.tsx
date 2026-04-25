import { useEffect } from "react";
import { ErrorFallback } from "../components/ErrorFallback";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  cartsPageKey,
  fetchCartsPageThunk,
  fetchProductsPageThunk,
  fetchUsersPageThunk,
  productsPageKey,
  usersPageKey,
} from "../store/slices";

function StatCard({
  title,
  value,
  sub,
}: {
  title: string;
  value: string;
  sub?: string;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-surface p-5 shadow-sm dark:border-slate-700">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{title}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-ink">{value}</p>
      {sub ? <p className="mt-1 text-xs text-ink-muted">{sub}</p> : null}
    </article>
  );
}

export function DashboardPage() {
  const dispatch = useAppDispatch();
  const usersQ = useAppSelector(
    (s) => s.users.pages[usersPageKey({ limit: 1, skip: 0 })] ?? { status: "idle" as const }
  );
  const productsQ = useAppSelector(
    (s) =>
      s.products.pages[productsPageKey({ limit: 1, skip: 0 })] ??
      ({ status: "idle" } as const)
  );
  const cartsQ = useAppSelector(
    (s) => s.orders.pages[cartsPageKey({ limit: 1, skip: 0 })] ?? { status: "idle" as const }
  );
  const sampleCartsQ = useAppSelector(
    (s) =>
      s.orders.pages[cartsPageKey({ limit: 30, skip: 0 })] ??
      ({ status: "idle" } as const)
  );

  useEffect(() => {
    void dispatch(fetchUsersPageThunk({ limit: 1, skip: 0 }));
    void dispatch(fetchProductsPageThunk({ limit: 1, skip: 0 }));
    void dispatch(fetchCartsPageThunk({ limit: 1, skip: 0 }));
    void dispatch(fetchCartsPageThunk({ limit: 30, skip: 0 }));
  }, [dispatch]);

  const err = usersQ.error || productsQ.error || cartsQ.error || sampleCartsQ.error;
  if (err) {
    return (
      <ErrorFallback
        message={err}
        onRetry={() => {
          void dispatch(fetchUsersPageThunk({ limit: 1, skip: 0 }));
          void dispatch(fetchProductsPageThunk({ limit: 1, skip: 0 }));
          void dispatch(fetchCartsPageThunk({ limit: 1, skip: 0 }));
          void dispatch(fetchCartsPageThunk({ limit: 30, skip: 0 }));
        }}
      />
    );
  }

  const ordersTotal = cartsQ.data?.total ?? 0;
  const revenue =
    sampleCartsQ.data?.carts.reduce((sum, c) => sum + (c.discountedTotal ?? c.total), 0) ??
    0;
  const revenueScale = ordersTotal > 0 ? (revenue / Math.min(30, ordersTotal)) * ordersTotal : revenue;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-ink">Overview</h2>
        <p className="text-sm text-ink-muted">
          Live business snapshot with key KPIs and category performance.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total users"
          value={usersQ.status === "loading" ? "…" : String(usersQ.data?.total ?? 0)}
          sub="Registered accounts"
        />
        <StatCard
          title="Total products"
          value={productsQ.status === "loading" ? "…" : String(productsQ.data?.total ?? 0)}
          sub="Catalog size"
        />
        <StatCard
          title="Total orders"
          value={cartsQ.status === "loading" ? "…" : String(ordersTotal)}
          sub="Carts used as orders"
        />
        <StatCard
          title="Est. revenue"
          value={
            sampleCartsQ.status === "loading"
              ? "…"
              : new Intl.NumberFormat(undefined, {
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 0,
                }).format(revenueScale)
          }
          sub="From discounted cart totals (sample-based)"
        />
      </div>
      <section className="rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
        <h3 className="text-lg font-semibold text-ink">Recent activity</h3>
        {sampleCartsQ.status === "loading" ? (
          <div className="mt-4">
            <LoadingSpinner label="Loading activity..." />
          </div>
        ) : null}
        <ul className="mt-4 space-y-3 text-sm text-ink-muted" aria-label="Activity feed">
          {(sampleCartsQ.data?.carts ?? []).slice(0, 5).map((c) => (
            <li
              key={c.id}
              className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-600"
            >
              <span>
                Order <span className="font-mono text-ink">#{c.id}</span> —{" "}
                {c.totalProducts} products
              </span>
              <span className="font-medium text-ink">
                {new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(
                  c.discountedTotal
                )}
              </span>
            </li>
          ))}
          {!sampleCartsQ.data?.carts.length && sampleCartsQ.status !== "loading" ? (
            <li>No cart activity loaded.</li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
