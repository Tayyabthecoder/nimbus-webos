import { useEffect, useState } from 'react';
import { CornerDownLeft, Search } from 'lucide-react';
import { APP_REGISTRY } from '../../config/appRegistry.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function Launcher() {
  const launcherOpen = useSystemStore((s) => s.launcherOpen);
  const setLauncherOpen = useSystemStore((s) => s.setLauncherOpen);
  const openAppPreview = useSystemStore((s) => s.openAppPreview);

  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!launcherOpen) setQuery('');
  }, [launcherOpen]);

  if (!launcherOpen) return null;

  const filtered = APP_REGISTRY.filter(
    (app) =>
      app.name.toLowerCase().includes(query.toLowerCase()) ||
      app.description.toLowerCase().includes(query.toLowerCase())
  );

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setLauncherOpen(false);
    } else if (e.key === 'Enter' && filtered.length > 0) {
      openAppPreview(filtered[0].id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-24 px-4 bg-black/40 backdrop-blur-sm"
      onClick={() => setLauncherOpen(false)}
    >
      <div
        className="w-full max-w-lg os-glass rounded-2xl shadow-2xl overflow-hidden animate-os-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search WebOS apps..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-[var(--text-secondary)]">
            ESC
          </kbd>
        </div>

        <div className="p-2 max-h-80 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="text-center py-8 text-xs text-[var(--text-secondary)]">
              No matching apps found
            </p>
          ) : (
            filtered.map((app, index) => (
              <button
                key={app.id}
                type="button"
                onClick={() => openAppPreview(app.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                  index === 0 ? 'bg-[var(--surface-hover)]' : 'hover:bg-[var(--surface-hover)]'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-black/20 border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                  <AppIcon name={app.icon} className="w-5 h-5" color={app.color} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {app.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                    {app.description}
                  </p>
                </div>
                {index === 0 && (
                  <CornerDownLeft className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
