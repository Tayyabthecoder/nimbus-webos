import { create } from 'zustand';
import { getAppById } from '../config/appRegistry.js';
import { useWindowStore } from './useWindowStore.js';

export const useProcessStore = create((set, get) => ({
  processes: [],
  nextPid: 101,

  launchApp: (appId, launchProps = {}, options = {}) => {
    const app = getAppById(appId);
    if (!app) return null;

    const windowStore = useWindowStore.getState();

    // Reuse existing instance for single-instance system apps
    if (!app.allowMultiple) {
      const existingProc = get().processes.find((p) => p.appId === appId);
      if (existingProc) {
        windowStore.focusWindow(`win_${existingProc.pid}`);
        return existingProc.pid;
      }
    }

    const pid = get().nextPid;
    const title = options.title || launchProps.windowTitle || app.name;
    const memoryMB = app.baseMemoryMB + (pid % 11);

    const newProcess = {
      pid,
      appId: app.id,
      appName: app.name,
      title,
      status: 'running',
      startedAt: Date.now(),
      memoryMB,
      dirty: false,
    };

    set((state) => ({
      processes: [...state.processes, newProcess],
      nextPid: pid + 1,
    }));

    windowStore.openWindow({
      pid,
      appId: app.id,
      title,
      defaultSize: app.defaultSize,
      minSize: app.minSize,
      launchProps,
      geometry: options.geometry || null,
      skipSync: Boolean(options.skipSync),
    });

    return pid;
  },

  restoreWindowSession: (sessionItems = []) => {
    if (!Array.isArray(sessionItems) || sessionItems.length === 0) return;
    if (get().processes.length > 0) return;

    for (const item of sessionItems) {
      get().launchApp(item.appId, item.launchProps || {}, {
        title: item.title,
        geometry: item,
        skipSync: true,
      });
    }
  },

  terminateProcess: (pid) => {
    const target = get().processes.find((p) => p.pid === pid);
    if (!target) return false;

    useWindowStore.getState().closeWindowByPid(pid);
    set((state) => ({
      processes: state.processes.filter((p) => p.pid !== pid),
    }));
    return true;
  },

  updateProcessTitle: (pid, title) => {
    set((state) => ({
      processes: state.processes.map((p) => (p.pid === pid ? { ...p, title } : p)),
    }));
    useWindowStore.getState().updateWindowTitle(pid, title);
  },

  setProcessDirty: (pid, dirty) => {
    set((state) => ({
      processes: state.processes.map((p) =>
        p.pid === pid ? { ...p, dirty: Boolean(dirty) } : p
      ),
    }));
  },

  resetProcesses: () => {
    useWindowStore.getState().closeAllWindows();
    set({ processes: [], nextPid: 101 });
  },
}));
