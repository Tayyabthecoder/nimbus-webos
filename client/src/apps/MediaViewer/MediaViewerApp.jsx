import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  RotateCw,
  Upload,
  ZoomIn,
  ZoomOut,
  RefreshCcw,
} from 'lucide-react';
import { mediaApi } from '../../api/mediaApi.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg']);
const VIDEO_EXTS = new Set(['.mp4', '.webm']);
const PDF_EXTS = new Set(['.pdf']);

function getMediaKind(node) {
  if (!node) return null;
  const ext = (node.extension || '').toLowerCase();
  if (IMAGE_EXTS.has(ext) || node.mimeType?.startsWith('image/')) return 'image';
  if (AUDIO_EXTS.has(ext) || node.mimeType?.startsWith('audio/')) return 'audio';
  if (VIDEO_EXTS.has(ext) || node.mimeType?.startsWith('video/')) return 'video';
  if (PDF_EXTS.has(ext) || node.mimeType === 'application/pdf') return 'pdf';
  return 'unknown';
}

export function MediaViewerApp({ win }) {
  const nodes = useVfsStore((s) => s.nodes);
  const uploadFile = useVfsStore((s) => s.uploadFile);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);
  const updateProcessTitle = useProcessStore((s) => s.updateProcessTitle);

  const mediaFiles = useMemo(
    () =>
      nodes.filter(
        (n) =>
          n.type === 'file' &&
          !n.isTrashed &&
          n.gridFsId &&
          getMediaKind(n) !== 'unknown'
      ),
    [nodes]
  );

  const [selectedId, setSelectedId] = useState(
    () => win.launchProps?.fileNodeId || null
  );
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef(null);

  const activeNode = useMemo(() => {
    if (selectedId) {
      const found = mediaFiles.find((n) => n._id === selectedId);
      if (found) return found;
    }
    return mediaFiles[0] || null;
  }, [selectedId, mediaFiles]);

  useEffect(() => {
    setZoom(1);
    setRotation(0);
    if (activeNode) {
      updateProcessTitle(win.pid, `${activeNode.name} — Media Viewer`);
    } else {
      updateProcessTitle(win.pid, 'Media Viewer');
    }
  }, [activeNode?._id, activeNode?.name, win.pid, updateProcessTitle]);

  const handleUploadChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const mediaFolder = getRootFolderByName('Media');
      const created = await uploadFile(file, mediaFolder?._id || null);
      setSelectedId(created._id);
    } catch {
      // handled by store
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const kind = getMediaKind(activeNode);
  const streamUrl = activeNode ? mediaApi.getStreamUrl(activeNode.gridFsId) : '';

  return (
    <div className="h-full flex bg-[#090C12] text-slate-100 text-xs">
      {/* Library Sidebar */}
      <aside className="w-52 shrink-0 border-r border-white/10 bg-black/30 p-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            GridFS Library ({mediaFiles.length})
          </span>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 text-sky-400 hover:bg-sky-500 hover:text-slate-950 font-medium transition disabled:opacity-50"
          >
            <Upload className="w-3 h-3" />
            <span>{uploading ? '...' : 'Upload'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,audio/*,video/*,.pdf"
            onChange={handleUploadChange}
            className="hidden"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {mediaFiles.length === 0 ? (
            <p className="text-[11px] text-slate-500 py-6 text-center">
              No media uploaded yet
            </p>
          ) : (
            mediaFiles.map((item) => {
              const itemKind = getMediaKind(item);
              const Icon =
                itemKind === 'image'
                  ? ImageIcon
                  : itemKind === 'audio'
                    ? Music
                    : itemKind === 'pdf'
                      ? FileText
                      : Film;
              const isSelected = activeNode?._id === item._id;
              return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setSelectedId(item._id)}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-left transition ${
                    isSelected
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30'
                      : 'hover:bg-white/5 text-slate-300 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate flex-1 font-medium">{item.name}</span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Cinema Stage */}
      <div className="flex-1 min-w-0 flex flex-col">
        {activeNode && kind === 'image' && (
          <div className="h-10 px-4 border-b border-white/10 flex items-center justify-between bg-black/25">
            <span className="font-medium truncate">{activeNode.name}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}
                className="p-1.5 rounded-lg hover:bg-white/10"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] w-11 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                className="p-1.5 rounded-lg hover:bg-white/10"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="p-1.5 rounded-lg hover:bg-white/10"
                title="Rotate 90°"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setRotation(0);
                }}
                className="p-1.5 rounded-lg hover:bg-white/10"
                title="Reset"
              >
                <RefreshCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-auto">
          {!activeNode ? (
            <div className="text-center space-y-3 max-w-xs">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                <Film className="w-7 h-7 text-rose-400" />
              </div>
              <h3 className="text-sm font-semibold">GridFS Media Viewer</h3>
              <p className="text-[11px] text-slate-400">
                Upload images, audio tracks, or MP4/WebM videos to stream directly from MongoDB GridFS.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-semibold hover:brightness-110 transition"
              >
                Upload Media File
              </button>
            </div>
          ) : kind === 'image' ? (
            <img
              src={streamUrl}
              alt={activeNode.name}
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
              }}
              className="max-w-full max-h-full object-contain rounded-lg transition-transform duration-150 select-none"
            />
          ) : kind === 'video' ? (
            <video
              key={activeNode._id}
              src={streamUrl}
              controls
              className="max-w-full max-h-full rounded-xl shadow-2xl bg-black"
            />
          ) : kind === 'pdf' ? (
            <iframe
              key={activeNode._id}
              title={activeNode.name}
              src={streamUrl}
              className="w-full h-full rounded-xl border border-white/10 bg-white"
            />
          ) : (
            <div className="w-full max-w-md rounded-2xl bg-white/5 border border-white/10 p-6 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center">
                <Music className="w-8 h-8 text-rose-400 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-semibold truncate">{activeNode.name}</h3>
                <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                  MongoDB GridFS Audio Stream
                </p>
              </div>
              <audio key={activeNode._id} src={streamUrl} controls className="w-full" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
