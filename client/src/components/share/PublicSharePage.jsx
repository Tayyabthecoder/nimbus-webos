import { useEffect, useState } from 'react';
import { Cpu, Download, FileText, Film, Lock, ShieldCheck } from 'lucide-react';
import { shareApi } from '../../api/shareApi.js';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderTipTapBlocks(node, idx = 0) {
  if (!node) return null;
  if (node.type === 'text') return node.text || '';
  const children = (node.content || []).map((c, i) => renderTipTapBlocks(c, i));

  if (node.type === 'heading') {
    const level = node.attrs?.level || 1;
    const cls = level === 1 ? 'text-xl font-bold mb-2' : 'text-base font-semibold mt-3 mb-1.5';
    return (
      <div key={idx} className={cls}>
        {children}
      </div>
    );
  }
  if (node.type === 'bulletList') {
    return (
      <ul key={idx} className="list-disc pl-5 space-y-1 my-2">
        {children}
      </ul>
    );
  }
  if (node.type === 'orderedList') {
    return (
      <ol key={idx} className="list-decimal pl-5 space-y-1 my-2">
        {children}
      </ol>
    );
  }
  if (node.type === 'listItem') {
    return <li key={idx}>{children}</li>;
  }
  if (node.type === 'paragraph') {
    return (
      <p key={idx} className="mb-2 leading-relaxed">
        {children}
      </p>
    );
  }
  return <div key={idx}>{children}</div>;
}

export function PublicSharePage({ token }) {
  const [share, setShare] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    shareApi
      .getPublic(token)
      .then((res) => {
        if (active) {
          setShare(res.share);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load shared file');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const file = share?.file;
  const ext = (file?.extension || '').toLowerCase();
  const streamUrl = shareApi.getPublicStreamUrl(token, false);
  const downloadUrl = shareApi.getPublicStreamUrl(token, true);

  let parsedDoc = null;
  let parsedSheet = null;
  let parsedSlides = null;
  if (file && !file.isBinary && ext === '.wdoc') {
    try {
      parsedDoc = JSON.parse(file.content || '{}');
    } catch {
      parsedDoc = null;
    }
  } else if (file && !file.isBinary && ext === '.wsheet') {
    try {
      parsedSheet = JSON.parse(file.content || '{}');
    } catch {
      parsedSheet = null;
    }
  } else if (file && !file.isBinary && ext === '.wslide') {
    try {
      parsedSlides = JSON.parse(file.content || '{}');
    } catch {
      parsedSlides = null;
    }
  }

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      <header className="h-14 px-5 border-b border-white/10 bg-slate-900/70 backdrop-blur-xl flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center">
            <Cpu className="w-4 h-4 text-sky-400" />
          </div>
          <div>
            <p className="text-xs font-semibold">WebOS Shared Workspace</p>
            <p className="text-[10px] text-slate-400">Read-only cloud link</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {share?.permission === 'download' && (
            <a
              href={downloadUrl}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-400 text-slate-950 text-xs font-semibold hover:brightness-110 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
          )}
          <a
            href="/"
            className="px-3 py-1.5 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-medium transition"
          >
            Open WebOS
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-6">
        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-10 text-center text-xs text-slate-400">
            Loading shared resource from WebOS Cloud...
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-10 text-center space-y-2">
            <Lock className="w-8 h-8 text-rose-400 mx-auto" />
            <h1 className="text-sm font-semibold text-rose-200">Unavailable Share Link</h1>
            <p className="text-xs text-rose-300/80">{error}</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-slate-900/70 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-black/25">
              <div className="flex items-center gap-2.5">
                {file.isBinary ? (
                  <Film className="w-4 h-4 text-rose-400" />
                ) : (
                  <FileText className="w-4 h-4 text-amber-400" />
                )}
                <span className="text-sm font-semibold">{file.name}</span>
                <span className="text-[11px] font-mono text-slate-400">
                  ({formatBytes(file.size)})
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Permission: {share.permission}</span>
                {share.expiresAt && (
                  <span>&bull; Expires {new Date(share.expiresAt).toLocaleString()}</span>
                )}
              </div>
            </div>

            <div className="p-5">
              {file.isBinary ? (
                file.mimeType?.startsWith('image/') ? (
                  <img
                    src={streamUrl}
                    alt={file.name}
                    className="max-h-[70vh] mx-auto rounded-xl object-contain"
                  />
                ) : file.mimeType?.startsWith('video/') ? (
                  <video
                    src={streamUrl}
                    controls
                    className="w-full max-h-[70vh] rounded-xl bg-black"
                  />
                ) : file.mimeType?.startsWith('audio/') ? (
                  <audio src={streamUrl} controls className="w-full" />
                ) : ext === '.pdf' || file.mimeType === 'application/pdf' ? (
                  <iframe
                    title={file.name}
                    src={streamUrl}
                    className="w-full h-[72vh] rounded-xl bg-white"
                  />
                ) : (
                  <p className="text-xs text-slate-400 text-center py-8">
                    Binary file ({file.mimeType}). Use Download above to save locally.
                  </p>
                )
              ) : parsedDoc ? (
                <div className="prose prose-invert max-w-none text-sm text-slate-200">
                  {renderTipTapBlocks(parsedDoc)}
                </div>
              ) : parsedSlides?.slides ? (
                <div className="space-y-4">
                  {parsedSlides.slides.map((slide, idx) => (
                    <div
                      key={slide.id || idx}
                      className="rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900 to-slate-800 p-6 space-y-2"
                    >
                      <p className="text-[10px] font-mono text-slate-400">Slide {idx + 1}</p>
                      <h2 className="text-lg font-bold text-sky-400">{slide.title}</h2>
                      <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {slide.body}
                      </p>
                    </div>
                  ))}
                </div>
              ) : parsedSheet ? (
                <div className="overflow-auto">
                  <table className="w-full text-xs border-collapse font-mono">
                    <tbody>
                      {Array.from({ length: Math.min(20, parsedSheet.rows || 12) }).map((_, r) => (
                        <tr key={r} className="border-b border-white/10">
                          {Array.from({ length: Math.min(10, parsedSheet.cols || 8) }).map((__, c) => {
                            const key = `${String.fromCharCode(65 + c)}${r + 1}`;
                            const cell = parsedSheet.cells?.[key];
                            return (
                              <td
                                key={key}
                                className={`px-2.5 py-1.5 border-r border-white/10 min-w-[80px] ${
                                  cell?.bold ? 'font-bold text-white' : 'text-slate-300'
                                }`}
                              >
                                {cell?.raw || ''}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs text-slate-200 bg-black/30 rounded-xl p-4 border border-white/10">
                  {file.content || '(empty file)'}
                </pre>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
