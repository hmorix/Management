import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import {
  Database, LayoutDashboard, Server, Code2, Activity,
  Calendar, Settings, LogOut, Menu, X, Bell, ChevronDown,
  Zap,
} from 'lucide-react';
import clsx from 'clsx';

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/projects', icon: Server, label: 'Projects' },
  { to: '/sql-editor', icon: Code2, label: 'SQL Editor' },
  { to: '/health', icon: Activity, label: 'Health Monitor' },
  { to: '/schedule', icon: Calendar, label: 'Scheduler' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function DashboardLayout() {
  const { admin, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-dark-900 flex">
      {/* Sidebar Overlay (mobile) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-dark-950/80 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          'fixed top-0 left-0 h-full w-64 bg-dark-850 border-r border-dark-700 z-50',
          'flex flex-col transition-transform duration-300 ease-in-out',
          'lg:translate-x-0 lg:static lg:z-auto',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between p-4 border-b border-dark-700">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-brand-500/10 border border-brand-500/20 rounded-lg flex items-center justify-center">
              <Database className="w-4 h-4 text-brand-400" />
            </div>
            <div>
              <h1 className="font-bold text-sm text-gradient">Supabase Hub</h1>
              <p className="text-xs text-dark-500">Admin Panel</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden btn-ghost p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                clsx('sidebar-link', isActive && 'active')
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User info at bottom */}
        <div className="p-3 border-t border-dark-700">
          <div className="flex items-center gap-3 p-2 rounded-lg bg-dark-800">
            <div className="w-8 h-8 bg-brand-500/20 rounded-full flex items-center justify-center">
              <span className="text-brand-400 text-sm font-bold">
                {admin?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-dark-100 truncate">{admin?.name}</p>
              <p className="text-xs text-dark-500 truncate">{admin?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="btn-ghost w-full mt-2 text-red-400 hover:text-red-300 hover:bg-red-500/10"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-dark-900/80 backdrop-blur border-b border-dark-800 safe-top">
          <div className="flex items-center justify-between px-4 h-14">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="btn-ghost p-2 lg:hidden"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="hidden sm:flex items-center gap-2">
                <Zap className="w-4 h-4 text-brand-400" />
                <span className="text-sm text-dark-400">All systems operational</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 btn-ghost rounded-lg px-3 py-1.5"
                >
                  <div className="w-6 h-6 bg-brand-500/20 rounded-full flex items-center justify-center">
                    <span className="text-brand-400 text-xs font-bold">
                      {admin?.name?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <span className="hidden sm:block text-sm text-dark-300">{admin?.name}</span>
                  <ChevronDown className="w-3 h-3 text-dark-500" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-1 w-48 card shadow-xl shadow-dark-950/50 py-1 z-50 animate-fade-in">
                    <div className="px-3 py-2 border-b border-dark-700">
                      <p className="text-xs font-medium text-dark-200">{admin?.name}</p>
                      <p className="text-xs text-dark-500">{admin?.email}</p>
                    </div>
                    <NavLink
                      to="/settings"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-dark-300 hover:text-dark-100 hover:bg-dark-700"
                    >
                      <Settings className="w-4 h-4" />
                      Settings
                    </NavLink>
                    <button
                      onClick={() => { handleLogout(); setUserMenuOpen(false); }}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 w-full text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto p-4 md:p-6 pb-20 lg:pb-6">
          <Outlet />
        </main>

        {/* Mobile bottom nav */}
        <nav className="fixed bottom-0 left-0 right-0 lg:hidden bg-dark-900/95 backdrop-blur border-t border-dark-800 z-30 mobile-nav">
          <div className="flex items-center justify-around px-2 pt-2">
            {NAV_ITEMS.slice(0, 5).map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  clsx(
                    'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-all duration-200',
                    isActive
                      ? 'text-brand-400'
                      : 'text-dark-500 hover:text-dark-300'
                  )
                }
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{label.split(' ')[0]}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
