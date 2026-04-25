import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { ErrorFallback } from "../components/ErrorFallback";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { fetchUsersPageThunk, usersPageKey } from "../store/slices";

export function UsersPage() {
  const dispatch = useAppDispatch();
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  const pageSize = Math.min(100, Math.max(5, Number(sp.get("pageSize") ?? "10") || 10));
  const qRaw = sp.get("q") ?? "";
  const debouncedQ = useDebouncedValue(qRaw, 350);

  const skip = (page - 1) * pageSize;
  const key = usersPageKey({ limit: pageSize, skip, q: debouncedQ || undefined });

  const query = useAppSelector(
    (s) => s.users.pages[key] ?? { status: "idle" as const }
  );

  useEffect(() => {
    void dispatch(
      fetchUsersPageThunk({ limit: pageSize, skip, q: debouncedQ || undefined })
    );
  }, [dispatch, pageSize, skip, debouncedQ]);

  const totalPages = useMemo(() => {
    const t = query.data?.total ?? 0;
    return Math.max(1, Math.ceil(t / pageSize));
  }, [query.data?.total, pageSize]);

  function setParam(key: string, value: string) {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      next.set(key, value);
      return next;
    });
  }

  if (query.status === "failed") {
    return (
      <ErrorFallback
        message={query.error}
        onRetry={() =>
          void dispatch(
            fetchUsersPageThunk({ limit: pageSize, skip, q: debouncedQ || undefined })
          )
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-ink">Users</h2>
          <p className="text-sm text-ink-muted">Search and paginate user accounts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input
            aria-label="Search users"
            placeholder="Search by name, email…"
            value={qRaw}
            onChange={(e) => {
              setSp((prev) => {
                const next = new URLSearchParams(prev);
                const v = e.target.value;
                if (v) next.set("q", v);
                else next.delete("q");
                next.set("page", "1");
                return next;
              });
            }}
            className="min-w-[220px]"
          />
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            Per page
            <select
              className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
              value={pageSize}
              onChange={(e) => {
                setSp((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set("pageSize", e.target.value);
                  next.set("page", "1");
                  return next;
                });
              }}
            >
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {query.status === "loading" ? (
        <div className="rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
          <LoadingSpinner label="Loading users..." />
        </div>
      ) : null}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-surface dark:border-slate-700">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-surface-muted/80 text-xs uppercase text-ink-muted dark:border-slate-600">
            <tr>
              <th className="px-4 py-3" scope="col">
                User
              </th>
              <th className="px-4 py-3" scope="col">
                Email
              </th>
              <th className="px-4 py-3" scope="col">
                Company
              </th>
              <th className="px-4 py-3 text-right" scope="col">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {(query.data?.users ?? []).map((u) => (
              <tr key={u.id} className="hover:bg-surface-muted/50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={u.image}
                      alt=""
                      className="h-9 w-9 rounded-full object-cover"
                      loading="lazy"
                    />
                    <span className="font-medium text-ink">
                      {u.firstName} {u.lastName}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-ink-muted">{u.email}</td>
                <td className="px-4 py-3 text-ink-muted">{u.company?.name}</td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/users/${u.id}`}
                    className="text-accent hover:underline"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-muted">
          Showing {skip + 1}–{skip + (query.data?.users.length ?? 0)} of {query.data?.total ?? 0}
        </p>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setParam("page", String(page - 1))}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setParam("page", String(page + 1))}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
