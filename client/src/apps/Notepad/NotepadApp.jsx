import { useEffect, useMemo, useRef, useState } from 'react';
import { FilePlus, FolderOpen, Save, WrapText, X } from 'lucide-react';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';

function createEmptyTab(index = 1) {
  return {
    tabId: `tab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    nodeId: null,
    name: `untitled-${index}.txt`,
    content: '',
    savedContent: '',
  };
}

export function NotepadApp({ win }) {
  const nodes = useVfsStore((s) => s.nodes);
  const getNodeById = useVfsStore((s) => s.getNodeById);
  const getFullPath = useVfsStore((s) => s.getFullPath);
  const createNode = useVfsStore((s) => s.createNode);
  const updateNode = useVfsStore((s) => s.updateNode);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);
  const updateProcessTitle = useProcessStore((s) => s.updateProcessTitle);
  const setProcessDirty = useProcessStore((s) => s.setProcessDirty);
  const addToast = useSystemStore((s) => s.addToast);

  const [tabs, setTabs] = useState(() => {
    const targetId = win.launchProps?.fileNodeId;
    if (targetId) {
      const node = useVfsStore.getState().getNodeById(targetId);
      if (node) {
        return [
          {
            tabId: `tab_${node._id}`,
            nodeId: node._id,
            name: node.name,
            content: node.content || '',
            savedContent: node.content || '',
          },
        ];
      }
    }
    return [createEmptyTab(1)];
  });

  const [activeTabId, setActiveTabId] = useState(() => tabs[0].tabId);
  const [wordWrap, setWordWrap] = useState(true);
  const [modal, setModal] = useState(null); // 'open' | 'save-as'
  const [saveName, setSaveName] = useState('note.txt');
  const [saveFolderId, setSaveFolderId] = useState('');

  const textareaRef = useRef(null);
  const gutterRef = useRef(null);

  const activeTab = tabs.find((t) => t.tabId === activeTabId) || tabs[0];
  const isDirty = activeTab ? activeTab.content !== activeTab.savedContent : false;
  const anyDirty = tabs.some((t) => t.content !== t.savedContent);

  useEffect(() => {
    setProcessDirty(win.pid, anyDirty);
    if (activeTab) {
      updateProcessTitle(
        win.pid,
        `${activeTab.name}${isDirty ? ' *' : ''} — Notepad`
      );
    }
  }, [activeTab?.name, isDirty, anyDirty, win.pid, updateProcessTitle, setProcessDirty]);

  const folders = useMemo(
    () => nodes.filter((n) => n.type === 'folder' && !n.isTrashed),
    [nodes]
  );

  const textFiles = useMemo(
    () =>
      nodes.filter(
        (n) =>
          n.type === 'file' &&
          !n.isTrashed &&
          !n.gridFsId
      ),
    [nodes]
  );

  const handleSave = async (forceSaveAs = false) => {
    if (!activeTab) return;

    if (!activeTab.nodeId || forceSaveAs) {
      const docsDir = getRootFolderByName('Documents');
      setSaveName(activeTab.name);
      setSaveFolderId(docsDir?._id || '');
      setModal('save-as');
      return;
    }

    try {
      await updateNode(activeTab.nodeId, { content: activeTab.content });
      setTabs((prev) =>
        prev.map((t) =>
          t.tabId === activeTab.tabId ? { ...t, savedContent: t.content } : t
        )
      );
      addToast({
        title: 'File Saved',
        message: `${activeTab.name} synced to MongoDB.`,
        type: 'success',
      });
    } catch {
      // handled by store
    }
  };

  const handleSaveAsSubmit = async (e) => {
    e.preventDefault();
    const trimmed = saveName.trim();
    if (!trimmed || !activeTab) return;

    try {
      const created = await createNode({
        name: trimmed,
        type: 'file',
        parentId: saveFolderId || null,
        content: activeTab.content,
      });
      setTabs((prev) =>
        prev.map((t) =>
          t.tabId === activeTab.tabId
            ? {
                ...t,
                nodeId: created._id,
                name: created.name,
                savedContent: activeTab.content,
              }
            : t
        )
      );
      setModal(null);
      addToast({
        title: 'Saved to VFS',
        message: `${created.name} created in MongoDB.`,
        type: 'success',
      });
    } catch {
      // handled by store
    }
  };

  const openVfsFileInTab = (node) => {
    const existing = tabs.find((t) => t.nodeId === node._id);
    if (existing) {
      setActiveTabId(existing.tabId);
      setModal(null);
      return;
    }

    const freshNode = getNodeById(node._id) || node;
    const newTab = {
      tabId: `tab_${freshNode._id}_${Date.now()}`,
      nodeId: freshNode._id,
      name: freshNode.name,
      content: freshNode.content || '',
      savedContent: freshNode.content || '',
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.tabId);
    setModal(null);
  };

  const closeTab = (tabId, e) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      const replacement = createEmptyTab(1);
      setTabs([replacement]);
      setActiveTabId(replacement.tabId);
      return;
    }
    const idx = tabs.findIndex((t) => t.tabId === tabId);
    const nextTabs = tabs.filter((t) => t.tabId !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId) {
      const fallback = nextTabs[Math.max(0, idx - 1)];
      setActiveTabId(fallback.tabId);
    }
  };

  const handleEditorKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSave(false);
    }
  };

  const lines = (activeTab?.content || '').split('\n');
  const wordCount = activeTab?.content?.trim()
    ? activeTab.content.trim().split(/\s+/).length
    : 0;

  return (
    <div
      className="h-full flex flex-col text-xs text-[var(--text-primary)] relative"
      onKeyDown={handleEditorKeyDown}
    >
      {/* Top Toolbar */}
      <div className="h-10 px-3 border-b border-[var(--border-subtle)] bg-black/15 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const next = createEmptyTab(tabs.length + 1);
              setTabs((prev) => [...prev, next]);
              setActiveTabId(next.tabId);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] transition"
          >
            <FilePlus className="w-3.5 h-3.5 text-sky-400" />
            <span>New</span>
          </button>
          <button
            type="button"
            onClick={() => setModal('open')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] transition"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Open</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] transition font-medium"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            className="px-2 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] transition"
          >
            Save As
          </button>
        </div>

        <button
          type="button"
          onClick={() => setWordWrap((w) => !w)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition ${
            wordWrap
              ? 'border-[var(--accent)]/50 text-[var(--accent)] bg-[var(--accent)]/10'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
          }`}
          title="Toggle Word Wrap"
        >
          <WrapText className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Wrap</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-2 pt-1.5 border-b border-[var(--border-subtle)] bg-black/10 overflow-x-auto">
        {tabs.map((tab) => {
          const active = tab.tabId === activeTab?.tabId;
          const dirty = tab.content !== tab.savedContent;
          return (
            <button
              key={tab.tabId}
              type="button"
              onClick={() => setActiveTabId(tab.tabId)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-t-lg text-[11px] border-t border-x transition max-w-[180px] ${
                active
                  ? 'bg-black/25 border-[var(--border-subtle)] text-[var(--text-primary)] font-medium'
                  : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <span className="truncate">{tab.name}</span>
              {dirty && (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => closeTab(tab.tabId, e)}
                className="opacity-60 hover:opacity-100 hover:text-rose-400"
              >
                <X className="w-3 h-3" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Editor + Gutter */}
      <div className="flex-1 min-h-0 flex bg-black/20 font-mono text-[13px] leading-6">
        <div
          ref={gutterRef}
          className="w-11 shrink-0 py-3 pr-2.5 text-right text-[11px] text-[var(--text-secondary)]/60 bg-black/15 border-r border-[var(--border-subtle)] overflow-hidden select-none"
        >
          {lines.map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        <textarea
          ref={textareaRef}
          value={activeTab?.content || ''}
          onScroll={(e) => {
            if (gutterRef.current) {
              gutterRef.current.scrollTop = e.target.scrollTop;
            }
          }}
          onChange={(e) => {
            const val = e.target.value;
            setTabs((prev) =>
              prev.map((t) =>
                t.tabId === activeTab?.tabId ? { ...t, content: val } : t
              )
            );
          }}
          wrap={wordWrap ? 'soft' : 'off'}
          spellCheck={false}
          placeholder="Start typing... Press Ctrl+S to save to MongoDB VFS."
          className="flex-1 h-full p-3 bg-transparent text-[var(--text-primary)] resize-none focus:outline-none overflow-auto select-text"
        />
      </div>

      {/* Status Bar */}
      <div className="h-7 px-3 border-t border-[var(--border-subtle)] bg-black/15 flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
        <div className="flex items-center gap-3">
          <span>Lines: {lines.length}</span>
          <span>Words: {wordCount}</span>
          <span>Chars: {activeTab?.content?.length || 0}</span>
        </div>
        <span>
          {activeTab?.nodeId ? (isDirty ? 'Modified' : 'Synced with MongoDB') : 'Unsaved buffer'}
        </span>
      </div>

      {/* Open / Save As Modals */}
      {modal === 'open' && (
        <div
          className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-md os-glass rounded-2xl p-4 shadow-2xl animate-os-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold mb-3">Open Text File from VFS</h3>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {textFiles.length === 0 ? (
                <p className="text-center py-6 text-[var(--text-secondary)]">
                  No text files available
                </p>
              ) : (
                textFiles.map((file) => (
                  <button
                    key={file._id}
                    type="button"
                    onClick={() => openVfsFileInTab(file)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[var(--surface-hover)] text-left"
                  >
                    <span className="font-medium truncate">{file.name}</span>
                    <span className="text-[10px] font-mono text-[var(--text-secondary)] truncate max-w-[180px]">
                      {getFullPath(file._id)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {modal === 'save-as' && (
        <div
          className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModal(null)}
        >
          <form
            onSubmit={handleSaveAsSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm os-glass rounded-2xl p-4 shadow-2xl space-y-3 animate-os-in"
          >
            <h3 className="text-sm font-semibold">Save File to VFS</h3>
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                Folder
              </label>
              <select
                value={saveFolderId}
                onChange={(e) => setSaveFolderId(e.target.value)}
                className="w-full rounded-xl bg-black/30 border border-[var(--border-subtle)] px-3 py-2 text-xs focus:outline-none"
              >
                <option value="">Root (/)</option>
                {folders.map((f) => (
                  <option key={f._id} value={f._id}>
                    {getFullPath(f._id)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                Filename
              </label>
              <input
                type="text"
                autoFocus
                required
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                className="w-full rounded-xl bg-black/30 border border-[var(--border-subtle)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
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
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
