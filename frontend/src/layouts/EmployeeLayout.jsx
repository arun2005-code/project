import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  CalendarClock,
  ListChecks,
  History,
  MessageSquare,
  UserCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GopiTechLogo } from '../assets/logo';
import { LiveGreetingBanner } from '../components/common/LiveGreetingBanner';
import { AnimatedGlowOrbs } from '../components/common/AnimatedGlowOrbs';

const EMP_NAV_GROUPS = [
  {
    section: 'Overview',
    items: [{ to: '/employee/dashboard', label: 'My Dashboard', icon: LayoutDashboard }],
  },
  {
    section: 'Daily Work & Tasks',
    items: [
      { to: '/employee/daily-report', label: 'Submit Daily Report', icon: FilePlus2 },
      { to: '/employee/requests', label: 'Send Request / Leave', icon: MessageSquare },
      { to: '/employee/tasks', label: 'My Tasks', icon: ListChecks },
    ],
  },
  {
    section: 'Attendance & Reports',
    items: [
      { to: '/employee/attendance', label: 'My Attendance', icon: CalendarClock },
      { to: '/employee/history', label: 'Work History', icon: History },
    ],
  },
  {
    section: 'Account',
    items: [{ to: '/employee/profile', label: 'My Profile', icon: UserCircle }],
  },
];

export function EmployeeLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const SidebarContent = () => (
    <div className="flex h-full flex-col border-r border-pink-200/80 bg-gradient-to-b from-pink-50 via-rose-50/70 to-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-5">
        <GopiTechLogo variant="dark" />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {user?.employee && (
        <div className="mx-4 mt-4 rounded-xl bg-brand-50 p-3 border border-brand-100">
          <p className="text-xs font-bold text-brand-900">{user.employee.employeeId}</p>
          <p className="text-xs text-brand-700 truncate">{user.employee.designation}</p>
          <p className="text-[11px] text-slate-500 truncate">{user.employee.department}</p>
        </div>
      )}

      <nav className="mt-4 flex-1 space-y-4 px-3 overflow-y-auto pb-4">
        {EMP_NAV_GROUPS.map((group) => (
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
                        : 'text-slate-700 hover:bg-pink-100/80 hover:text-rose-950 hover:translate-x-1'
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

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
            style={{ backgroundColor: user?.employee?.avatarColor || '#1D4ED8' }}
          >
            {(user?.fullName || 'EM').slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
            <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-rose-600 hover:text-white hover:border-rose-600"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-pink-50/30">
      <AnimatedGlowOrbs variant="workspace" />
      <aside className="hidden w-64 shrink-0 lg:block fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-64 shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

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
              Employee Work Tracking Workspace
            </span>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {todayLabel}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          <LiveGreetingBanner name={user?.fullName || 'Employee'} />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
