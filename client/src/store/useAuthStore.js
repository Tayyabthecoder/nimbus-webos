import { create } from 'zustand';
import { authApi } from '../api/authApi.js';
import { getStoredToken, setStoredToken } from '../api/client.js';
import { useProcessStore } from './useProcessStore.js';
import { useSystemStore } from './useSystemStore.js';
import { useVfsStore } from './useVfsStore.js';

export const useAuthStore = create((set) => ({
  user: null,
  isAuthenticated: false,
  isBooting: true,
  isLocked: false,
  authLoading: false,
  authError: null,

  clearError: () => set({ authError: null }),

  restoreSession: async () => {
    const token = getStoredToken();
    if (!token) {
      setTimeout(() => set({ isBooting: false }), 700);
      return;
    }

    try {
      const data = await authApi.me();
      useSystemStore.getState().hydrateSettings(data.settings);
      set({
        user: data.user,
        isAuthenticated: true,
        isBooting: false,
        isLocked: false,
        authError: null,
      });
    } catch {
      setStoredToken(null);
      useSystemStore.getState().resetSettings();
      set({
        user: null,
        isAuthenticated: false,
        isBooting: false,
        isLocked: false,
      });
    }
  },

  login: async ({ identifier, password }) => {
    set({ authLoading: true, authError: null });
    try {
      const data = await authApi.login({ identifier, password });
      setStoredToken(data.token);
      useSystemStore.getState().hydrateSettings(data.settings);
      useSystemStore.getState().addToast({
        title: `Welcome back, ${data.user.username}`,
        message: 'Workspace & settings loaded from MongoDB.',
        type: 'success',
      });
      set({
        user: data.user,
        isAuthenticated: true,
        isLocked: false,
        authLoading: false,
      });
    } catch (err) {
      set({ authLoading: false, authError: err.message });
    }
  },

  register: async ({ username, email, password }) => {
    set({ authLoading: true, authError: null });
    try {
      const data = await authApi.register({ username, email, password });
      setStoredToken(data.token);
      useSystemStore.getState().hydrateSettings(data.settings);
      useSystemStore.getState().addToast({
        title: 'Workspace Created',
        message: 'Default VFS directories initialized in MongoDB.',
        type: 'success',
      });
      set({
        user: data.user,
        isAuthenticated: true,
        isLocked: false,
        authLoading: false,
      });
    } catch (err) {
      set({ authLoading: false, authError: err.message });
    }
  },

  loginAsGuest: async () => {
    set({ authLoading: true, authError: null });
    try {
      const data = await authApi.guest();
      setStoredToken(data.token);
      useSystemStore.getState().hydrateSettings(data.settings);
      useSystemStore.getState().addToast({
        title: 'Guest Demo Active',
        message: 'Exploring an isolated cloud workspace.',
        type: 'info',
      });
      set({
        user: data.user,
        isAuthenticated: true,
        isLocked: false,
        authLoading: false,
      });
    } catch (err) {
      set({ authLoading: false, authError: err.message });
    }
  },

  lockScreen: () => set({ isLocked: true, authError: null }),
  unlockScreen: () => set({ isLocked: false, authError: null }),

  unlockWithPassword: async (password) => {
    set({ authLoading: true, authError: null });
    try {
      await authApi.verifyPassword(password);
      set({ isLocked: false, authLoading: false, authError: null });
      return true;
    } catch (err) {
      set({ authLoading: false, authError: err.message });
      return false;
    }
  },

  changePassword: async ({ currentPassword, newPassword }) => {
    return authApi.changePassword({ currentPassword, newPassword });
  },

  logout: () => {
    setStoredToken(null);
    useProcessStore.getState().resetProcesses();
    useVfsStore.getState().resetVfs();
    useSystemStore.getState().resetSettings();
    set({
      user: null,
      isAuthenticated: false,
      isLocked: false,
      authError: null,
    });
  },
}));
