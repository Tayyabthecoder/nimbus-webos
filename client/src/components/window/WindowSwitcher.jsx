import { useEffect, useState } from 'react';
import { getAppById } from '../../config/appRegistry.js';
import { useWindowStore } from '../../store/useWindowStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

export function WindowSwitcher() {
  const windows = useWindowStore((s) => s.windows);
  const focusWindow = useWindowStore((s) => s.focusWindow);

  const [open, setOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && e.key === 'Tab') {
        e.preventDefault();
        if (windows.length === 0) return;
        setOpen(true);
        setSelectedIndex((prev) => (prev + 1) % windows.length);
      }
      if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };

    const onKeyUp = (e) => {
      if (e.key === 'Alt' && open) {
        const target = windows[selectedIndex];
        if (target) focusWindow(target.id);
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [windows, open, selectedIndex, focusWindow]);

  if (!open || windows.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[9995] flex items-center justify-center bg-black/35 backdrop-blur-sm">
      <div className="os-glass rounded-2xl p-3 flex items-center gap-2.5 max-w-[90vw] overflow-x-auto shadow-2xl animate-os-in">
        {windows.map((win, idx) => {
          const app = getAppById(win.appId);
          const selected = idx === selectedIndex;
          return (
            <button
              key={win.id}
              type="button"
              onClick={() => {
                focusWindow(win.id);
                setOpen(false);
              }}
              className={`w-32 p-3 rounded-xl flex flex-col items-center gap-2 border transition ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--surface-hover)] scale-105'
                  : 'border-transparent hover:bg-[var(--surface-hover)]'
              }`}
            >
              <AppIcon name={app?.icon} className="w-8 h-8" color={app?.color} />
              <span className="text-[11px] font-medium text-[var(--text-primary)] truncate w-full text-center">
                {win.title}
              </span>
              <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                PID {win.pid}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
