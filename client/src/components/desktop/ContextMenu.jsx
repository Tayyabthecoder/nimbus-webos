import { Image, Lock, RefreshCw, Settings, Terminal } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';

export function ContextMenu({ position, onClose }) {
  const openAppPreview = useSystemStore((s) => s.openAppPreview);
  const addToast = useSystemStore((s) => s.addToast);
  const lockScreen = useAuthStore((s) => s.lockScreen);

  if (!position) return null;

  const items = [
    {
      label: 'Open Terminal',
      icon: Terminal,
      action: () => openAppPreview('terminal'),
    },
    {
      label: 'Personalize Wallpaper',
      icon: Image,
      action: () => openAppPreview('settings'),
    },
    {
      label: 'System Settings',
      icon: Settings,
      action: () => openAppPreview('settings'),
    },
    {
      label: 'Refresh Desktop',
      icon: RefreshCw,
      action: () =>
        addToast({
          title: 'Desktop Refreshed',
          message: 'Shell state synchronized.',
          type: 'info',
        }),
    },
    {
      label: 'Lock Screen',
      icon: Lock,
      action: () => lockScreen(),
    },
  ];

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="fixed z-50 w-52 os-glass rounded-xl p-1.5 shadow-2xl animate-os-in text-xs"
        style={{
          left: Math.min(position.x, window.innerWidth - 220),
          top: Math.min(position.y, window.innerHeight - 210),
        }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                item.action();
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[var(--surface-hover)] text-left text-[var(--text-primary)] transition"
            >
              <Icon className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
