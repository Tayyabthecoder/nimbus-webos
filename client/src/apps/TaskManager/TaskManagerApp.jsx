import { useEffect, useState } from 'react';
import { Activity, Cpu, HardDrive, RefreshCw, Search, ShieldCheck, Skull } from 'lucide-react';
import { auditApi } from '../../api/auditApi.js';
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

  const [activeTab, setActiveTab] = useState('processes'); // 'processes' | 'audit'
  const [selectedPid, setSelectedPid] = useState(null);
  const [filter, setFilter] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadAuditLogs = async () => {
    setAuditLoading(true);
    try {
      const { logs } = await auditApi.list(50);
      setAuditLogs(logs || []);
    } catch {
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'audit') {
      loadAuditLogs();
    }
  }, [activeTab]);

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

      {/* Filter & View Switcher */}
      <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-black/25 border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setActiveTab('processes')}
            className={`px-2.5 py-1 rounded-lg font-medium transition ${
              activeTab === 'processes'
                ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Processes ({processes.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition ${
              activeTab === 'audit'
                ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ShieldCheck className="w-3 h-3" />
            <span>Activity Log</span>
          </button>
        </div>

        {activeTab === 'processes' ? (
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
        ) : (
          <button
            type="button"
            onClick={loadAuditLogs}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[11px]"
          >
            <RefreshCw className={`w-3 h-3 ${auditLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {activeTab === 'processes' ? (
        <>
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
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-1.5">
          {auditLoading && auditLogs.length === 0 ? (
            <p className="text-center py-8 text-[var(--text-secondary)]">Loading activity log...</p>
          ) : auditLogs.length === 0 ? (
            <p className="text-center py-8 text-[var(--text-secondary)]">
              No workspace activity recorded yet.
            </p>
          ) : (
            auditLogs.map((entry) => (
              <div
                key={entry._id}
                className="rounded-xl bg-black/20 border border-[var(--border-subtle)] px-3 py-2 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[var(--text-primary)] truncate">
                    {entry.summary}
                  </p>
                  <p className="text-[10px] font-mono text-[var(--text-secondary)]">
                    {entry.action}
                  </p>
                </div>
                <span className="text-[10px] text-[var(--text-secondary)] shrink-0">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
