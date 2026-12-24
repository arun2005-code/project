import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CheckSquare,
  FileBarChart2,
  MapPin,
  MessageSquare,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GopiTechLogo } from '../assets/logo';
import { LiveGreetingBanner } from '../components/common/LiveGreetingBanner';
import { AnimatedGlowOrbs } from '../components/common/AnimatedGlowOrbs';

const NAV_GROUPS = [
  {
    section: 'Overview',
    items: [{ to: '/md/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    section: 'Shops & Branches',
    items: [{ to: '/md/shops', label: 'Shop Locations', icon: MapPin }],
  },
  {
    section: 'Employee Details',
    items: [
      { to: '/md/employees', label: 'Employees', icon: Users },
      { to: '/md/attendance', label: 'Attendance', icon: CalendarCheck },
      { to: '/md/tasks', label: 'Tasks Tracker', icon: CheckSquare },
      { to: '/md/requests', label: 'Employee Requests', icon: MessageSquare },
    ],
  },
  {
    section: 'Reports & PDF',
    items: [{ to: '/md/reports', label: 'Reports & PDF', icon: FileBarChart2 }],
  },
  {
    section: 'System',
    items: [{ to: '/md/settings', label: 'Settings', icon: Settings }],
  },
];

export function MDLayout() {
  const { user, isMD, userShop, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const SidebarContent = () => (
    <div className="flex h-full flex-col border-r border-pink-200/80 bg-gradient-to-b from-pink-50 via-rose-50/90 to-pink-100/70 text-slate-800">
      <div className="flex items-center justify-between border-b border-pink-200/70 px-5 py-5">
        <GopiTechLogo variant="dark" />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-rose-500 hover:bg-pink-200/50 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mx-4 mt-4 rounded-xl bg-white/80 px-3 py-2 text-xs font-semibold text-rose-800 flex items-center gap-2 border border-pink-200 shadow-sm">
        <ShieldCheck className="h-4 w-4 text-pink-600 shrink-0" />
        <span className="truncate">
          {isMD ? 'MD / All Shops Access' : `Admin: ${userShop || 'Own Shop'}`}
        </span>
      </div>

      <nav className="mt-4 flex-1 space-y-4 px-3 overflow-y-auto pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.section}>
            <p className="mb-1.5 px-3 text-[10px] font-extrabold uppercase tracking-widest text-rose-700/70">
              {group.section}
            </p>
            <div className="space-y-1">
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-gradient-to-r from-rose-700 via-pink-600 to-fuchsia-700 text-white shadow-[0_6px_22px_-3px_rgba(190,24,93,0.65)] translate-x-1'
                        : 'text-slate-700 hover:bg-pink-200/60 hover:text-rose-950 hover:translate-x-1'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-pink-200/70 p-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-600 to-rose-500 text-sm font-bold text-white shadow-sm">
            {(user?.fullName || 'MD').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
            <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-pink-200 bg-white/80 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-600 hover:text-white hover:border-rose-600"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-pink-50/30">
      <AnimatedGlowOrbs variant="workspace" />
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-64 shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="hidden text-sm font-semibold text-slate-700 sm:inline">
              {isMD ? 'NexaShift MD Executive Control Center (All Shops)' : `NexaShift Shop Admin — ${userShop}`}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200">
              {todayLabel}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <LiveGreetingBanner name={user?.fullName || 'Admin'} />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
