import { Activity, FolderPlus, Image, Lock, RefreshCw, Settings, Terminal } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';

export function ContextMenu({ position, onClose }) {
  const launchApp = useProcessStore((s) => s.launchApp);
  const fetchTree = useVfsStore((s) => s.fetchTree);
  const createNode = useVfsStore((s) => s.createNode);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);
  const addToast = useSystemStore((s) => s.addToast);
  const lockScreen = useAuthStore((s) => s.lockScreen);

  if (!position) return null;

  const handleNewDesktopFolder = async () => {
    const desktopDir = getRootFolderByName('Desktop');
    if (!desktopDir) return;
    const suffix = Math.floor(100 + Math.random() * 900);
    await createNode({
      name: `Folder-${suffix}`,
      type: 'folder',
      parentId: desktopDir._id,
    });
  };

  const items = [
    {
      label: 'New Desktop Folder',
      icon: FolderPlus,
      action: handleNewDesktopFolder,
    },
    {
      label: 'Open Terminal',
      icon: Terminal,
      action: () => launchApp('terminal'),
    },
    {
      label: 'Task Manager',
      icon: Activity,
      action: () => launchApp('task-manager'),
    },
    {
      label: 'Personalize Wallpaper',
      icon: Image,
      action: () => launchApp('settings'),
    },
    {
      label: 'System Settings',
      icon: Settings,
      action: () => launchApp('settings'),
    },
    {
      label: 'Refresh Desktop & VFS',
      icon: RefreshCw,
      action: async () => {
        await fetchTree();
        addToast({
          title: 'Desktop Refreshed',
          message: 'VFS synced with MongoDB.',
          type: 'info',
        });
      },
    },
    {
      label: 'Lock Screen',
      icon: Lock,
      action: () => lockScreen(),
    },
  ];

  return (
    <>
      <div className="fixed inset-0 z-[9100]" onClick={onClose} />
      <div
        className="fixed z-[9200] w-52 os-glass rounded-xl p-1.5 shadow-2xl animate-os-in text-xs"
        style={{
          left: Math.min(position.x, window.innerWidth - 220),
          top: Math.min(position.y, window.innerHeight - 250),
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
