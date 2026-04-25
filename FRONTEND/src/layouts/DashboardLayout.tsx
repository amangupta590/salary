import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth, type Permission } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { useNotifications } from "../contexts/NotificationContext";
import { Button } from "../components/ui/Button";
import { ToastStack } from "../components/ToastStack";
import { useMemo, useState } from "react";

const nav: { to: string; label: string; perm: Permission }[] = [
  { to: "/", label: "Dashboard", perm: "dashboard:view" },
  { to: "/users", label: "Users", perm: "users:view" },
  { to: "/products", label: "Products", perm: "products:view" },
  { to: "/products/new", label: "New product", perm: "products:edit" },
  { to: "/orders", label: "Orders", perm: "orders:view" },
  { to: "/analytics", label: "Analytics", perm: "analytics:view" },
  { to: "/settings", label: "Settings", perm: "settings:profile" },
];

export function DashboardLayout() {
  const { user, logout, can } = useAuth();
  const { theme, toggle } = useTheme();
  const { items } = useNotifications();
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const links = useMemo(() => nav.filter((n) => can(n.perm)), [can]);

  return (
    <div className="relative min-h-screen bg-surface-muted/80">
      <a
        href="#main-content"
        className="absolute left-4 top-0 z-[100] -translate-y-full rounded-b-lg bg-accent px-4 py-2 text-sm font-medium text-white shadow-md transition-transform focus:translate-y-0 focus:outline-none"
      >
        Skip to main content
      </a>
      <ToastStack />
      <div className="flex">
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 bg-surface transition-transform dark:border-slate-700 lg:static lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          aria-label="Main navigation"
        >
          <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-4 dark:border-slate-700">
            <span className="text-lg font-bold tracking-tight text-accent">Admin</span>
            <span className="text-xs text-ink-muted">Commerce</span>
          </div>
          <nav className="flex flex-col gap-1 p-3" role="navigation">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === "/"}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-accent/15 text-accent"
                      : "text-ink-muted hover:bg-surface-muted hover:text-ink"
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="absolute bottom-0 left-0 right-0 border-t border-slate-200 p-3 dark:border-slate-700">
            <p className="truncate text-xs text-ink-muted">
              Signed in as{" "}
              <span className="font-medium text-ink">{user?.username}</span>
            </p>
            <p className="text-[10px] uppercase text-ink-muted">Role: {user?.role}</p>
          </div>
        </aside>
        {sidebarOpen ? (
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        ) : null}
        <div className="flex min-h-screen flex-1 flex-col lg:ml-0">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-surface/95 px-4 backdrop-blur dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                className="lg:hidden"
                aria-label="Open menu"
                onClick={() => setSidebarOpen(true)}
              >
                ☰
              </Button>
              <h1 className="text-sm font-semibold text-ink sm:text-base">
                E‑Commerce Admin
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Button
                  variant="secondary"
                  aria-haspopup="true"
                  aria-expanded={openMenu}
                  onClick={() => setOpenMenu((v) => !v)}
                >
                  Alerts
                  {items.length ? (
                    <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">
                      {items.length}
                    </span>
                  ) : null}
                </Button>
                {openMenu ? (
                  <div
                    className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-surface p-2 shadow-lg dark:border-slate-600"
                    role="menu"
                  >
                    {items.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs text-ink-muted">
                        No notifications
                      </p>
                    ) : (
                      items.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-lg px-2 py-2 text-xs hover:bg-surface-muted"
                          role="menuitem"
                        >
                          <p className="font-medium text-ink">{n.title}</p>
                          {n.message ? (
                            <p className="text-ink-muted">{n.message}</p>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
              <Button
                variant="secondary"
                onClick={toggle}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              >
                {theme === "dark" ? "Light" : "Dark"}
              </Button>
              <Button variant="ghost" onClick={() => navigate("/settings")}>
                Profile
              </Button>
              <Button
                variant="danger"
                className="!px-3"
                onClick={() => {
                  logout();
                  navigate("/login", { replace: true });
                }}
              >
                Log out
              </Button>
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6 lg:p-8" id="main-content">
            <Suspense
              fallback={
                <div className="flex min-h-[40vh] items-center justify-center text-sm text-ink-muted">
                  Loading page…
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </div>
  );
}
