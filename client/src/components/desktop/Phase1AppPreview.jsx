import { Check, Moon, Sun, X } from 'lucide-react';
import { getAppById } from '../../config/appRegistry.js';
import { ACCENT_COLORS, WALLPAPERS } from '../../config/wallpapers.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function Phase1AppPreview() {
  const activeAppPreview = useSystemStore((s) => s.activeAppPreview);
  const closeAppPreview = useSystemStore((s) => s.closeAppPreview);
  const theme = useSystemStore((s) => s.theme);
  const accentColor = useSystemStore((s) => s.accentColor);
  const wallpaper = useSystemStore((s) => s.wallpaper);
  const updateSettings = useSystemStore((s) => s.updateSettings);
  const user = useAuthStore((s) => s.user);

  if (!activeAppPreview) return null;
  const app = getAppById(activeAppPreview);
  if (!app) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-6 pointer-events-none">
      <div className="pointer-events-auto w-full max-w-2xl os-window-surface rounded-2xl border border-[var(--border-subtle)] overflow-hidden animate-os-in">
        {/* Window Titlebar */}
        <div className="h-10 px-4 flex items-center justify-between border-b border-[var(--border-subtle)] bg-black/15">
          <div className="flex items-center gap-2.5">
            <AppIcon name={app.icon} className="w-4 h-4" color={app.color} />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {app.name}
            </span>
          </div>
          <button
            type="button"
            onClick={closeAppPreview}
            className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:bg-rose-500 hover:text-white transition"
            aria-label="Close window"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body */}
        {app.id === 'settings' ? (
          <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="text-sm font-semibold">{user?.username}</h2>
                <p className="text-xs text-[var(--text-secondary)]">{user?.email}</p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--surface-hover)] border border-[var(--border-subtle)] uppercase">
                {user?.role}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold">Color Theme</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Synced directly with MongoDB settings
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                    theme === 'dark'
                      ? 'border-[var(--accent)] bg-[var(--surface-hover)]'
                      : 'border-[var(--border-subtle)] opacity-70'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" /> Dark
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                    theme === 'light'
                      ? 'border-[var(--accent)] bg-[var(--surface-hover)]'
                      : 'border-[var(--border-subtle)] opacity-70'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" /> Light
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold mb-2">Accent Color</p>
              <div className="flex items-center gap-2.5">
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => updateSettings({ accentColor: c.value })}
                    className="w-8 h-8 rounded-full flex items-center justify-center border border-white/20 transition hover:scale-105"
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

            <div>
              <p className="text-xs font-semibold mb-2">Desktop Wallpaper</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {WALLPAPERS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => updateSettings({ wallpaper: wp.id })}
                    className={`group rounded-xl overflow-hidden border text-left transition ${
                      wallpaper === wp.id
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                        : 'border-[var(--border-subtle)] opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="h-14 w-full" style={{ background: wp.style }} />
                    <div className="px-2 py-1 text-[10px] font-medium truncate bg-black/20">
                      {wp.name}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-7 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-black/20 border border-[var(--border-subtle)] flex items-center justify-center">
              <AppIcon name={app.icon} className="w-7 h-7" color={app.color} />
            </div>
            <h2 className="text-base font-semibold">{app.name}</h2>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              {app.description}
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--accent)]">
              Phase 1 Shell Registered &bull; Default Window {app.defaultSize.width}x
              {app.defaultSize.height}
            </div>
            {app.supportedExtensions.length > 0 && (
              <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                Associated files: {app.supportedExtensions.join(', ')}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
