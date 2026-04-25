import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { Button } from "../components/ui/Button";
import { useNavigate } from "react-router-dom";

export function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-ink">Profile & settings</h2>
        <p className="text-sm text-ink-muted">Theme, session, and account summary.</p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
        <h3 className="text-sm font-semibold text-ink">Account</h3>
        {user ? (
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Name</dt>
              <dd className="font-medium text-ink">
                {user.firstName} {user.lastName}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Email</dt>
              <dd className="text-ink">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-muted">Role (RBAC)</dt>
              <dd className="uppercase text-ink">{user.role}</dd>
            </div>
          </dl>
        ) : null}
        {user?.image ? (
          <img
            src={user.image}
            alt=""
            className="mt-4 h-20 w-20 rounded-2xl object-cover"
          />
        ) : null}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-surface p-6 dark:border-slate-700">
        <h3 className="text-sm font-semibold text-ink">Appearance</h3>
        <fieldset className="mt-4 flex gap-3">
          <legend className="sr-only">Theme</legend>
          {(["light", "dark"] as const).map((t) => (
            <label
              key={t}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                theme === t
                  ? "border-accent bg-accent/10"
                  : "border-slate-200 dark:border-slate-600"
              }`}
            >
              <input
                type="radio"
                name="theme"
                checked={theme === t}
                onChange={() => setTheme(t)}
              />
              {t === "light" ? "Light" : "Dark"}
            </label>
          ))}
        </fieldset>
      </section>
      <Button
        variant="danger"
        onClick={() => {
          logout();
          navigate("/login", { replace: true });
        }}
      >
        Sign out everywhere on this device
      </Button>
    </div>
  );
}
