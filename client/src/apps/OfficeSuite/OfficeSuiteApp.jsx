import { useEffect, useMemo, useState } from 'react';
import { FilePlus, FileSpreadsheet, FileText, FolderOpen, Presentation, Save } from 'lucide-react';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';
import { DocsEditor } from './DocsEditor.jsx';
import { csvToSheet } from './formulaEngine.js';
import { SheetsEditor } from './SheetsEditor.jsx';
import { SlidesEditor } from './SlidesEditor.jsx';

const DEFAULT_DOC_JSON = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: 'Untitled Document' }],
    },
    { type: 'paragraph' },
  ],
};

const DEFAULT_SHEET_DATA = {
  rows: 20,
  cols: 10,
  cells: {},
};

const DEFAULT_SLIDES_DATA = {
  slides: [
    {
      id: 'slide_1',
      title: 'WebOS Presentation',
      body: '• Built on MERN Stack + MongoDB GridFS\n• Multi-window cloud workspace',
      theme: 'slate',
    },
  ],
};

function parseOfficeNode(node) {
  const ext = (node.extension || '').toLowerCase();
  if (ext === '.csv') {
    return {
      mode: 'sheets',
      docJson: DEFAULT_DOC_JSON,
      sheetData: csvToSheet(node.content),
      slidesData: DEFAULT_SLIDES_DATA,
    };
  }
  if (ext === '.wslide') {
    try {
      const parsed = JSON.parse(node.content || '{}');
      return {
        mode: 'slides',
        docJson: DEFAULT_DOC_JSON,
        sheetData: DEFAULT_SHEET_DATA,
        slidesData: parsed?.slides?.length ? parsed : DEFAULT_SLIDES_DATA,
      };
    } catch {
      return {
        mode: 'slides',
        docJson: DEFAULT_DOC_JSON,
        sheetData: DEFAULT_SHEET_DATA,
        slidesData: DEFAULT_SLIDES_DATA,
      };
    }
  }
  if (ext === '.wsheet') {
    try {
      const parsed = JSON.parse(node.content || '{}');
      return {
        mode: 'sheets',
        docJson: DEFAULT_DOC_JSON,
        sheetData: {
          rows: parsed.rows || 20,
          cols: parsed.cols || 10,
          cells: parsed.cells || {},
        },
        slidesData: DEFAULT_SLIDES_DATA,
      };
    } catch {
      return {
        mode: 'sheets',
        docJson: DEFAULT_DOC_JSON,
        sheetData: DEFAULT_SHEET_DATA,
        slidesData: DEFAULT_SLIDES_DATA,
      };
    }
  }
  try {
    const parsed = JSON.parse(node.content || '{}');
    return {
      mode: 'docs',
      docJson: parsed?.type === 'doc' ? parsed : DEFAULT_DOC_JSON,
      sheetData: DEFAULT_SHEET_DATA,
      slidesData: DEFAULT_SLIDES_DATA,
    };
  } catch {
    return {
      mode: 'docs',
      docJson: DEFAULT_DOC_JSON,
      sheetData: DEFAULT_SHEET_DATA,
      slidesData: DEFAULT_SLIDES_DATA,
    };
  }
}

export function OfficeSuiteApp({ win }) {
  const nodes = useVfsStore((s) => s.nodes);
  const getNodeById = useVfsStore((s) => s.getNodeById);
  const getFullPath = useVfsStore((s) => s.getFullPath);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);
  const createNode = useVfsStore((s) => s.createNode);
  const updateNode = useVfsStore((s) => s.updateNode);
  const updateProcessTitle = useProcessStore((s) => s.updateProcessTitle);
  const setProcessDirty = useProcessStore((s) => s.setProcessDirty);
  const addToast = useSystemStore((s) => s.addToast);

  const initialNode = win.launchProps?.fileNodeId
    ? getNodeById(win.launchProps.fileNodeId)
    : null;
  const initialParsed = initialNode ? parseOfficeNode(initialNode) : null;

  const [mode, setMode] = useState(initialParsed?.mode || 'docs');
  const [nodeId, setNodeId] = useState(initialNode?._id || null);
  const [fileName, setFileName] = useState(
    initialNode?.name || 'untitled.wdoc'
  );
  const [docJson, setDocJson] = useState(initialParsed?.docJson || DEFAULT_DOC_JSON);
  const [sheetData, setSheetData] = useState(
    initialParsed?.sheetData || DEFAULT_SHEET_DATA
  );
  const [slidesData, setSlidesData] = useState(
    initialParsed?.slidesData || DEFAULT_SLIDES_DATA
  );
  const [dirty, setDirty] = useState(false);

  const [modal, setModal] = useState(null); // 'open' | 'save-as'
  const [saveName, setSaveName] = useState('');
  const [saveFolderId, setSaveFolderId] = useState('');

  useEffect(() => {
    setProcessDirty(win.pid, dirty);
    updateProcessTitle(
      win.pid,
      `${fileName}${dirty ? ' *' : ''} — Office Suite`
    );
  }, [fileName, dirty, win.pid, updateProcessTitle, setProcessDirty]);

  const officeFiles = useMemo(
    () =>
      nodes.filter(
        (n) =>
          n.type === 'file' &&
          !n.isTrashed &&
          ['.wdoc', '.wsheet', '.wslide', '.csv'].includes((n.extension || '').toLowerCase())
      ),
    [nodes]
  );

  const folders = useMemo(
    () => nodes.filter((n) => n.type === 'folder' && !n.isTrashed),
    [nodes]
  );

  const serializeCurrent = () => {
    if (mode === 'docs') return JSON.stringify(docJson);
    if (mode === 'sheets') return JSON.stringify(sheetData);
    return JSON.stringify(slidesData);
  };

  const handleNew = (nextMode) => {
    setMode(nextMode);
    setNodeId(null);
    setFileName(
      nextMode === 'docs'
        ? 'untitled.wdoc'
        : nextMode === 'sheets'
          ? 'untitled.wsheet'
          : 'untitled.wslide'
    );
    setDocJson(DEFAULT_DOC_JSON);
    setSheetData(DEFAULT_SHEET_DATA);
    setSlidesData(DEFAULT_SLIDES_DATA);
    setDirty(false);
  };

  const handleSave = async (forceSaveAs = false) => {
    if (!nodeId || forceSaveAs) {
      const docsDir = getRootFolderByName('Documents');
      const extMap = { docs: '.wdoc', sheets: '.wsheet', slides: '.wslide' };
      const fallbackMap = {
        docs: 'document.wdoc',
        sheets: 'spreadsheet.wsheet',
        slides: 'presentation.wslide',
      };
      const expectedExt = extMap[mode];
      const defaultName = fileName.endsWith(expectedExt) ? fileName : fallbackMap[mode];
      setSaveName(defaultName);
      setSaveFolderId(docsDir?._id || '');
      setModal('save-as');
      return;
    }

    try {
      await updateNode(nodeId, { content: serializeCurrent() });
      setDirty(false);
      addToast({
        title: 'Document Saved',
        message: `${fileName} synced to MongoDB.`,
        type: 'success',
      });
    } catch {
      // handled by store
    }
  };

  const handleSaveAsSubmit = async (e) => {
    e.preventDefault();
    let finalName = saveName.trim();
    if (!finalName) return;
    if (mode === 'docs' && !finalName.endsWith('.wdoc')) finalName += '.wdoc';
    if (mode === 'sheets' && !finalName.endsWith('.wsheet')) finalName += '.wsheet';
    if (mode === 'slides' && !finalName.endsWith('.wslide')) finalName += '.wslide';

    try {
      const created = await createNode({
        name: finalName,
        type: 'file',
        parentId: saveFolderId || null,
        content: serializeCurrent(),
      });
      setNodeId(created._id);
      setFileName(created.name);
      setDirty(false);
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

  const handleOpenFile = (node) => {
    const parsed = parseOfficeNode(node);
    setMode(parsed.mode);
    setNodeId(node._id);
    setFileName(node.name);
    setDocJson(parsed.docJson);
    setSheetData(parsed.sheetData);
    setSlidesData(parsed.slidesData);
    setDirty(false);
    setModal(null);
  };

  return (
    <div
      className="h-full flex flex-col text-xs text-[var(--text-primary)] relative"
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          handleSave(false);
        }
      }}
    >
      {/* Top Studio Header */}
      <div className="h-11 px-3 border-b border-[var(--border-subtle)] bg-black/15 flex items-center justify-between gap-2">
        {/* Segmented Studio Switcher */}
        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-black/25 border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              if (mode !== 'docs') handleNew('docs');
            }}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition ${
              mode === 'docs'
                ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Docs</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode !== 'sheets') handleNew('sheets');
            }}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition ${
              mode === 'sheets'
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Sheets</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode !== 'slides') handleNew('slides');
            }}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-medium transition ${
              mode === 'slides'
                ? 'bg-amber-500/20 text-amber-400'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Presentation className="w-3.5 h-3.5" />
            <span>Slides</span>
          </button>
        </div>

        {/* File Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleNew(mode)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] transition"
          >
            <FilePlus className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">New</span>
          </button>
          <button
            type="button"
            onClick={() => setModal('open')}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] transition"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Open</span>
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-[var(--surface-hover)] font-medium transition"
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
      </div>

      {/* Active Studio Body */}
      {mode === 'docs' ? (
        <DocsEditor
          initialContent={docJson}
          onChangeJson={(next) => {
            setDocJson(next);
            setDirty(true);
          }}
        />
      ) : mode === 'sheets' ? (
        <SheetsEditor
          sheetData={sheetData}
          fileName={fileName}
          onChangeSheet={(next) => {
            setSheetData(next);
            setDirty(true);
          }}
        />
      ) : (
        <SlidesEditor
          slidesData={slidesData}
          onChangeSlides={(next) => {
            setSlidesData(next);
            setDirty(true);
          }}
        />
      )}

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
            <h3 className="text-sm font-semibold mb-3">Open Office File (.wdoc / .wsheet / .wslide / .csv)</h3>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {officeFiles.length === 0 ? (
                <p className="text-center py-6 text-[var(--text-secondary)]">
                  No Office files in VFS yet
                </p>
              ) : (
                officeFiles.map((file) => (
                  <button
                    key={file._id}
                    type="button"
                    onClick={() => handleOpenFile(file)}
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
            <h3 className="text-sm font-semibold">
              Save {mode === 'docs' ? 'Document' : mode === 'sheets' ? 'Spreadsheet' : 'Presentation'}
            </h3>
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
