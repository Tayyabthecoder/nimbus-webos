import { APP_REGISTRY } from '../../config/appRegistry.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function Dock() {
  const pinnedApps = useSystemStore((s) => s.pinnedApps);
  const activeAppPreview = useSystemStore((s) => s.activeAppPreview);
  const openAppPreview = useSystemStore((s) => s.openAppPreview);

  const dockApps = pinnedApps
    .map((id) => APP_REGISTRY.find((app) => app.id === id))
    .filter(Boolean);

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40">
      <nav
        aria-label="Application Dock"
        className="os-glass rounded-2xl px-2.5 py-2 flex items-center gap-1.5 shadow-2xl"
      >
        {dockApps.map((app) => {
          const isActive = activeAppPreview === app.id;
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => openAppPreview(app.id)}
              className="group relative flex flex-col items-center justify-center w-11 h-11 rounded-xl hover:bg-[var(--surface-hover)] hover:-translate-y-1 transition-all duration-150"
            >
              <span className="pointer-events-none absolute -top-9 px-2.5 py-1 rounded-lg os-glass text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                {app.name}
              </span>
              <AppIcon name={app.icon} className="w-5 h-5" color={app.color} />
              <span
                className={`mt-1 w-1 h-1 rounded-full transition-opacity ${
                  isActive ? 'opacity-100' : 'opacity-0'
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
