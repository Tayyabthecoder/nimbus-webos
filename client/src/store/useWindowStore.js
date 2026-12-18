import { create } from 'zustand';

const STATUS_BAR_HEIGHT = 32;
const DOCK_CLEARANCE = 76;

export const useWindowStore = create((set, get) => ({
  windows: [],
  topZIndex: 100,
  focusedWindowId: null,

  openWindow: ({ pid, appId, title, defaultSize, minSize, launchProps = {} }) => {
    const existingCount = get().windows.length;
    const offset = (existingCount % 7) * 26;
    const maxW = Math.max(360, window.innerWidth - 40);
    const maxH = Math.max(280, window.innerHeight - STATUS_BAR_HEIGHT - DOCK_CLEARANCE);

    const width = Math.min(defaultSize?.width || 720, maxW);
    const height = Math.min(defaultSize?.height || 480, maxH);
    const x = Math.max(16, Math.round((window.innerWidth - width) / 2) + offset - 40);
    const y = Math.max(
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
      isMinimized: false,
      isMaximized: false,
      snapState: 'none',
      zIndex: nextZ,
      launchProps,
    };

    set((state) => ({
      windows: [...state.windows, newWin],
      topZIndex: nextZ,
      focusedWindowId: id,
    }));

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
  },

  updateWindowGeometry: (id, patch) => {
    set((state) => ({
      windows: state.windows.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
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
  },

  closeAllWindows: () => set({ windows: [], focusedWindowId: null, topZIndex: 100 }),
}));
