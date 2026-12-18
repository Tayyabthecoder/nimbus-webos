import { create } from 'zustand';
import { settingsApi } from '../api/settingsApi.js';

const DEFAULT_SETTINGS = {
  theme: 'dark',
  accentColor: '#38BDF8',
  wallpaper: 'midnight-aurora',
  pinnedApps: [
    'file-explorer',
    'notepad',
    'office-suite',
    'media-viewer',
    'terminal',
    'calculator',
    'task-manager',
    'settings',
  ],
  desktopIcons: [
    { id: 'icon-home', label: 'Home', type: 'app', target: 'file-explorer', x: 24, y: 24 },
    { id: 'icon-terminal', label: 'Terminal', type: 'app', target: 'terminal', x: 24, y: 124 },
    { id: 'icon-notepad', label: 'Notepad', type: 'app', target: 'notepad', x: 24, y: 224 },
    { id: 'icon-office', label: 'Office Suite', type: 'app', target: 'office-suite', x: 24, y: 324 },
  ],
  windowSession: [],
};

function applyThemeToDOM(theme, accentColor) {
  document.documentElement.setAttribute('data-theme', theme || 'dark');
  document.documentElement.style.setProperty('--accent', accentColor || '#38BDF8');
}

export const useSystemStore = create((set, get) => ({
  ...DEFAULT_SETTINGS,
  syncStatus: 'synced',
  toasts: [],
  notifications: [
    {
      id: 'welcome-notif',
      title: 'WebOS Ready',
      message: 'Desktop shell initialized with MongoDB sync.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false,
    },
  ],
  launcherOpen: false,
  vfsClipboard: null, // { mode: 'copy' | 'cut', nodeIds: string[] }

  hydrateSettings: (settings) => {
    const merged = { ...DEFAULT_SETTINGS, ...(settings || {}) };
    applyThemeToDOM(merged.theme, merged.accentColor);
    set({
      theme: merged.theme,
      accentColor: merged.accentColor,
      wallpaper: merged.wallpaper,
      pinnedApps: merged.pinnedApps,
      desktopIcons: merged.desktopIcons,
      windowSession: merged.windowSession || [],
      syncStatus: 'synced',
    });
  },

  resetSettings: () => {
    applyThemeToDOM(DEFAULT_SETTINGS.theme, DEFAULT_SETTINGS.accentColor);
    set({
      ...DEFAULT_SETTINGS,
      launcherOpen: false,
      vfsClipboard: null,
      syncStatus: 'synced',
    });
  },

  updateSettings: async (partial) => {
    const prev = {
      theme: get().theme,
      accentColor: get().accentColor,
      wallpaper: get().wallpaper,
      pinnedApps: get().pinnedApps,
      desktopIcons: get().desktopIcons,
      windowSession: get().windowSession,
    };

    const next = { ...prev, ...partial };
    applyThemeToDOM(next.theme, next.accentColor);
    set({ ...partial, syncStatus: 'syncing' });

    try {
      const { settings } = await settingsApi.update(partial);
      set({
        theme: settings.theme,
        accentColor: settings.accentColor,
        wallpaper: settings.wallpaper,
        pinnedApps: settings.pinnedApps,
        desktopIcons: settings.desktopIcons,
        windowSession: settings.windowSession || [],
        syncStatus: 'synced',
      });
    } catch (err) {
      set({ ...prev, syncStatus: 'error' });
      applyThemeToDOM(prev.theme, prev.accentColor);
      get().addToast({
        title: 'Sync Failed',
        message: err.message || 'Could not save settings to MongoDB.',
        type: 'error',
      });
    }
  },

  addToast: ({ title, message, type = 'info' }) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    set((state) => ({
      toasts: [...state.toasts, { id, title, message, type }],
      notifications: [{ id, title, message, time, read: false }, ...state.notifications].slice(0, 20),
    }));

    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 3500);
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
  },

  clearNotifications: () => set({ notifications: [] }),

  setLauncherOpen: (open) => set({ launcherOpen: open }),
  toggleLauncher: () => set((state) => ({ launcherOpen: !state.launcherOpen })),

  setVfsClipboard: (mode, nodeIds) =>
    set({ vfsClipboard: nodeIds?.length ? { mode, nodeIds } : null }),
  clearVfsClipboard: () => set({ vfsClipboard: null }),

  togglePinApp: (appId) => {
    const current = get().pinnedApps || [];
    const next = current.includes(appId)
      ? current.filter((id) => id !== appId)
      : [...current, appId];
    return get().updateSettings({ pinnedApps: next });
  },

  updateDesktopIconPosition: (iconId, x, y) => {
    const nextIcons = (get().desktopIcons || []).map((icon) =>
      icon.id === iconId ? { ...icon, x, y } : icon
    );
    return get().updateSettings({ desktopIcons: nextIcons });
  },
}));
