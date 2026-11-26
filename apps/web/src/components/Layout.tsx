import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const navItem = ({ isActive }: { isActive: boolean }) =>
  [
    "block rounded-md px-3 py-2 text-sm transition",
    isActive ? "bg-accent/15 text-accent" : "text-muted hover:bg-border/50 hover:text-white",
  ].join(" ");

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 flex-col border-r border-border bg-panel p-4">
        <div className="mb-6 px-3 text-lg font-semibold">Webhooks</div>
        <nav className="flex flex-col gap-1">
          <NavLink to="/projects" className={navItem}>
            Projects
          </NavLink>
        </nav>
        <div className="mt-auto border-t border-border pt-4 text-xs text-muted">
          <div className="truncate px-3">{user?.email ?? "Signed in"}</div>
          <button
            className="mt-2 w-full rounded-md px-3 py-2 text-left text-sm text-muted hover:bg-border/50 hover:text-white"
            onClick={() => {
              void logout()
                .catch((error: unknown) => {
                  console.error("Logout failed:", error);
                })
                .finally(() => {
                  navigate("/login");
                });
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}