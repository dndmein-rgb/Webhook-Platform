import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const navItem = ({ isActive }: { isActive: boolean }) =>
  [
    "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition",
    isActive ? "bg-accent/15 text-accent" : "text-muted hover:bg-border/40 hover:text-white",
  ].join(" ");

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-border bg-panel p-4">
        <div className="mb-6 flex items-center gap-2 px-3">
          <span className="h-6 w-6 rounded-md bg-accent" aria-hidden />
          <span className="text-base font-semibold tracking-tight">Webhooks</span>
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink to="/projects" className={navItem}>
            Projects
          </NavLink>
        </nav>
        <div className="mt-auto border-t border-border pt-4">
          <div className="truncate px-3 text-xs text-muted" title={user?.email}>
            {user?.email ?? "Signed in"}
          </div>
          <button
            type="button"
            className="mt-2 w-full rounded-md px-3 py-2 text-left text-sm text-muted hover:bg-border/40 hover:text-white"
            onClick={() => {
              void logout().finally(() => {
                navigate("/login");
              });
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-8 py-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}