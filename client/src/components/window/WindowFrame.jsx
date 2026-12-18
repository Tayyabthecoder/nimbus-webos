import { useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { getAppById } from '../../config/appRegistry.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useWindowStore } from '../../store/useWindowStore.js';
import { AppIcon } from '../ui/AppIcon.jsx';

const STATUS_BAR_H = 32;
const DOCK_CLEARANCE = 74;

const RESIZE_HANDLES = [
  { dir: 'n', className: 'top-0 left-2 right-2 h-1.5 cursor-ns-resize' },
  { dir: 's', className: 'bottom-0 left-2 right-2 h-1.5 cursor-ns-resize' },
  { dir: 'e', className: 'top-2 bottom-2 right-0 w-1.5 cursor-ew-resize' },
  { dir: 'w', className: 'top-2 bottom-2 left-0 w-1.5 cursor-ew-resize' },
  { dir: 'ne', className: 'top-0 right-0 w-3 h-3 cursor-nesw-resize' },
  { dir: 'nw', className: 'top-0 left-0 w-3 h-3 cursor-nwse-resize' },
  { dir: 'se', className: 'bottom-0 right-0 w-3 h-3 cursor-nwse-resize' },
  { dir: 'sw', className: 'bottom-0 left-0 w-3 h-3 cursor-nesw-resize' },
];

export function WindowFrame({ win, children }) {
  const focusedWindowId = useWindowStore((s) => s.focusedWindowId);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const minimizeWindow = useWindowStore((s) => s.minimizeWindow);
  const toggleMaximizeWindow = useWindowStore((s) => s.toggleMaximizeWindow);
  const snapWindow = useWindowStore((s) => s.snapWindow);
  const updateWindowGeometry = useWindowStore((s) => s.updateWindowGeometry);
  const terminateProcess = useProcessStore((s) => s.terminateProcess);
  const isDirty = useProcessStore(
    (s) => Boolean(s.processes.find((p) => p.pid === win.pid)?.dirty)
  );

  const [snapPreview, setSnapPreview] = useState(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const dragStateRef = useRef(null);

  const handleCloseClick = () => {
    if (isDirty) {
      setConfirmClose(true);
    } else {
      terminateProcess(win.pid);
    }
  };

  if (win.isMinimized) return null;

  const app = getAppById(win.appId);
  const isFocused = focusedWindowId === win.id;

  const startDrag = (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    focusWindow(win.id);

    let startX = win.x;
    let startY = win.y;
    let startW = win.width;
    let startH = win.height;

    if (win.isMaximized || win.snapState !== 'none') {
      const restoredW = app?.defaultSize?.width || 720;
      const restoredH = app?.defaultSize?.height || 480;
      startW = Math.min(restoredW, window.innerWidth - 40);
      startH = Math.min(restoredH, window.innerHeight - STATUS_BAR_H - DOCK_CLEARANCE);
      startX = Math.max(8, Math.min(e.clientX - startW / 2, window.innerWidth - startW - 8));
      startY = STATUS_BAR_H + 4;
      updateWindowGeometry(win.id, {
        isMaximized: false,
        snapState: 'none',
        x: startX,
        y: startY,
        width: startW,
        height: startH,
      });
    }

    dragStateRef.current = {
      pointerStartX: e.clientX,
      pointerStartY: e.clientY,
      origX: startX,
      origY: startY,
    };

    const onMove = (moveEvent) => {
      const state = dragStateRef.current;
      if (!state) return;

      const dx = moveEvent.clientX - state.pointerStartX;
      const dy = moveEvent.clientY - state.pointerStartY;
      const nextX = Math.max(-startW + 100, Math.min(state.origX + dx, window.innerWidth - 100));
      const nextY = Math.max(
        STATUS_BAR_H,
        Math.min(state.origY + dy, window.innerHeight - 48)
      );

      updateWindowGeometry(win.id, { x: nextX, y: nextY });

      if (moveEvent.clientX <= 14) {
        setSnapPreview('left');
      } else if (moveEvent.clientX >= window.innerWidth - 14) {
        setSnapPreview('right');
      } else {
        setSnapPreview(null);
      }
    };

    const onUp = (upEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dragStateRef.current = null;

      if (upEvent.clientX <= 14) {
        snapWindow(win.id, 'left');
      } else if (upEvent.clientX >= window.innerWidth - 14) {
        snapWindow(win.id, 'right');
      }
      setSnapPreview(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (dir, e) => {
    if (e.button !== 0 || win.isMaximized) return;
    e.preventDefault();
    e.stopPropagation();
    focusWindow(win.id);

    const startPointerX = e.clientX;
    const startPointerY = e.clientY;
    const { x: origX, y: origY, width: origW, height: origH, minWidth, minHeight } = win;

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - startPointerX;
      const dy = moveEvent.clientY - startPointerY;

      let nextX = origX;
      let nextY = origY;
      let nextW = origW;
      let nextH = origH;

      if (dir.includes('e')) {
        nextW = Math.max(minWidth, origW + dx);
      }
      if (dir.includes('s')) {
        nextH = Math.max(minHeight, origH + dy);
      }
      if (dir.includes('w')) {
        const candidateW = origW - dx;
        if (candidateW >= minWidth) {
          nextW = candidateW;
          nextX = origX + dx;
        }
      }
      if (dir.includes('n')) {
        const candidateH = origH - dy;
        const candidateY = origY + dy;
        if (candidateH >= minHeight && candidateY >= STATUS_BAR_H) {
          nextH = candidateH;
          nextY = candidateY;
        }
      }

      updateWindowGeometry(win.id, {
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
        snapState: 'none',
      });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const frameStyle = win.isMaximized
    ? {
        left: 0,
        top: STATUS_BAR_H,
        width: '100vw',
        height: `calc(100vh - ${STATUS_BAR_H}px - ${DOCK_CLEARANCE}px)`,
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  return (
    <>
      {snapPreview && (
        <div
          className="fixed z-[9990] pointer-events-none rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent)]/15 backdrop-blur-sm transition-all"
          style={{
            top: STATUS_BAR_H + 6,
            bottom: DOCK_CLEARANCE + 6,
            left: snapPreview === 'left' ? 6 : '50%',
            right: snapPreview === 'right' ? 6 : '50%',
          }}
        />
      )}

      <section
        onPointerDown={() => focusWindow(win.id)}
        style={frameStyle}
        className={`fixed flex flex-col os-window-surface overflow-hidden transition-[box-shadow,border-color] duration-150 ${
          win.isMaximized ? 'rounded-none' : 'rounded-2xl'
        } ${
          isFocused
            ? 'border border-white/20 ring-1 ring-[var(--accent)]/30'
            : 'border border-[var(--border-subtle)] opacity-95'
        }`}
      >
        {/* Titlebar */}
        <div
          onPointerDown={startDrag}
          onDoubleClick={() => toggleMaximizeWindow(win.id)}
          className="h-9 px-3.5 shrink-0 flex items-center justify-between border-b border-[var(--border-subtle)] bg-black/15 select-none cursor-grab active:cursor-grabbing"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AppIcon name={app?.icon} className="w-4 h-4 shrink-0" color={app?.color} />
            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {win.title}
            </span>
            <span className="hidden sm:inline text-[10px] font-mono text-[var(--text-secondary)]">
              #{win.pid}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => minimizeWindow(win.id)}
              className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] transition"
              title="Minimize"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleMaximizeWindow(win.id)}
              className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] transition"
              title={win.isMaximized ? 'Restore' : 'Maximize'}
            >
              {win.isMaximized ? (
                <Minimize2 className="w-3 h-3" />
              ) : (
                <Maximize2 className="w-3 h-3" />
              )}
            </button>
            <button
              type="button"
              onClick={handleCloseClick}
              className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-secondary)] hover:bg-rose-500 hover:text-white transition"
              title="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* App Content Body */}
        <div className="relative flex-1 min-h-0 overflow-hidden bg-transparent">
          {children}
          {confirmClose && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
              <div className="w-full max-w-xs os-glass rounded-2xl p-4 shadow-2xl space-y-3 text-xs">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Unsaved Changes
                </h3>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  You have unsaved edits in <span className="font-medium text-[var(--text-primary)]">{win.title}</span>. Close without saving?
                </p>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmClose(false)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[var(--text-primary)] transition"
                  >
                    Keep Editing
                  </button>
                  <button
                    type="button"
                    onClick={() => terminateProcess(win.pid)}
                    className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-semibold transition"
                  >
                    Discard &amp; Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 8-Edge Resize Handles */}
        {!win.isMaximized &&
          RESIZE_HANDLES.map((h) => (
            <div
              key={h.dir}
              onPointerDown={(e) => startResize(h.dir, e)}
              className={`absolute z-20 ${h.className}`}
            />
          ))}
      </section>
    </>
  );
}
