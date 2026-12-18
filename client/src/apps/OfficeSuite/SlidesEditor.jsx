import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Maximize2, Plus, Trash2, X } from 'lucide-react';

const SLIDE_THEMES = [
  { id: 'slate', label: 'Midnight', bg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', accent: '#38BDF8' },
  { id: 'emerald', label: 'Aurora', bg: 'linear-gradient(135deg, #064e3b 0%, #0f172a 100%)', accent: '#10B981' },
  { id: 'indigo', label: 'Nebula', bg: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)', accent: '#818CF8' },
  { id: 'rose', label: 'Solar', bg: 'linear-gradient(135deg, #4c0519 0%, #1f2937 100%)', accent: '#FB7185' },
];

function makeSlide(index = 1) {
  return {
    id: `slide_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: `Slide ${index}`,
    body: '• Key point one\n• Key point two\n• Key point three',
    theme: 'slate',
  };
}

export function SlidesEditor({ slidesData, onChangeSlides }) {
  const slides = slidesData?.slides?.length ? slidesData.slides : [makeSlide(1)];
  const [activeIdx, setActiveIdx] = useState(0);
  const [presenting, setPresenting] = useState(false);

  const safeIdx = Math.min(activeIdx, slides.length - 1);
  const activeSlide = slides[safeIdx] || slides[0];
  const themeObj = SLIDE_THEMES.find((t) => t.id === activeSlide.theme) || SLIDE_THEMES[0];

  useEffect(() => {
    if (!presenting) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPresenting(false);
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presenting, slides.length]);

  const updateSlide = (patch) => {
    const nextSlides = slides.map((s, idx) => (idx === safeIdx ? { ...s, ...patch } : s));
    onChangeSlides({ slides: nextSlides });
  };

  const addSlide = () => {
    const next = [...slides, makeSlide(slides.length + 1)];
    onChangeSlides({ slides: next });
    setActiveIdx(next.length - 1);
  };

  const duplicateSlide = () => {
    const copy = {
      ...activeSlide,
      id: `slide_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `${activeSlide.title} (Copy)`,
    };
    const next = [...slides.slice(0, safeIdx + 1), copy, ...slides.slice(safeIdx + 1)];
    onChangeSlides({ slides: next });
    setActiveIdx(safeIdx + 1);
  };

  const deleteSlide = () => {
    if (slides.length <= 1) return;
    const next = slides.filter((_, idx) => idx !== safeIdx);
    onChangeSlides({ slides: next });
    setActiveIdx(Math.max(0, safeIdx - 1));
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Slides Toolbar */}
      <div className="h-10 px-3 border-b border-[var(--border-subtle)] bg-black/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={addSlide}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 font-medium transition"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Add Slide</span>
          </button>
          <button
            type="button"
            onClick={duplicateSlide}
            className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[var(--surface-hover)] transition"
            title="Duplicate Slide"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={slides.length <= 1}
            onClick={deleteSlide}
            className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-rose-500/15 text-rose-400 disabled:opacity-35 transition"
            title="Delete Slide"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <span className="mx-1 text-[var(--border-subtle)]">|</span>
          <div className="flex items-center gap-1">
            {SLIDE_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => updateSlide({ theme: t.id })}
                title={t.label}
                className={`w-5 h-5 rounded-full border transition ${
                  activeSlide.theme === t.id
                    ? 'border-white scale-110'
                    : 'border-white/25 opacity-75 hover:opacity-100'
                }`}
                style={{ background: t.bg }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPresenting(true)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold text-slate-950 transition hover:brightness-110"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Present</span>
        </button>
      </div>

      {/* Main Split Area */}
      <div className="flex-1 min-h-0 flex">
        {/* Slide Filmstrip */}
        <aside className="w-44 shrink-0 border-r border-[var(--border-subtle)] bg-black/15 p-2.5 overflow-y-auto space-y-2">
          {slides.map((slide, idx) => {
            const st = SLIDE_THEMES.find((t) => t.id === slide.theme) || SLIDE_THEMES[0];
            const selected = idx === safeIdx;
            return (
              <button
                key={slide.id || idx}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`w-full text-left rounded-xl p-1.5 border transition ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                    : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <div
                  className="aspect-video rounded-lg p-2 flex flex-col justify-between overflow-hidden text-white"
                  style={{ background: st.bg }}
                >
                  <span className="text-[9px] font-bold truncate">{slide.title || 'Untitled'}</span>
                  <span className="text-[8px] text-white/70 line-clamp-2 whitespace-pre-line">
                    {slide.body}
                  </span>
                </div>
                <p className="text-[10px] font-mono text-[var(--text-secondary)] mt-1 px-1">
                  Slide {idx + 1}
                </p>
              </button>
            );
          })}
        </aside>

        {/* Active 16:9 Slide Canvas */}
        <div className="flex-1 min-w-0 p-6 flex items-center justify-center bg-black/20 overflow-auto">
          <div
            className="w-full max-w-2xl aspect-video rounded-2xl p-8 shadow-2xl border border-white/15 flex flex-col gap-4 text-white"
            style={{ background: themeObj.bg }}
          >
            <input
              type="text"
              value={activeSlide.title}
              onChange={(e) => updateSlide({ title: e.target.value })}
              placeholder="Slide Title..."
              className="w-full bg-transparent text-2xl font-bold tracking-tight focus:outline-none border-b border-white/15 pb-2"
              style={{ color: themeObj.accent }}
            />
            <textarea
              value={activeSlide.body}
              onChange={(e) => updateSlide({ body: e.target.value })}
              placeholder="Add slide bullet points or notes..."
              className="flex-1 w-full bg-transparent text-sm leading-relaxed text-slate-100 resize-none focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Fullscreen Present Overlay */}
      {presenting && (
        <div className="fixed inset-0 z-[10000] bg-black flex flex-col items-center justify-center p-6">
          <div
            className="w-full max-w-5xl aspect-video rounded-3xl p-12 shadow-2xl border border-white/15 flex flex-col gap-6 text-white"
            style={{ background: themeObj.bg }}
          >
            <h1 className="text-4xl font-bold tracking-tight" style={{ color: themeObj.accent }}>
              {activeSlide.title || 'Untitled Slide'}
            </h1>
            <div className="flex-1 text-xl leading-relaxed whitespace-pre-wrap text-slate-100">
              {activeSlide.body}
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md text-xs text-white">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono">
              {safeIdx + 1} / {slides.length}
            </span>
            <button
              type="button"
              disabled={safeIdx >= slides.length - 1}
              onClick={() => setActiveIdx((i) => Math.min(slides.length - 1, i + 1))}
              className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPresenting(false)}
              className="ml-2 flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/80 hover:bg-rose-500 font-medium"
            >
              <X className="w-3.5 h-3.5" /> Exit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
