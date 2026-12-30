import {
  Activity,
  ArchiveRestore,
  BriefcaseBusiness,
  Building2,
  CalendarCheck,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  Search,
  Settings,
  Users,
  X
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { SearchPanel } from "../features/search/SearchPanel";
import { api } from "../lib/api";
import type { AuthSession, SearchResponse } from "../lib/types";

const navigation = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Workbench", href: "/workbench", icon: ClipboardList },
  { label: "Prospects", href: "/prospects", icon: ListChecks },
  { label: "Companies", href: "/companies", icon: Building2 },
  { label: "People", href: "/people", icon: Users },
  { label: "Follow-ups", href: "/follow-ups", icon: CalendarCheck },
  { label: "Opportunities", href: "/opportunities", icon: BriefcaseBusiness },
  { label: "Activity", href: "/activity", icon: Activity },
  { label: "Messages", href: "/communications", icon: MessageSquareText },
  { label: "Recovery", href: "/recovery", icon: ArchiveRestore },
  { label: "Settings", href: "/settings", icon: Settings }
];

export function AppLayout({ onLogout, session }: { onLogout: () => void; session: AuthSession }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResponse>({ companies: [], people: [] });

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setSearchResults({ companies: [], people: [] });
      return;
    }

    const timeout = window.setTimeout(() => {
      api.search(term).then(setSearchResults).catch(() => setSearchResults({ companies: [], people: [] }));
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [query]);

  return (
    <div className="min-h-screen bg-stone-50 text-slate-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <SidebarContent onLogout={onLogout} session={session} />
      </aside>

      {menuOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Close navigation" className="absolute inset-0 bg-slate-950/30" onClick={() => setMenuOpen(false)} type="button" />
          <aside className="relative h-full w-72 border-r border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <Link className="font-semibold" onClick={() => setMenuOpen(false)} to="/">
                Maintio CRM
              </Link>
              <button className="icon-button" onClick={() => setMenuOpen(false)} type="button">
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent onLogout={onLogout} onNavigate={() => setMenuOpen(false)} session={session} />
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex min-h-16 items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <button className="icon-button lg:hidden" onClick={() => setMenuOpen(true)} type="button">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">Daily sales workspace</p>
                <Badge tone="green">Local V1</Badge>
                <Badge tone="blue">Admin</Badge>
              </div>
              <p className="truncate text-xs text-slate-500">Company - People - Interaction - Next action</p>
            </div>
            <button className="icon-button" onClick={onLogout} title="Sign out" type="button">
              <LogOut className="h-5 w-5" />
            </button>
            <div className="relative hidden w-full max-w-md md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Search company, person, email, phone..." value={query} />
              <SearchPanel query={query} results={searchResults} />
            </div>
          </div>
          <div className="border-t border-slate-100 px-4 py-3 md:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input pl-9" onChange={(event) => setQuery(event.target.value)} placeholder="Search prospects..." value={query} />
              <SearchPanel query={query} results={searchResults} />
            </div>
          </div>
        </header>

        <main className="px-4 py-5 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function SidebarContent({ onLogout, onNavigate, session }: { onLogout: () => void; onNavigate?: () => void; session: AuthSession }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-5 py-5">
        <Link className="block" onClick={onNavigate} to="/">
          <h1 className="text-lg font-semibold tracking-normal text-slate-950">Maintio CRM</h1>
          <p className="mt-1 text-sm text-slate-500">Personal B2B sales tracker</p>
        </Link>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition",
                  isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                ].join(" ")
              }
              end={item.href === "/"}
              key={item.href}
              onClick={onNavigate}
              to={item.href}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-4">
        <div className="rounded-md bg-emerald-50 p-3">
          <p className="text-sm font-medium text-emerald-950">Focus today</p>
          <p className="mt-1 text-xs text-emerald-800">Clear overdue work, then work a 20-prospect batch.</p>
        </div>
        <div className="mt-3 rounded-md border border-slate-200 bg-white p-3">
          <p className="text-xs font-medium uppercase tracking-normal text-slate-500">Signed in</p>
          <p className="mt-1 truncate text-sm font-medium text-slate-900">Admin: {session.user.username}</p>
          <button className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-950" onClick={onLogout} type="button">
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
