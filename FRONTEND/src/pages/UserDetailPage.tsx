import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { ErrorFallback } from "../components/ErrorFallback";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { fetchUserByIdThunk } from "../store/slices";

export function UserDetailPage() {
  const dispatch = useAppDispatch();
  const { id } = useParams();
  const userId = Number(id);
  const q = useAppSelector(
    (s) => s.users.byId[userId] ?? { status: "idle" as const }
  );

  useEffect(() => {
    if (!Number.isFinite(userId)) return;
    void dispatch(fetchUserByIdThunk(userId));
  }, [dispatch, userId]);

  if (!Number.isFinite(userId)) {
    return <ErrorFallback title="Invalid user" />;
  }
  if (q.status === "failed") {
    return (
      <ErrorFallback
        message={q.error}
        onRetry={() => void dispatch(fetchUserByIdThunk(userId))}
      />
    );
  }
  if (q.status === "loading" || !q.data) {
    return <LoadingSpinner label="Loading profile..." />;
  }

  const u = q.data;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/users" className="text-sm text-accent hover:underline">
        ← Back to users
      </Link>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm dark:border-slate-700">
        <div className="flex flex-col gap-6 p-6 sm:flex-row">
          <img
            src={u.image}
            alt=""
            className="h-32 w-32 rounded-2xl object-cover"
          />
          <div className="flex-1 space-y-2">
            <h2 className="text-2xl font-bold text-ink">
              {u.firstName} {u.lastName}
            </h2>
            <p className="text-sm text-ink-muted">{u.email}</p>
            <p className="text-sm text-ink-muted">
              @{u.username} · {u.phone}
            </p>
            <p className="text-sm text-ink-muted">
              {u.company?.title} at {u.company?.name}
            </p>
            <div className="flex gap-2 pt-2">
              <Button variant="secondary" type="button" disabled>
                Edit (read-only demo)
              </Button>
            </div>
          </div>
        </div>
        <dl className="grid gap-4 border-t border-slate-200 bg-surface-muted/50 p-6 text-sm dark:border-slate-600 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase text-ink-muted">Address</dt>
            <dd className="mt-1 text-ink">
              {u.address?.address}, {u.address?.city}, {u.address?.state}{" "}
              {u.address?.postalCode}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-ink-muted">University</dt>
            <dd className="mt-1 text-ink">{u.university}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-ink-muted">Domain</dt>
            <dd className="mt-1 font-mono text-xs text-ink">{u.domain}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-ink-muted">Coordinates</dt>
            <dd className="mt-1 font-mono text-xs text-ink">
              {u.address?.coordinates?.lat}, {u.address?.coordinates?.lng}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
