import { create } from 'zustand';
import { getStoredToken } from '../api/client.js';
import { settingsApi } from '../api/settingsApi.js';

const STATUS_BAR_HEIGHT = 32;
const DOCK_CLEARANCE = 76;

let sessionSyncTimer = null;

function serializeWindows(windows) {
  return windows.map((w) => ({
    appId: w.appId,
    title: w.title,
    x: Math.round(w.x),
    y: Math.round(w.y),
    width: Math.round(w.width),
    height: Math.round(w.height),
    isMinimized: Boolean(w.isMinimized),
    isMaximized: Boolean(w.isMaximized),
    snapState: w.snapState || 'none',
    launchProps: w.launchProps || {},
  }));
}

function scheduleWindowSessionSave(get) {
  if (!getStoredToken()) return;
  if (sessionSyncTimer) clearTimeout(sessionSyncTimer);
  sessionSyncTimer = setTimeout(() => {
    if (!getStoredToken()) return;
    const snapshot = serializeWindows(get().windows);
    settingsApi.update({ windowSession: snapshot }).catch(() => {
      // Non-blocking background session sync
    });
  }, 900);
}

export const useWindowStore = create((set, get) => ({
  windows: [],
  topZIndex: 100,
  focusedWindowId: null,

  openWindow: ({
    pid,
    appId,
    title,
    defaultSize,
    minSize,
    launchProps = {},
    geometry = null,
    skipSync = false,
  }) => {
    const existingCount = get().windows.length;
    const offset = (existingCount % 7) * 26;
    const maxW = Math.max(360, window.innerWidth - 40);
    const maxH = Math.max(280, window.innerHeight - STATUS_BAR_HEIGHT - DOCK_CLEARANCE);

    const width = Math.min(geometry?.width || defaultSize?.width || 720, maxW);
    const height = Math.min(geometry?.height || defaultSize?.height || 480, maxH);
    const x =
      geometry?.x !== undefined
        ? Math.max(0, Math.min(geometry.x, window.innerWidth - 120))
        : Math.max(16, Math.round((window.innerWidth - width) / 2) + offset - 40);
    const y =
      geometry?.y !== undefined
        ? Math.max(STATUS_BAR_HEIGHT, Math.min(geometry.y, window.innerHeight - 80))
        : Math.max(
            STATUS_BAR_HEIGHT + 12,
            Math.round((window.innerHeight - height) / 2) + offset - 30
          );

    const nextZ = get().topZIndex + 1;
    const id = `win_${pid}`;

    const newWin = {
      id,
      pid,
      appId,
      title,
      x,
      y,
      width,
      height,
      minWidth: minSize?.width || 320,
      minHeight: minSize?.height || 240,
      isMinimized: Boolean(geometry?.isMinimized),
      isMaximized: Boolean(geometry?.isMaximized),
      snapState: geometry?.snapState || 'none',
      zIndex: nextZ,
      launchProps,
    };

    set((state) => ({
      windows: [...state.windows, newWin],
      topZIndex: nextZ,
      focusedWindowId: newWin.isMinimized ? state.focusedWindowId : id,
    }));

    if (!skipSync) scheduleWindowSessionSave(get);
    return id;
  },

  focusWindow: (id) => {
    const target = get().windows.find((w) => w.id === id);
    if (!target) return;
    const nextZ = get().topZIndex + 1;
    set((state) => ({
      windows: state.windows.map((w) =>
        w.id === id ? { ...w, isMinimized: false, zIndex: nextZ } : w
      ),
      topZIndex: nextZ,
      focusedWindowId: id,
    }));
  },

  minimizeWindow: (id) => {
    set((state) => {
      const remaining = state.windows.filter((w) => w.id !== id && !w.isMinimized);
      const topOther = remaining.sort((a, b) => b.zIndex - a.zIndex)[0];
      return {
        windows: state.windows.map((w) => (w.id === id ? { ...w, isMinimized: true } : w)),
        focusedWindowId: state.focusedWindowId === id ? (topOther?.id || null) : state.focusedWindowId,
      };
    });
    scheduleWindowSessionSave(get);
  },

  toggleMaximizeWindow: (id) => {
    const nextZ = get().topZIndex + 1;
    set((state) => ({
      windows: state.windows.map((w) =>
        w.id === id
          ? {
              ...w,
              isMaximized: !w.isMaximized,
              snapState: 'none',
              zIndex: nextZ,
            }
          : w
      ),
      topZIndex: nextZ,
      focusedWindowId: id,
    }));
    scheduleWindowSessionSave(get);
  },

  snapWindow: (id, side) => {
    const nextZ = get().topZIndex + 1;
    const halfWidth = Math.floor(window.innerWidth / 2);
    const fullHeight = window.innerHeight - STATUS_BAR_HEIGHT - DOCK_CLEARANCE;

    set((state) => ({
      windows: state.windows.map((w) => {
        if (w.id !== id) return w;
        if (side === 'none') {
          return { ...w, snapState: 'none', zIndex: nextZ };
        }
        return {
          ...w,
          isMaximized: false,
          snapState: side,
          x: side === 'left' ? 0 : halfWidth,
          y: STATUS_BAR_HEIGHT,
          width: halfWidth,
          height: fullHeight,
          zIndex: nextZ,
        };
      }),
      topZIndex: nextZ,
      focusedWindowId: id,
    }));
    scheduleWindowSessionSave(get);
  },

  updateWindowGeometry: (id, patch) => {
    set((state) => ({
      windows: state.windows.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
    scheduleWindowSessionSave(get);
  },

  updateWindowTitle: (pid, title) => {
    set((state) => ({
      windows: state.windows.map((w) => (w.pid === pid ? { ...w, title } : w)),
    }));
  },

  closeWindowByPid: (pid) => {
    set((state) => {
      const filtered = state.windows.filter((w) => w.pid !== pid);
      const topNext = [...filtered]
        .filter((w) => !w.isMinimized)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      return {
        windows: filtered,
        focusedWindowId:
          state.focusedWindowId === `win_${pid}` ? topNext?.id || null : state.focusedWindowId,
      };
    });
    scheduleWindowSessionSave(get);
  },

  closeAllWindows: () => {
    if (sessionSyncTimer) clearTimeout(sessionSyncTimer);
    set({ windows: [], focusedWindowId: null, topZIndex: 100 });
  },
}));
