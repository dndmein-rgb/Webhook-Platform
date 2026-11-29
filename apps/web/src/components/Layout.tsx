import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Icons } from "./Icons";

const navItem = ({ isActive }: { isActive: boolean }) =>
  [
    "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors duration-150",
    isActive
      ? "bg-accent-muted text-accent"
      : "text-muted hover:bg-surface hover:text-fg",
  ].join(" ");

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const signOut = () => {
    void logout().finally(() => {
      navigate("/login");
    });
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-3 py-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-white">
          <Icons.logo size={15} />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold tracking-tight text-fg">
            Webhook Platform
          </div>
          <div className="text-[11px] text-faint">Delivery infrastructure</div>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 px-2">
        <div className="ui-section-label mb-1.5 px-2.5">Workspace</div>
        <NavLink to="/projects" className={navItem} onClick={() => {setMobileOpen(false)}}>
          <Icons.projects size={16} />
          Projects
        </NavLink>
      </nav>

      <div className="mt-auto border-t border-border p-3">
        <div className="mb-2 truncate px-1 text-xs text-muted" title={user?.email}>
          {user?.email ?? "Signed in"}
        </div>
        <button type="button" onClick={signOut} className="ui-btn-ghost w-full justify-start gap-2 px-2 py-1.5 text-[13px]">
          <Icons.logout size={15} />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 border-r border-border bg-panel md:block">
        {sidebar}
      </aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-12 items-center justify-between border-b border-border bg-panel/95 px-4 backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-accent text-white">
            <Icons.logo size={12} />
          </div>
          <span className="text-sm font-semibold">Webhooks</span>
        </div>
        <button
          type="button"
          className="ui-btn-ghost p-2"
          aria-label="Toggle menu"
          onClick={() => {setMobileOpen((v) => !v)}}
        >
          {mobileOpen ? <Icons.x size={18} /> : <Icons.menu size={18} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
            onClick={() => {setMobileOpen(false)}}
            aria-hidden
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-[260px] border-r border-border bg-panel shadow-lg md:hidden">
            {sidebar}
          </aside>
        </>
      )}

      <main className="min-w-0 flex-1 pt-12 md:pt-0">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}