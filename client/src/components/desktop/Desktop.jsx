import { useEffect, useMemo, useRef, useState } from 'react';
import { FileSpreadsheet, FileText, Film, Folder } from 'lucide-react';
import { getStoredToken } from '../../api/client.js';
import { getAppById } from '../../config/appRegistry.js';
import { getWallpaperStyle } from '../../config/wallpapers.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';
import { WindowManager } from '../window/WindowManager.jsx';
import { ContextMenu } from './ContextMenu.jsx';
import { Dock } from './Dock.jsx';
import { Launcher } from './Launcher.jsx';
import { StatusBar } from './StatusBar.jsx';

export function Desktop() {
  const wallpaper = useSystemStore((s) => s.wallpaper);
  const desktopIcons = useSystemStore((s) => s.desktopIcons);
  const windowSession = useSystemStore((s) => s.windowSession);
  const updateDesktopIconPosition = useSystemStore((s) => s.updateDesktopIconPosition);
  const toggleLauncher = useSystemStore((s) => s.toggleLauncher);
  const launchApp = useProcessStore((s) => s.launchApp);
  const restoreWindowSession = useProcessStore((s) => s.restoreWindowSession);

  const nodes = useVfsStore((s) => s.nodes);
  const hydrated = useVfsStore((s) => s.hydrated);
  const fetchTree = useVfsStore((s) => s.fetchTree);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);
  const getChildren = useVfsStore((s) => s.getChildren);
  const openFileNode = useVfsStore((s) => s.openFileNode);

  const [contextMenu, setContextMenu] = useState(null);
  const [draggingIcon, setDraggingIcon] = useState(null); // { id, x, y }
  const sessionRestoredRef = useRef(false);

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return undefined;

    const es = new EventSource(`/api/events/stream?token=${encodeURIComponent(token)}`);
    let syncTimer = null;

    es.addEventListener('vfs:changed', () => {
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        fetchTree();
      }, 250);
    });

    es.addEventListener('settings:changed', (ev) => {
      try {
        const parsed = JSON.parse(ev.data || '{}');
        if (parsed.settings) {
          useSystemStore.getState().hydrateSettings(parsed.settings);
        }
      } catch {
        // Ignore malformed SSE payload
      }
    });

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      es.close();
    };
  }, [fetchTree]);

  useEffect(() => {
    if (hydrated && !sessionRestoredRef.current) {
      sessionRestoredRef.current = true;
      if (windowSession && windowSession.length > 0) {
        restoreWindowSession(windowSession);
      }
    }
  }, [hydrated, windowSession, restoreWindowSession]);

  const startIconDrag = (item, e) => {
    if (e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = item.x ?? 24;
    const origY = item.y ?? 24;
    let moved = false;

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true;
      const maxX = Math.max(16, window.innerWidth - 96);
      const maxY = Math.max(16, window.innerHeight - 160);
      const nextX = Math.max(12, Math.min(origX + dx, maxX));
      const nextY = Math.max(12, Math.min(origY + dy, maxY));
      setDraggingIcon({ id: item.id, x: nextX, y: nextY });
    };

    const onUp = (upEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        const dx = upEvent.clientX - startX;
        const dy = upEvent.clientY - startY;
        const maxX = Math.max(16, window.innerWidth - 96);
        const maxY = Math.max(16, window.innerHeight - 160);
        const snappedX = Math.round(Math.max(12, Math.min(origX + dx, maxX)) / 16) * 16;
        const snappedY = Math.round(Math.max(12, Math.min(origY + dy, maxY)) / 16) * 16;
        setDraggingIcon(null);
        updateDesktopIconPosition(item.id, snappedX, snappedY);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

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

  const desktopVfsItems = useMemo(() => {
    const desktopDir = getRootFolderByName('Desktop');
    if (!desktopDir) return [];
    return getChildren(desktopDir._id);
  }, [nodes, getRootFolderByName, getChildren]);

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
      <main className="relative flex-1 p-5 pb-20">
        {desktopIcons.map((item) => {
          const app = getAppById(item.target);
          if (!app) return null;
          const pos =
            draggingIcon && draggingIcon.id === item.id
              ? { x: draggingIcon.x, y: draggingIcon.y }
              : { x: item.x ?? 24, y: item.y ?? 24 };
          return (
            <button
              key={item.id}
              type="button"
              onPointerDown={(e) => startIconDrag(item, e)}
              onDoubleClick={() => launchApp(app.id)}
              style={{ left: pos.x, top: pos.y }}
              className="group absolute w-20 py-2.5 px-1.5 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/10 focus:bg-white/15 focus:outline-none transition-[background-color]"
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

        <div className="absolute right-5 top-5 bottom-20 flex flex-col flex-wrap-reverse gap-3 content-start">
          {desktopVfsItems.map((node) => (
            <button
              key={node._id}
              type="button"
              onDoubleClick={() => openFileNode(node)}
              className="group w-20 py-2.5 px-1.5 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/10 focus:bg-white/15 focus:outline-none transition"
            >
              <div className="w-11 h-11 rounded-xl os-glass flex items-center justify-center shadow-lg group-hover:scale-105 transition">
                {node.type === 'folder' ? (
                  <Folder className="w-6 h-6 text-sky-400 fill-sky-400/20" />
                ) : ['.wdoc', '.wsheet', '.wslide', '.csv'].includes((node.extension || '').toLowerCase()) ? (
                  <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
                ) : node.gridFsId ? (
                  <Film className="w-6 h-6 text-rose-400" />
                ) : (
                  <FileText className="w-6 h-6 text-amber-400" />
                )}
              </div>
              <span className="text-[11px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] text-center leading-tight line-clamp-2">
                {node.name}
              </span>
            </button>
          ))}
        </div>
      </main>

      <WindowManager />
      <Dock />
      <Launcher />
      <ContextMenu position={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
}
