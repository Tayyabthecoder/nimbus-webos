import { create } from 'zustand';
import { fsApi } from '../api/fsApi.js';
import { mediaApi } from '../api/mediaApi.js';
import { resolveAppIdForExtension } from '../config/appRegistry.js';
import { useProcessStore } from './useProcessStore.js';
import { useSystemStore } from './useSystemStore.js';

export const useVfsStore = create((set, get) => ({
  nodes: [],
  loading: false,
  hydrated: false,

  fetchTree: async () => {
    set({ loading: true });
    try {
      const { nodes } = await fsApi.getTree();
      set({ nodes: nodes || [], loading: false, hydrated: true });
    } catch (err) {
      set({ loading: false });
      useSystemStore.getState().addToast({
        title: 'VFS Load Error',
        message: err.message,
        type: 'error',
      });
    }
  },

  resetVfs: () => set({ nodes: [], loading: false, hydrated: false }),

  getNodeById: (id) => get().nodes.find((n) => n._id === id) || null,

  getRootFolderByName: (name) =>
    get().nodes.find(
      (n) => n.parentId === null && n.type === 'folder' && !n.isTrashed && n.name === name
    ) || null,

  getChildren: (parentId, { includeTrashed = false } = {}) =>
    get()
      .nodes.filter(
        (n) =>
          (n.parentId || null) === (parentId || null) &&
          (includeTrashed ? true : !n.isTrashed)
      )
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),

  getTrashNodes: () => {
    const trashed = get().nodes.filter((n) => n.isTrashed);
    const trashedIds = new Set(trashed.map((n) => n._id));
    // Show top-level trashed items (whose parent is not also trashed)
    return trashed.filter((n) => !n.parentId || !trashedIds.has(n.parentId));
  },

  getBreadcrumbs: (folderId) => {
    const chain = [];
    let current = folderId ? get().getNodeById(folderId) : null;
    while (current) {
      chain.unshift(current);
      current = current.parentId ? get().getNodeById(current.parentId) : null;
    }
    return chain;
  },

  getFullPath: (nodeId) => {
    const chain = get().getBreadcrumbs(nodeId);
    return '/' + chain.map((n) => n.name).join('/');
  },

  resolvePath: (rawPath, cwdId = null) => {
    const trimmed = (rawPath || '').trim();
    if (!trimmed || trimmed === '/') return null;

    let currentId = trimmed.startsWith('/') ? null : cwdId;
    const parts = trimmed.split('/').filter(Boolean);

    for (const part of parts) {
      if (part === '.') continue;
      if (part === '..') {
        const cur = currentId ? get().getNodeById(currentId) : null;
        currentId = cur ? cur.parentId : null;
        continue;
      }
      const match = get().nodes.find(
        (n) => (n.parentId || null) === (currentId || null) && !n.isTrashed && n.name === part
      );
      if (!match) return undefined;
      currentId = match._id;
    }

    return currentId ? get().getNodeById(currentId) : null;
  },

  createNode: async (payload) => {
    useSystemStore.setState({ syncStatus: 'syncing' });
    try {
      const { node } = await fsApi.createNode(payload);
      set((state) => ({ nodes: [...state.nodes, node] }));
      useSystemStore.setState({ syncStatus: 'synced' });
      return node;
    } catch (err) {
      useSystemStore.setState({ syncStatus: 'error' });
      useSystemStore.getState().addToast({
        title: 'Create Failed',
        message: err.message,
        type: 'error',
      });
      throw err;
    }
  },

  updateNode: async (id, payload) => {
    useSystemStore.setState({ syncStatus: 'syncing' });
    try {
      const { node, nodes } = await fsApi.updateNode(id, payload);
      set({ nodes });
      useSystemStore.setState({ syncStatus: 'synced' });
      return node;
    } catch (err) {
      useSystemStore.setState({ syncStatus: 'error' });
      useSystemStore.getState().addToast({
        title: 'Update Failed',
        message: err.message,
        type: 'error',
      });
      throw err;
    }
  },

  trashNode: async (id) => {
    return get().updateNode(id, { isTrashed: true });
  },

  restoreNode: async (id) => {
    return get().updateNode(id, { isTrashed: false });
  },

  copyNode: async (id, targetParentId) => {
    useSystemStore.setState({ syncStatus: 'syncing' });
    try {
      const { node, nodes } = await fsApi.copyNode(id, targetParentId);
      set({ nodes });
      useSystemStore.setState({ syncStatus: 'synced' });
      return node;
    } catch (err) {
      useSystemStore.setState({ syncStatus: 'error' });
      useSystemStore.getState().addToast({
        title: 'Copy Failed',
        message: err.message,
        type: 'error',
      });
      throw err;
    }
  },

  deletePermanent: async (id) => {
    useSystemStore.setState({ syncStatus: 'syncing' });
    try {
      const { nodes } = await fsApi.deletePermanent(id);
      set({ nodes });
      useSystemStore.setState({ syncStatus: 'synced' });
    } catch (err) {
      useSystemStore.setState({ syncStatus: 'error' });
      useSystemStore.getState().addToast({
        title: 'Delete Failed',
        message: err.message,
        type: 'error',
      });
      throw err;
    }
  },

  emptyTrash: async () => {
    useSystemStore.setState({ syncStatus: 'syncing' });
    try {
      const { nodes } = await fsApi.emptyTrash();
      set({ nodes });
      useSystemStore.setState({ syncStatus: 'synced' });
      useSystemStore.getState().addToast({
        title: 'Trash Emptied',
        message: 'All trashed files removed permanently.',
        type: 'success',
      });
    } catch (err) {
      useSystemStore.setState({ syncStatus: 'error' });
      useSystemStore.getState().addToast({
        title: 'Empty Trash Failed',
        message: err.message,
        type: 'error',
      });
    }
  },

  uploadFile: async (file, parentId = null) => {
    useSystemStore.setState({ syncStatus: 'syncing' });
    try {
      const { node } = await mediaApi.upload(file, parentId);
      set((state) => ({ nodes: [...state.nodes, node] }));
      useSystemStore.setState({ syncStatus: 'synced' });
      useSystemStore.getState().addToast({
        title: 'Upload Complete',
        message: `${node.name} saved to MongoDB GridFS.`,
        type: 'success',
      });
      return node;
    } catch (err) {
      useSystemStore.setState({ syncStatus: 'error' });
      useSystemStore.getState().addToast({
        title: 'Upload Failed',
        message: err.message,
        type: 'error',
      });
      throw err;
    }
  },

  openFileNode: (node) => {
    if (!node) return;
    if (node.type === 'folder') {
      useProcessStore.getState().launchApp('file-explorer', {
        initialFolderId: node._id,
        windowTitle: `File Explorer — ${node.name}`,
      });
      return;
    }
    const appId = resolveAppIdForExtension(node.extension);
    useProcessStore.getState().launchApp(appId, {
      fileNodeId: node._id,
      windowTitle: `${node.name}`,
    });
  },
}));
