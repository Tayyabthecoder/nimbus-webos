import { useEffect, useState } from 'react';
import { getAppById } from '../../config/appRegistry.js';
import { getWallpaperStyle } from '../../config/wallpapers.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';
import { ContextMenu } from './ContextMenu.jsx';
import { Dock } from './Dock.jsx';
import { Launcher } from './Launcher.jsx';
import { Phase1AppPreview } from './Phase1AppPreview.jsx';
import { StatusBar } from './StatusBar.jsx';

export function Desktop() {
  const wallpaper = useSystemStore((s) => s.wallpaper);
  const desktopIcons = useSystemStore((s) => s.desktopIcons);
  const toggleLauncher = useSystemStore((s) => s.toggleLauncher);
  const openAppPreview = useSystemStore((s) => s.openAppPreview);

  const [contextMenu, setContextMenu] = useState(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault();
        toggleLauncher();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleLauncher]);

  const handleContextMenu = (e) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY });
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden flex flex-col transition-all duration-500"
      style={{ background: getWallpaperStyle(wallpaper) }}
      onContextMenu={handleContextMenu}
    >
      <StatusBar />

      {/* Desktop Icon Canvas */}
      <main className="relative flex-1 p-5">
        <div className="flex flex-col flex-wrap gap-3 content-start h-full max-w-xs">
          {desktopIcons.map((item) => {
            const app = getAppById(item.target);
            if (!app) return null;
            return (
              <button
                key={item.id}
                type="button"
                onDoubleClick={() => openAppPreview(app.id)}
                onClick={() => openAppPreview(app.id)}
                className="group w-20 py-2.5 px-1.5 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/10 focus:bg-white/15 focus:outline-none transition"
              >
                <div className="w-11 h-11 rounded-xl os-glass flex items-center justify-center shadow-lg group-hover:scale-105 transition">
                  <AppIcon name={app.icon} className="w-6 h-6" color={app.color} />
                </div>
                <span className="text-[11px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] text-center leading-tight line-clamp-2">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </main>

      <Phase1AppPreview />
      <Dock />
      <Launcher />
      <ContextMenu position={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
}
