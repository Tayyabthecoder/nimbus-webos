import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Edit3,
  File,
  FilePlus,
  FileSpreadsheet,
  FileText,
  Film,
  Folder,
  FolderPlus,
  HardDrive,
  Home,
  Info,
  LayoutGrid,
  Link2,
  List,
  Monitor,
  RotateCcw,
  Scissors,
  Search,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { shareApi } from '../../api/shareApi.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function FileTypeIcon({ node, className = 'w-5 h-5' }) {
  if (node.type === 'folder') {
    return <Folder className={`${className} text-sky-400 fill-sky-400/20`} />;
  }
  const ext = (node.extension || '').toLowerCase();
  if (['.wdoc', '.wsheet', '.wslide', '.csv'].includes(ext)) {
    return <FileSpreadsheet className={`${className} text-emerald-400`} />;
  }
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp3', '.wav', '.mp4', '.webm'].includes(ext)) {
    return <Film className={`${className} text-rose-400`} />;
  }
  if (ext === '.pdf') {
    return <FileText className={`${className} text-rose-400`} />;
  }
  if (['.txt', '.md', '.log', '.js', '.json'].includes(ext)) {
    return <FileText className={`${className} text-amber-400`} />;
  }
  return <File className={`${className} text-slate-400`} />;
}

export function FileExplorerApp({ win }) {
  const nodes = useVfsStore((s) => s.nodes);
  const loading = useVfsStore((s) => s.loading);
  const getChildren = useVfsStore((s) => s.getChildren);
  const getTrashNodes = useVfsStore((s) => s.getTrashNodes);
  const getBreadcrumbs = useVfsStore((s) => s.getBreadcrumbs);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);
  const getNodeById = useVfsStore((s) => s.getNodeById);
  const getFullPath = useVfsStore((s) => s.getFullPath);
  const createNode = useVfsStore((s) => s.createNode);
  const updateNode = useVfsStore((s) => s.updateNode);
  const trashNode = useVfsStore((s) => s.trashNode);
  const restoreNode = useVfsStore((s) => s.restoreNode);
  const copyNode = useVfsStore((s) => s.copyNode);
  const deletePermanent = useVfsStore((s) => s.deletePermanent);
  const emptyTrash = useVfsStore((s) => s.emptyTrash);
  const uploadFile = useVfsStore((s) => s.uploadFile);
  const openFileNode = useVfsStore((s) => s.openFileNode);
  const addToast = useSystemStore((s) => s.addToast);
  const vfsClipboard = useSystemStore((s) => s.vfsClipboard);
  const setVfsClipboard = useSystemStore((s) => s.setVfsClipboard);
  const clearVfsClipboard = useSystemStore((s) => s.clearVfsClipboard);

  const initialFolderId = win.launchProps?.initialFolderId || null;

  const [history, setHistory] = useState([initialFolderId]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [trashView, setTrashView] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const uploadInputRef = useRef(null);

  // Modal state for Create / Rename / Properties / Share
  const [modal, setModal] = useState(null);
  const [inputVal, setInputVal] = useState('');
  const [sharePermission, setSharePermission] = useState('download');
  const [shareExpiryHours, setShareExpiryHours] = useState('24');
  const [shareLinks, setShareLinks] = useState([]);
  const [shareBusy, setShareBusy] = useState(false);

  const currentFolderId = history[historyIdx] ?? null;

  const desktopDir = getRootFolderByName('Desktop');
  const documentsDir = getRootFolderByName('Documents');
  const mediaDir = getRootFolderByName('Media');
  const trashDir = getRootFolderByName('Trash');

  const trashItems = useMemo(() => getTrashNodes(), [nodes, getTrashNodes]);

  const items = useMemo(() => {
    const base = trashView ? trashItems : getChildren(currentFolderId);
    if (!search.trim()) return base;
    const q = search.toLowerCase();
    return base.filter((n) => n.name.toLowerCase().includes(q));
  }, [trashView, trashItems, getChildren, currentFolderId, search, nodes]);

  const breadcrumbs = useMemo(
    () => (trashView ? [] : getBreadcrumbs(currentFolderId)),
    [trashView, getBreadcrumbs, currentFolderId, nodes]
  );

  const totalBytes = useMemo(
    () => nodes.reduce((acc, n) => acc + (n.type === 'file' ? n.size || 0 : 0), 0),
    [nodes]
  );

  const navigateTo = (folderId, isTrash = false) => {
    setSelectedId(null);
    setContextMenu(null);
    if (isTrash) {
      setTrashView(true);
      return;
    }
    setTrashView(false);
    const nextHistory = history.slice(0, historyIdx + 1);
    if (nextHistory[nextHistory.length - 1] !== folderId) {
      nextHistory.push(folderId);
      setHistory(nextHistory);
      setHistoryIdx(nextHistory.length - 1);
    }
  };

  const goBack = () => {
    if (trashView) {
      setTrashView(false);
      return;
    }
    if (historyIdx > 0) setHistoryIdx(historyIdx - 1);
  };

  const goForward = () => {
    if (!trashView && historyIdx < history.length - 1) setHistoryIdx(historyIdx + 1);
  };

  const goUp = () => {
    if (trashView || !currentFolderId) return;
    const cur = getNodeById(currentFolderId);
    navigateTo(cur?.parentId || null);
  };

  const handleOpenItem = (node) => {
    if (trashView) {
      setModal({ type: 'properties', node });
      return;
    }
    if (node.type === 'folder') {
      if (trashDir && node._id === trashDir._id) {
        navigateTo(null, true);
      } else {
        navigateTo(node._id, false);
      }
      return;
    }
    openFileNode(node);
  };

  const openModal = async (type, node = null) => {
    setContextMenu(null);
    setModal({ type, node });
    if (type === 'new-folder') setInputVal('New Folder');
    else if (type === 'new-file') setInputVal('untitled.txt');
    else if (type === 'rename' && node) setInputVal(node.name);
    else if (type === 'share' && node) {
      setShareBusy(true);
      try {
        const { links } = await shareApi.list();
        setShareLinks(
          (links || []).filter(
            (l) => l.nodeId?._id === node._id || l.nodeId === node._id
          )
        );
      } catch {
        setShareLinks([]);
      } finally {
        setShareBusy(false);
      }
    }
  };

  const handleCreateShareLink = async (e) => {
    e.preventDefault();
    if (!modal?.node) return;
    setShareBusy(true);
    try {
      const { link } = await shareApi.create({
        nodeId: modal.node._id,
        permission: sharePermission,
        expiresInHours: Number(shareExpiryHours),
      });
      setShareLinks((prev) => [link, ...prev]);
      const shareUrl = `${window.location.origin}/share/${link.token}`;
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      addToast({
        title: 'Share Link Created',
        message: 'Public link copied to clipboard.',
        type: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Share Failed',
        message: err.message,
        type: 'error',
      });
    } finally {
      setShareBusy(false);
    }
  };

  const handleRevokeShare = async (linkId) => {
    try {
      await shareApi.revoke(linkId);
      setShareLinks((prev) => prev.filter((l) => l._id !== linkId));
      addToast({
        title: 'Link Revoked',
        message: 'Public link is no longer active.',
        type: 'info',
      });
    } catch (err) {
      addToast({ title: 'Revoke Failed', message: err.message, type: 'error' });
    }
  };

  const submitModal = async (e) => {
    e.preventDefault();
    if (!modal) return;
    const trimmed = inputVal.trim();
    if (!trimmed) return;

    try {
      if (modal.type === 'new-folder') {
        await createNode({ name: trimmed, type: 'folder', parentId: currentFolderId });
      } else if (modal.type === 'new-file') {
        await createNode({ name: trimmed, type: 'file', parentId: currentFolderId, content: '' });
      } else if (modal.type === 'rename' && modal.node) {
        await updateNode(modal.node._id, { name: trimmed });
      }
      setModal(null);
    } catch {
      // Toast handled in store
    }
  };

  const handleUploadFiles = async (fileList) => {
    if (!fileList || fileList.length === 0 || trashView) return;
    for (const file of Array.from(fileList)) {
      try {
        await uploadFile(file, currentFolderId);
      } catch {
        // toast handled in store
      }
    }
  };

  const handlePasteClipboard = async () => {
    if (!vfsClipboard || trashView) return;
    try {
      for (const id of vfsClipboard.nodeIds) {
        if (vfsClipboard.mode === 'copy') {
          await copyNode(id, currentFolderId);
        } else if (vfsClipboard.mode === 'cut') {
          await updateNode(id, { parentId: currentFolderId });
        }
      }
      addToast({
        title: vfsClipboard.mode === 'copy' ? 'Pasted Copy' : 'Moved Item',
        message: `${vfsClipboard.nodeIds.length} item(s) pasted here.`,
        type: 'success',
      });
      if (vfsClipboard.mode === 'cut') {
        clearVfsClipboard();
      }
    } catch {
      // toast handled in store
    }
  };

  const handleExplorerKeyDown = (e) => {
    if (trashView || modal) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedId) {
      e.preventDefault();
      setVfsClipboard('copy', [selectedId]);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x' && selectedId) {
      e.preventDefault();
      setVfsClipboard('cut', [selectedId]);
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && vfsClipboard) {
      e.preventDefault();
      handlePasteClipboard();
    }
  };

  useEffect(() => {
    setSelectedId(null);
  }, [currentFolderId, trashView]);

  const sidebarLinks = [
    { label: 'Home (/)', icon: Home, folderId: null, isTrash: false, active: !trashView && currentFolderId === null },
    desktopDir && {
      label: 'Desktop',
      icon: Monitor,
      folderId: desktopDir._id,
      isTrash: false,
      active: !trashView && currentFolderId === desktopDir._id,
    },
    documentsDir && {
      label: 'Documents',
      icon: FileText,
      folderId: documentsDir._id,
      isTrash: false,
      active: !trashView && currentFolderId === documentsDir._id,
    },
    mediaDir && {
      label: 'Media',
      icon: Film,
      folderId: mediaDir._id,
      isTrash: false,
      active: !trashView && currentFolderId === mediaDir._id,
    },
    {
      label: 'Trash',
      icon: Trash2,
      folderId: null,
      isTrash: true,
      badge: trashItems.length,
      active: trashView,
    },
  ].filter(Boolean);

  return (
    <div
      tabIndex={0}
      onKeyDown={handleExplorerKeyDown}
      className="h-full flex text-xs text-[var(--text-primary)] relative focus:outline-none"
    >
      {/* Sidebar */}
      <aside className="w-44 shrink-0 border-r border-[var(--border-subtle)] bg-black/15 p-2.5 flex flex-col justify-between">
        <div className="space-y-0.5">
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Locations
          </p>
          {sidebarLinks.map((link) => {
            const Icon = link.icon;
            return (
              <button
                key={link.label}
                type="button"
                onClick={() => navigateTo(link.folderId, link.isTrash)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition ${
                  link.active
                    ? 'bg-[var(--surface-hover)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </span>
                {link.badge > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-500/20 text-rose-400 text-[10px] font-mono">
                    {link.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-2.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium">
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>MongoDB VFS</span>
          </div>
          <p className="text-[10px] text-[var(--text-secondary)] font-mono">
            {nodes.length} nodes &bull; {formatBytes(totalBytes)}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Toolbar */}
        <div className="h-11 px-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-black/10">
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={goBack}
              disabled={!trashView && historyIdx === 0}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] disabled:opacity-30 transition"
              title="Back"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={goForward}
              disabled={trashView || historyIdx >= history.length - 1}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] disabled:opacity-30 transition"
              title="Forward"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={goUp}
              disabled={trashView || !currentFolderId}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] disabled:opacity-30 transition"
              title="Up"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>

            {/* Breadcrumbs */}
            <div className="ml-2 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/20 border border-[var(--border-subtle)] overflow-x-auto max-w-xs">
              {trashView ? (
                <span className="font-medium text-rose-400">Trash</span>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigateTo(null)}
                    className="hover:text-[var(--accent)] font-medium shrink-0"
                  >
                    Root
                  </button>
                  {breadcrumbs.map((crumb) => (
                    <span key={crumb._id} className="flex items-center gap-1 shrink-0">
                      <ChevronRight className="w-3 h-3 text-[var(--text-secondary)]" />
                      <button
                        type="button"
                        onClick={() => navigateTo(crumb._id)}
                        className="hover:text-[var(--accent)] font-medium"
                      >
                        {crumb.name}
                      </button>
                    </span>
                  ))}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative hidden md:block">
              <Search className="w-3 h-3 text-[var(--text-secondary)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter..."
                className="w-36 pl-7 pr-2.5 py-1 rounded-lg bg-black/20 border border-[var(--border-subtle)] text-[11px] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            {trashView ? (
              <button
                type="button"
                onClick={emptyTrash}
                disabled={trashItems.length === 0}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white disabled:opacity-40 font-medium transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Empty Trash</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openModal('new-folder')}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition"
                  title="New Folder"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden sm:inline">Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => openModal('new-file')}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition"
                  title="New File"
                >
                  <FilePlus className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">File</span>
                </button>
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition"
                  title="Upload to GridFS"
                >
                  <Upload className="w-3.5 h-3.5 text-rose-400" />
                  <span className="hidden sm:inline">Upload</span>
                </button>
                {vfsClipboard && (
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-slate-950 border border-[var(--accent)]/30 font-medium transition"
                    title={`Paste (${vfsClipboard.mode})`}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Paste</span>
                  </button>
                )}
                <input
                  ref={uploadInputRef}
                  type="file"
                  multiple
                  onChange={(e) => {
                    handleUploadFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => setViewMode((v) => (v === 'grid' ? 'list' : 'grid'))}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition"
              title="Toggle Grid/List View"
            >
              {viewMode === 'grid' ? (
                <List className="w-3.5 h-3.5" />
              ) : (
                <LayoutGrid className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* File Canvas */}
        <div
          className={`flex-1 overflow-y-auto p-3.5 transition ${
            isDraggingOver ? 'ring-2 ring-inset ring-[var(--accent)] bg-[var(--accent)]/5' : ''
          }`}
          onDragOver={(e) => {
            if (trashView) return;
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
            if (!trashView) {
              handleUploadFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => {
            setSelectedId(null);
            setContextMenu(null);
          }}
        >
          {loading && nodes.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[var(--text-secondary)]">
              Loading Virtual File System...
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-[var(--text-secondary)] gap-2">
              <Folder className="w-10 h-10 opacity-30" />
              <p>{trashView ? 'Trash is empty' : 'This folder is empty'}</p>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
              {items.map((node) => {
                const isSelected = selectedId === node._id;
                return (
                  <button
                    key={node._id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(node._id);
                      setContextMenu(null);
                    }}
                    onDoubleClick={() => handleOpenItem(node)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedId(node._id);
                      setContextMenu({ x: e.clientX, y: e.clientY, node });
                    }}
                    className={`p-3 rounded-xl flex flex-col items-center gap-2 border text-center transition ${
                      isSelected
                        ? 'bg-[var(--accent)]/15 border-[var(--accent)]'
                        : 'border-transparent hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <FileTypeIcon node={node} className="w-8 h-8" />
                    <span className="text-[11px] font-medium truncate w-full">
                      {node.name}
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)] font-mono">
                      {node.type === 'folder' ? 'Folder' : formatBytes(node.size)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="py-2 px-2">Name</th>
                  <th className="py-2 px-2">Type</th>
                  <th className="py-2 px-2">Size</th>
                  <th className="py-2 px-2">Modified</th>
                </tr>
              </thead>
              <tbody>
                {items.map((node) => {
                  const isSelected = selectedId === node._id;
                  return (
                    <tr
                      key={node._id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(node._id);
                        setContextMenu(null);
                      }}
                      onDoubleClick={() => handleOpenItem(node)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedId(node._id);
                        setContextMenu({ x: e.clientX, y: e.clientY, node });
                      }}
                      className={`cursor-pointer border-b border-[var(--border-subtle)]/40 transition ${
                        isSelected
                          ? 'bg-[var(--accent)]/15'
                          : 'hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <td className="py-2 px-2 flex items-center gap-2 font-medium">
                        <FileTypeIcon node={node} className="w-4 h-4 shrink-0" />
                        <span className="truncate">{node.name}</span>
                      </td>
                      <td className="py-2 px-2 text-[var(--text-secondary)]">
                        {node.type === 'folder' ? 'Folder' : node.extension || 'File'}
                      </td>
                      <td className="py-2 px-2 font-mono text-[var(--text-secondary)]">
                        {node.type === 'folder' ? '—' : formatBytes(node.size)}
                      </td>
                      <td className="py-2 px-2 text-[var(--text-secondary)]">
                        {node.updatedAt ? new Date(node.updatedAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Item Context Menu */}
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setContextMenu(null)} />
          <div
            className="fixed z-50 w-48 os-glass rounded-xl p-1.5 shadow-2xl animate-os-in"
            style={{
              left: Math.min(contextMenu.x, window.innerWidth - 210),
              top: Math.min(contextMenu.y, window.innerHeight - 220),
            }}
          >
            {!trashView ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleOpenItem(contextMenu.node);
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
                >
                  <Folder className="w-3.5 h-3.5 text-[var(--accent)]" /> Open
                </button>
                <button
                  type="button"
                  onClick={() => openModal('rename', contextMenu.node)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[var(--text-secondary)]" /> Rename
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetNode = contextMenu.node;
                    setContextMenu(null);
                    setVfsClipboard('copy', [targetNode._id]);
                    addToast({
                      title: 'Copied to Clipboard',
                      message: `${targetNode.name} ready to paste (Ctrl+V).`,
                      type: 'info',
                    });
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" /> Copy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetNode = contextMenu.node;
                    setContextMenu(null);
                    setVfsClipboard('cut', [targetNode._id]);
                    addToast({
                      title: 'Cut to Clipboard',
                      message: `${targetNode.name} marked for move (Ctrl+V).`,
                      type: 'info',
                    });
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
                >
                  <Scissors className="w-3.5 h-3.5 text-[var(--text-secondary)]" /> Cut
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const targetNode = contextMenu.node;
                    setContextMenu(null);
                    await copyNode(targetNode._id, targetNode.parentId);
                    addToast({
                      title: 'Duplicated',
                      message: `Created a copy of ${targetNode.name}`,
                      type: 'success',
                    });
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" /> Duplicate
                </button>
                {contextMenu.node.type === 'file' && (
                  <button
                    type="button"
                    onClick={() => openModal('share', contextMenu.node)}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left text-sky-400"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share Link
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const targetNode = contextMenu.node;
                    setContextMenu(null);
                    await trashNode(targetNode._id);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 text-left"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Move to Trash
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const targetNode = contextMenu.node;
                    setContextMenu(null);
                    await restoreNode(targetNode._id);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-emerald-400 text-left"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const targetNode = contextMenu.node;
                    setContextMenu(null);
                    await deletePermanent(targetNode._id);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 text-left"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Forever
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => openModal('properties', contextMenu.node)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-left border-t border-[var(--border-subtle)] mt-1 pt-1.5"
            >
              <Info className="w-3.5 h-3.5 text-[var(--text-secondary)]" /> Properties
            </button>
          </div>
        </>
      )}

      {/* Modal for Create / Rename / Properties */}
      {modal && (
        <div
          className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-sm os-glass rounded-2xl p-4 shadow-2xl animate-os-in"
            onClick={(e) => e.stopPropagation()}
          >
            {modal.type === 'share' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-subtle)]">
                  <Share2 className="w-4 h-4 text-[var(--accent)]" />
                  <h3 className="font-semibold text-sm truncate">Share "{modal.node.name}"</h3>
                </div>

                <form onSubmit={handleCreateShareLink} className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-[var(--text-secondary)] mb-1">
                        Permission
                      </label>
                      <select
                        value={sharePermission}
                        onChange={(e) => setSharePermission(e.target.value)}
                        className="w-full rounded-lg bg-black/25 border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs focus:outline-none"
                      >
                        <option value="download">View &amp; Download</option>
                        <option value="view">View Only</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-secondary)] mb-1">
                        Expires In
                      </label>
                      <select
                        value={shareExpiryHours}
                        onChange={(e) => setShareExpiryHours(e.target.value)}
                        className="w-full rounded-lg bg-black/25 border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs focus:outline-none"
                      >
                        <option value="1">1 Hour</option>
                        <option value="24">24 Hours</option>
                        <option value="168">7 Days</option>
                        <option value="0">Never</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={shareBusy}
                    className="w-full py-2 rounded-xl font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {shareBusy ? 'Creating...' : 'Create & Copy Share Link'}
                  </button>
                </form>

                <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                  {shareLinks.map((link) => {
                    const url = `${window.location.origin}/share/${link.token}`;
                    return (
                      <div
                        key={link._id}
                        className="rounded-xl bg-black/20 border border-[var(--border-subtle)] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <p className="font-mono truncate text-[10px]">{url}</p>
                          <p className="text-[10px] text-[var(--text-secondary)]">
                            {link.permission} &bull; {link.accessCount} views
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(url);
                              addToast({ title: 'Copied', message: 'Link copied.', type: 'info' });
                            }}
                            className="p-1 rounded hover:bg-[var(--surface-hover)]"
                            title="Copy URL"
                          >
                            <Link2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevokeShare(link._id)}
                            className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 hover:bg-rose-500 hover:text-white text-[10px]"
                          >
                            Revoke
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="w-full py-1.5 rounded-lg bg-[var(--surface-hover)] font-medium"
                >
                  Close
                </button>
              </div>
            ) : modal.type === 'properties' ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-[var(--border-subtle)]">
                  <FileTypeIcon node={modal.node} className="w-6 h-6" />
                  <h3 className="font-semibold text-sm truncate">{modal.node.name}</h3>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Type</span>
                    <span className="font-mono">{modal.node.mimeType}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">VFS Path</span>
                    <span className="font-mono truncate max-w-[200px]">
                      {getFullPath(modal.node._id)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Size</span>
                    <span className="font-mono">{formatBytes(modal.node.size)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Node ID</span>
                    <span className="font-mono text-[10px]">{modal.node._id}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="w-full mt-2 py-1.5 rounded-lg bg-[var(--surface-hover)] font-medium"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submitModal} className="space-y-3">
                <h3 className="font-semibold text-sm">
                  {modal.type === 'new-folder'
                    ? 'Create Folder'
                    : modal.type === 'new-file'
                      ? 'Create File'
                      : 'Rename Item'}
                </h3>
                <input
                  type="text"
                  autoFocus
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="px-3 py-1.5 rounded-lg hover:bg-[var(--surface-hover)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg font-semibold text-slate-950"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Confirm
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
