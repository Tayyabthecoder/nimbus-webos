import { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Cloud,
  CloudOff,
  Cpu,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Trash2,
} from 'lucide-react';
import { getAppById } from '../../config/appRegistry.js';
import { ACCENT_COLORS, WALLPAPERS } from '../../config/wallpapers.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useWindowStore } from '../../store/useWindowStore.js';

export function StatusBar() {
  const { user, lockScreen, logout } = useAuthStore();
  const {
    theme,
    accentColor,
    wallpaper,
    syncStatus,
    notifications,
    updateSettings,
    toggleLauncher,
    markAllNotificationsRead,
    clearNotifications,
  } = useSystemStore();
  const launchApp = useProcessStore((s) => s.launchApp);
  const windows = useWindowStore((s) => s.windows);
  const focusedWindowId = useWindowStore((s) => s.focusedWindowId);

  const [now, setNow] = useState(() => new Date());
  const [openMenu, setOpenMenu] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const focusedWin = windows.find((w) => w.id === focusedWindowId && !w.isMinimized);
  const activeApp = focusedWin ? getAppById(focusedWin.appId) : null;

  const togglePopover = (name) => {
    if (name === 'notifications') markAllNotificationsRead();
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  return (
    <>
      {openMenu && (
        <div
          className="fixed inset-0 z-[9100]"
          onClick={() => setOpenMenu(null)}
        />
      )}

      <header className="relative z-[9200] h-8 px-3 flex items-center justify-between os-glass border-x-0 border-t-0 text-xs">
        {/* Left: OS Menu + Focused App */}
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => togglePopover('os')}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-[var(--surface-hover)] font-semibold transition"
            >
              <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>WebOS</span>
            </button>

            {openMenu === 'os' && (
              <div className="absolute left-0 top-9 w-52 os-glass rounded-xl p-1.5 shadow-2xl animate-os-in">
                <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] mb-1">
                  <p className="font-semibold text-[var(--text-primary)] truncate">
                    {user?.username}
                  </p>
                  <p className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider">
                    {user?.role === 'guest' ? 'Guest Session' : 'Cloud Account'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    launchApp('settings');
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
                >
                  <Settings className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>System Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    lockScreen();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
                >
                  <Lock className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Lock Screen</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    logout();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 text-left mt-0.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>

          <span className="text-[var(--text-secondary)]">|</span>
          <span className="font-medium text-[var(--text-primary)]">
            {activeApp ? activeApp.name : 'Desktop'}
          </span>
        </div>

        {/* Center: Global Search Pill */}
        <button
          type="button"
          onClick={() => {
            setOpenMenu(null);
            toggleLauncher();
          }}
          className="hidden sm:flex items-center gap-2 px-3 py-0.5 rounded-full bg-black/15 hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] transition"
        >
          <Search className="w-3 h-3" />
          <span>Search apps &amp; commands</span>
          <kbd className="px-1.5 py-0.2 rounded bg-white/10 text-[10px] font-mono">
            Ctrl+Space
          </kbd>
        </button>

        {/* Right: Sync Status, Quick Settings, Notifications, Clock */}
        <div className="flex items-center gap-1.5">
          <div
            className="hidden md:flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-[var(--text-secondary)]"
            title={`Database sync: ${syncStatus}`}
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent)]" />
            ) : syncStatus === 'error' ? (
              <CloudOff className="w-3 h-3 text-rose-400" />
            ) : (
              <Cloud className="w-3 h-3 text-emerald-400" />
            )}
            <span className="capitalize">{syncStatus}</span>
          </div>

          {/* Quick Settings Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => togglePopover('quick')}
              className="p-1.5 rounded-md hover:bg-[var(--surface-hover)] transition"
              title="Quick Settings"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {openMenu === 'quick' && (
              <div className="absolute right-0 top-9 w-72 os-glass rounded-2xl p-3.5 shadow-2xl animate-os-in space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Appearance</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' })
                    }
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface-hover)] hover:brightness-110 text-[11px] font-medium"
                  >
                    {theme === 'dark' ? (
                      <>
                        <Moon className="w-3 h-3 text-[var(--accent)]" /> Dark
                      </>
                    ) : (
                      <>
                        <Sun className="w-3 h-3 text-amber-500" /> Light
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <span className="block text-[11px] text-[var(--text-secondary)] mb-1.5">
                    Accent Color
                  </span>
                  <div className="flex items-center gap-2">
                    {ACCENT_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => updateSettings({ accentColor: c.value })}
                        className="w-6 h-6 rounded-full flex items-center justify-center border border-white/20 transition hover:scale-110"
                        style={{ backgroundColor: c.value }}
                        title={c.name}
                      >
                        {accentColor === c.value && (
                          <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] text-[var(--text-secondary)] mb-1.5">
                    Wallpaper
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {WALLPAPERS.map((wp) => (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() => updateSettings({ wallpaper: wp.id })}
                        title={wp.name}
                        className={`h-8 rounded-lg border transition ${
                          wallpaper === wp.id
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                            : 'border-[var(--border-subtle)] opacity-80 hover:opacity-100'
                        }`}
                        style={{ background: wp.style }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Notifications Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => togglePopover('notifications')}
              className="relative p-1.5 rounded-md hover:bg-[var(--surface-hover)] transition"
              title="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadCount > 0 && (
                <span
                  className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
            </button>

            {openMenu === 'notifications' && (
              <div className="absolute right-0 top-9 w-80 os-glass rounded-2xl p-3 shadow-2xl animate-os-in">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                  <span className="font-semibold text-xs">Notifications</span>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" /> Clear
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="text-center py-6 text-[11px] text-[var(--text-secondary)]">
                    No notifications yet
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-xl bg-black/15 border border-[var(--border-subtle)] px-2.5 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[11px] truncate">
                            {n.title}
                          </span>
                          <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                            {n.time}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          {n.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pl-1.5 font-mono text-[11px] text-[var(--text-primary)]">
            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </header>
    </>
  );
}
