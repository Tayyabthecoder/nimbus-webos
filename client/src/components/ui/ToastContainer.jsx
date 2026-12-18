import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useSystemStore } from '../../store/useSystemStore.js';

export function ToastContainer() {
  const toasts = useSystemStore((s) => s.toasts);
  const dismissToast = useSystemStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-20 right-4 z-[9999] flex flex-col gap-2 w-80 pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : Info;
        const iconColor =
          toast.type === 'success'
            ? 'text-emerald-400'
            : toast.type === 'error'
              ? 'text-rose-400'
              : 'text-sky-400';

        return (
          <div
            key={toast.id}
            className="os-glass pointer-events-auto rounded-xl px-3.5 py-2.5 shadow-2xl flex items-start gap-3 animate-os-in"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {toast.title}
              </p>
              {toast.message && (
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
