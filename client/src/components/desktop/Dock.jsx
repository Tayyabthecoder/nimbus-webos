import { APP_REGISTRY } from '../../config/appRegistry.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useWindowStore } from '../../store/useWindowStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function Dock() {
  const pinnedApps = useSystemStore((s) => s.pinnedApps);
  const windows = useWindowStore((s) => s.windows);
  const focusedWindowId = useWindowStore((s) => s.focusedWindowId);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const launchApp = useProcessStore((s) => s.launchApp);

  const dockApps = pinnedApps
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
    </div>
  );
}
