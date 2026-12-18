import { useEffect, useState } from 'react';
import { Activity, Cpu, HardDrive, Search, Skull } from 'lucide-react';
import { getAppById } from '../../config/appRegistry.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useWindowStore } from '../../store/useWindowStore.js';
import { AppIcon } from '../../components/ui/AppIcon.jsx';

function formatUptime(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function TaskManagerApp() {
  const processes = useProcessStore((s) => s.processes);
  const terminateProcess = useProcessStore((s) => s.terminateProcess);
  const windows = useWindowStore((s) => s.windows);
  const focusWindow = useWindowStore((s) => s.focusWindow);
  const addToast = useSystemStore((s) => s.addToast);

  const [selectedPid, setSelectedPid] = useState(null);
  const [filter, setFilter] = useState('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const filtered = processes.filter(
    (p) =>
      p.appName.toLowerCase().includes(filter.toLowerCase()) ||
      p.title.toLowerCase().includes(filter.toLowerCase()) ||
      String(p.pid).includes(filter.trim())
  );

  const totalMemory = processes.reduce((acc, p) => acc + p.memoryMB, 0);

  const handleEndTask = () => {
    if (!selectedPid) return;
    const proc = processes.find((p) => p.pid === selectedPid);
    if (terminateProcess(selectedPid)) {
      addToast({
        title: `Process ${selectedPid} Terminated`,
        message: `${proc?.appName || 'App'} was closed by Task Manager.`,
        type: 'info',
      });
      setSelectedPid(null);
    }
  };

  return (
    <div className="h-full flex flex-col text-xs text-[var(--text-primary)]">
      {/* Top Stats */}
      <div className="p-3.5 grid grid-cols-3 gap-2.5 border-b border-[var(--border-subtle)] bg-black/10">
        <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-2.5 flex items-center gap-2.5">
          <Activity className="w-4 h-4 text-[var(--accent)]" />
          <div>
            <p className="text-[10px] text-[var(--text-secondary)]">Active Processes</p>
            <p className="text-sm font-bold font-mono">{processes.length}</p>
          </div>
        </div>
        <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-2.5 flex items-center gap-2.5">
          <HardDrive className="w-4 h-4 text-emerald-400" />
          <div>
            <p className="text-[10px] text-[var(--text-secondary)]">Est. Memory</p>
            <p className="text-sm font-bold font-mono">{totalMemory} MB</p>
          </div>
        </div>
        <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-2.5 flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-amber-400" />
          <div>
            <p className="text-[10px] text-[var(--text-secondary)]">Kernel Mode</p>
            <p className="text-sm font-bold font-mono">WebOS v1</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by PID or app name..."
            className="w-full pl-8 pr-3 py-1 rounded-lg bg-black/20 border border-[var(--border-subtle)] text-[11px] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
        <span className="text-[11px] text-[var(--text-secondary)]">
          Double-click row to focus window
        </span>
      </div>

      {/* Process Table */}
      <div className="flex-1 overflow-y-auto px-3.5 py-2">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
              <th className="py-2 px-2">PID</th>
              <th className="py-2 px-2">Application</th>
              <th className="py-2 px-2">Window Title</th>
              <th className="py-2 px-2">State</th>
              <th className="py-2 px-2">Memory</th>
              <th className="py-2 px-2">Uptime</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((proc) => {
              const app = getAppById(proc.appId);
              const win = windows.find((w) => w.pid === proc.pid);
              const isSelected = selectedPid === proc.pid;
              return (
                <tr
                  key={proc.pid}
                  onClick={() => setSelectedPid(proc.pid)}
                  onDoubleClick={() => win && focusWindow(win.id)}
                  className={`cursor-pointer border-b border-[var(--border-subtle)]/40 transition ${
                    isSelected
                      ? 'bg-[var(--accent)]/15'
                      : 'hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <td className="py-2 px-2 font-mono text-[var(--accent)]">{proc.pid}</td>
                  <td className="py-2 px-2">
                    <div className="flex items-center gap-2 font-medium">
                      <AppIcon name={app?.icon} className="w-3.5 h-3.5" color={app?.color} />
                      <span>{proc.appName}</span>
                    </div>
                  </td>
                  <td className="py-2 px-2 text-[var(--text-secondary)] truncate max-w-[170px]">
                    {proc.title}
                  </td>
                  <td className="py-2 px-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        win?.isMinimized
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {win?.isMinimized ? 'Minimized' : 'Running'}
                    </span>
                  </td>
                  <td className="py-2 px-2 font-mono">{proc.memoryMB} MB</td>
                  <td className="py-2 px-2 font-mono text-[var(--text-secondary)]">
                    {formatUptime(now - proc.startedAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Footer Action */}
      <div className="px-3.5 py-2.5 border-t border-[var(--border-subtle)] bg-black/15 flex items-center justify-between">
        <span className="text-[11px] text-[var(--text-secondary)]">
          {selectedPid ? `Selected PID: ${selectedPid}` : 'Select a process to manage'}
        </span>
        <button
          type="button"
          disabled={!selectedPid}
          onClick={handleEndTask}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-500 text-white font-semibold disabled:opacity-35 hover:brightness-110 transition"
        >
          <Skull className="w-3.5 h-3.5" />
          End Task
        </button>
      </div>
    </div>
  );
}
