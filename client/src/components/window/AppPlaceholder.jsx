import { getAppById } from '../../config/appRegistry.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function AppPlaceholder({ win, phaseLabel = 'Phase 3' }) {
  const app = getAppById(win.appId);
  if (!app) return null;

  return (
    <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center select-text">
      <div className="w-16 h-16 rounded-2xl bg-black/20 border border-[var(--border-subtle)] flex items-center justify-center mb-4">
        <AppIcon name={app.icon} className="w-8 h-8" color={app.color} />
      </div>
      <h2 className="text-base font-semibold text-[var(--text-primary)]">{app.name}</h2>
      <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-1">
        {app.description}
      </p>
      <div className="mt-4 px-3 py-1 rounded-full bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--accent)]">
        PID {win.pid} &bull; Scheduled for {phaseLabel}
      </div>
      {win.launchProps?.fileNodeId && (
        <p className="mt-2 text-[11px] font-mono text-[var(--text-secondary)]">
          Target VFS Node: {win.launchProps.fileNodeId}
        </p>
      )}
    </div>
  );
}
