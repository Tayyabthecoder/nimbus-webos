import { useEffect, useState } from 'react';
import { CornerDownLeft, FileText, Folder, Search } from 'lucide-react';
import { APP_REGISTRY } from '../../config/appRegistry.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function Launcher() {
  const launcherOpen = useSystemStore((s) => s.launcherOpen);
  const setLauncherOpen = useSystemStore((s) => s.setLauncherOpen);
  const launchApp = useProcessStore((s) => s.launchApp);
  const nodes = useVfsStore((s) => s.nodes);
  const openFileNode = useVfsStore((s) => s.openFileNode);
  const getFullPath = useVfsStore((s) => s.getFullPath);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!launcherOpen) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [launcherOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!launcherOpen) return null;

  const q = query.trim().toLowerCase();

  const matchingApps = APP_REGISTRY.filter(
    (app) =>
      !q ||
      app.name.toLowerCase().includes(q) ||
      app.description.toLowerCase().includes(q)
  ).map((app) => ({ kind: 'app', id: app.id, app }));

  const matchingFiles = q
    ? nodes
        .filter((n) => !n.isTrashed && n.name.toLowerCase().includes(q))
        .slice(0, 6)
        .map((node) => ({ kind: 'node', id: node._id, node }))
    : [];

  const results = [...matchingApps, ...matchingFiles];

  const activateResult = (item) => {
    setLauncherOpen(false);
    if (item.kind === 'app') {
      launchApp(item.app.id);
    } else {
      openFileNode(item.node);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setLauncherOpen(false);
    } else if (e.key === 'ArrowDown' && results.length > 0) {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp' && results.length > 0) {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter' && results.length > 0) {
      activateResult(results[selectedIndex] || results[0]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9500] flex items-start justify-center pt-24 px-4 bg-black/40 backdrop-blur-sm"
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
            placeholder="Search WebOS apps & VFS files..."
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-[var(--text-secondary)]">
            ESC
          </kbd>
        </div>

        <div className="p-2 max-h-80 overflow-y-auto space-y-0.5">
          {results.length === 0 ? (
            <p className="text-center py-8 text-xs text-[var(--text-secondary)]">
              No matching apps or files found
            </p>
          ) : (
            results.map((item, index) => (
              <button
                key={`${item.kind}_${item.id}`}
                type="button"
                onClick={() => activateResult(item)}
                onMouseEnter={() => setSelectedIndex(index)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                  index === selectedIndex
                    ? 'bg-[var(--surface-hover)] ring-1 ring-[var(--accent)]/40'
                    : 'hover:bg-[var(--surface-hover)]'
                }`}
              >
                {item.kind === 'app' ? (
                  <>
                    <div className="w-9 h-9 rounded-xl bg-black/20 border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                      <AppIcon name={item.app.icon} className="w-5 h-5" color={item.app.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {item.app.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {item.app.description}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-9 h-9 rounded-xl bg-black/20 border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                      {item.node.type === 'folder' ? (
                        <Folder className="w-5 h-5 text-sky-400" />
                      ) : (
                        <FileText className="w-5 h-5 text-amber-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {item.node.name}
                      </p>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)] truncate">
                        {getFullPath(item.node._id)}
                      </p>
                    </div>
                  </>
                )}

                {index === selectedIndex && (
                  <CornerDownLeft className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
