import { Cpu } from 'lucide-react';

export function BootScreen() {
  return (
    <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-[#070B14] text-slate-100">
      <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-sky-500/10 border border-sky-400/25 shadow-[0_0_50px_rgba(56,189,248,0.2)] mb-6">
        <Cpu className="w-10 h-10 text-sky-400 animate-pulse" />
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-white">WebOS</h1>
      <p className="text-xs font-mono text-slate-400 mt-1.5">
        Initializing VFS &amp; MongoDB Kernel...
      </p>
      <div className="w-48 h-1 rounded-full bg-slate-800 overflow-hidden mt-5">
        <div className="h-full w-1/2 bg-sky-400 rounded-full animate-[pulse_1.1s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}
