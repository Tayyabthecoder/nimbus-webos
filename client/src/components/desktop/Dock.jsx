import { useState } from 'react';
import { Pin, PinOff, Play, XCircle } from 'lucide-react';
import { APP_REGISTRY } from '../../config/appRegistry.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useWindowStore } from '../../store/useWindowStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function Dock() {
  const pinnedApps = useSystemStore((s) => s.pinnedApps);
  const togglePinApp = useSystemStore((s) => s.togglePinApp);
  const windows = useWindowStore((s) => s.windows);
  const focusedWindowId = useWindowStore((s) => s.focusedWindowId);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const launchApp = useProcessStore((s) => s.launchApp);
  const terminateProcess = useProcessStore((s) => s.terminateProcess);

  const [dockMenu, setDockMenu] = useState(null); // { app, x, y }

  const runningUnpinnedIds = Array.from(
    new Set(windows.map((w) => w.appId).filter((id) => !pinnedApps.includes(id)))
  );

  const dockApps = [...pinnedApps, ...runningUnpinnedIds]
    .map((id) => APP_REGISTRY.find((app) => app.id === id))
    .filter(Boolean);

  const handleAppClick = (appId) => {
    const appWindows = windows
      .filter((w) => w.appId === appId)
      .sort((a, b) => b.zIndex - a.zIndex);

    if (appWindows.length === 0) {
      launchApp(appId);
      return;
    }

    const topWin = appWindows[0];
    if (topWin.id === focusedWindowId && !topWin.isMinimized) {
      minimizeWindow(topWin.id);
    } else {
      focusWindow(topWin.id);
    }
  };

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[9000]">
      <nav
        aria-label="Application Dock"
        className="os-glass rounded-2xl px-2.5 py-2 flex items-center gap-1.5 shadow-2xl"
      >
        {dockApps.map((app) => {
          const matchingWindows = windows.filter((w) => w.appId === app.id);
          const isRunning = matchingWindows.length > 0;
          const isFocused = matchingWindows.some(
            (w) => w.id === focusedWindowId && !w.isMinimized
          );

          return (
            <button
              key={app.id}
              type="button"
              onClick={() => handleAppClick(app.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDockMenu({ app, x: e.clientX, y: e.clientY });
              }}
              className={`group relative flex flex-col items-center justify-center w-11 h-11 rounded-xl hover:bg-[var(--surface-hover)] hover:-translate-y-1 transition-all duration-150 ${
                isFocused ? 'bg-[var(--surface-hover)]' : ''
              }`}
            >
              <span className="pointer-events-none absolute -top-9 px-2.5 py-1 rounded-lg os-glass text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                {app.name}
                {matchingWindows.length > 1 ? ` (${matchingWindows.length})` : ''}
              </span>
              <AppIcon name={app.icon} className="w-5 h-5" color={app.color} />
              <span
                className={`mt-1 h-1 rounded-full transition-all ${
                  isFocused
                    ? 'w-3 opacity-100'
                    : isRunning
                      ? 'w-1 opacity-100'
                      : 'w-1 opacity-0'
                }`}
                style={{ backgroundColor: 'var(--accent)' }}
              />
            </button>
          );
        })}
      </nav>

      {dockMenu && (
        <>
          <div className="fixed inset-0 z-[9100]" onClick={() => setDockMenu(null)} />
          <div
            className="fixed z-[9200] w-48 os-glass rounded-xl p-1.5 shadow-2xl animate-os-in text-xs"
            style={{
              left: Math.max(12, Math.min(dockMenu.x - 80, window.innerWidth - 200)),
              bottom: 72,
            }}
          >
            <button
              type="button"
              onClick={() => {
                handleAppClick(dockMenu.app.id);
                setDockMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
            >
              <Play className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Open / Focus</span>
            </button>
            <button
              type="button"
              onClick={() => {
                togglePinApp(dockMenu.app.id);
                setDockMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
            >
              {pinnedApps.includes(dockMenu.app.id) ? (
                <>
                  <PinOff className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <span>Unpin from Dock</span>
                </>
              ) : (
                <>
                  <Pin className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Pin to Dock</span>
                </>
              )}
            </button>
            {windows.some((w) => w.appId === dockMenu.app.id) && (
              <button
                type="button"
                onClick={() => {
                  const targets = windows.filter((w) => w.appId === dockMenu.app.id);
                  for (const w of targets) terminateProcess(w.pid);
                  setDockMenu(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 text-left mt-0.5"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Close Windows</span>
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
