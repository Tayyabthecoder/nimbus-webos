import { useMemo, useState } from 'react';
import { Check, HardDrive, Image, Lock, LogOut, Moon, Palette, Sun, User } from 'lucide-react';
import { ACCENT_COLORS, WALLPAPERS } from '../../config/wallpapers.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsApp() {
  const { user, lockScreen, logout } = useAuthStore();
  const { theme, accentColor, wallpaper, updateSettings } = useSystemStore();
  const nodes = useVfsStore((s) => s.nodes);

  const [tab, setTab] = useState('appearance');

  const storageStats = useMemo(() => {
    let totalBytes = 0;
    let folders = 0;
    let files = 0;
    let trashed = 0;
    let mediaFiles = 0;

    for (const n of nodes) {
      if (n.isTrashed) trashed += 1;
      else if (n.type === 'folder') folders += 1;
      else files += 1;
      if (n.type === 'file') {
        totalBytes += n.size || 0;
        if (n.gridFsId) mediaFiles += 1;
      }
    }
    return { totalBytes, folders, files, trashed, mediaFiles };
  }, [nodes]);

  const navItems = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'wallpaper', label: 'Wallpaper', icon: Image },
    { id: 'account', label: 'Account', icon: User },
    { id: 'storage', label: 'Storage', icon: HardDrive },
  ];

  return (
    <div className="h-full flex text-xs text-[var(--text-primary)]">
      {/* Sidebar */}
      <aside className="w-44 shrink-0 border-r border-[var(--border-subtle)] bg-black/15 p-2.5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition ${
                active
                  ? 'bg-[var(--surface-hover)] text-[var(--accent)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Panel */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {tab === 'appearance' && (
          <>
            <div>
              <h2 className="text-sm font-semibold">Theme Mode</h2>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Changes apply immediately and persist in MongoDB.
              </p>
              <div className="grid grid-cols-2 gap-3 mt-3 max-w-sm">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    theme === 'dark'
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Moon className="w-5 h-5 text-sky-400 mb-2" />
                  <p className="font-semibold">Dark Spatial</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">Low-glare glass</p>
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    theme === 'light'
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Sun className="w-5 h-5 text-amber-400 mb-2" />
                  <p className="font-semibold">Light Frost</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">Crisp alabaster</p>
                </button>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold">Accent Color</h2>
              <div className="flex items-center gap-3 mt-3">
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => updateSettings({ accentColor: c.value })}
                    className="w-9 h-9 rounded-full flex items-center justify-center border border-white/20 transition hover:scale-110"
                    style={{ backgroundColor: c.value }}
                    title={c.name}
                  >
                    {accentColor === c.value && (
                      <Check className="w-4 h-4 text-slate-950 stroke-[3]" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'wallpaper' && (
          <div>
            <h2 className="text-sm font-semibold">Desktop Wallpaper</h2>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              Choose a spatial backdrop for your desktop and lock screen.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
              {WALLPAPERS.map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => updateSettings({ wallpaper: wp.id })}
                  className={`rounded-xl overflow-hidden border text-left transition ${
                    wallpaper === wp.id
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                      : 'border-[var(--border-subtle)] opacity-85 hover:opacity-100'
                  }`}
                >
                  <div className="h-24 w-full" style={{ background: wp.style }} />
                  <div className="px-3 py-2 bg-black/20 flex items-center justify-between">
                    <span className="font-medium text-[11px]">{wp.name}</span>
                    {wallpaper === wp.id && (
                      <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'account' && (
          <div className="space-y-4 max-w-md">
            <div className="rounded-2xl bg-black/20 border border-[var(--border-subtle)] p-4 flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-slate-950 font-bold text-lg"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {user?.username?.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold truncate">{user?.username}</h3>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  {user?.email}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[10px] font-mono uppercase">
                {user?.role}
              </span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={lockScreen}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] font-medium transition"
              >
                <Lock className="w-3.5 h-3.5" /> Lock Screen
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500 hover:text-white font-medium transition"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>
        )}

        {tab === 'storage' && (
          <div className="space-y-4 max-w-md">
            <div>
              <h2 className="text-sm font-semibold">MongoDB &amp; GridFS Footprint</h2>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Live Virtual File System metrics for your workspace.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">Total Used</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {formatBytes(storageStats.totalBytes)}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">Active Files / Folders</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {storageStats.files} / {storageStats.folders}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">GridFS Media Items</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {storageStats.mediaFiles}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">Trash Items</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {storageStats.trashed}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
