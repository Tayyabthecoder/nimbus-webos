import { useEffect, useRef, useState } from 'react';
import { APP_REGISTRY } from '../../config/appRegistry.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useProcessStore } from '../../store/useProcessStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';

const COMMAND_LIST = [
  'help',
  'clear',
  'pwd',
  'ls',
  'cd',
  'mkdir',
  'touch',
  'cat',
  'echo',
  'rm',
  'mv',
  'cp',
  'df',
  'history',
  'node',
  'whoami',
  'date',
  'ps',
  'kill',
  'open',
  'neofetch',
];

function applyPipeStage(text, stageCmd) {
  const args = tokenizeCommand(stageCmd);
  const cmd = (args[0] || '').toLowerCase();
  const lines = String(text || '').split('\n');

  if (cmd === 'grep') {
    const pattern = (args[1] || '').toLowerCase();
    if (!pattern) return text;
    return lines.filter((l) => l.toLowerCase().includes(pattern)).join('\n');
  }
  if (cmd === 'wc') {
    if (args[1] === '-l') return String(lines.length);
    const words = String(text || '').trim() ? String(text).trim().split(/\s+/).length : 0;
    return `${lines.length} lines, ${words} words, ${String(text || '').length} chars`;
  }
  if (cmd === 'head') {
    const n = Math.max(1, Number(args[1] || 10));
    return lines.slice(0, n).join('\n');
  }
  return text;
}

function runInSandboxedWorker(code, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const workerSource = `
      const logs = [];
      const fmt = (a) => {
        if (typeof a === 'object' && a !== null) {
          try { return JSON.stringify(a); } catch { return String(a); }
        }
        return String(a);
      };
      console.log = (...args) => logs.push(args.map(fmt).join(' '));
      console.warn = (...args) => logs.push('[warn] ' + args.map(fmt).join(' '));
      console.error = (...args) => logs.push('[error] ' + args.map(fmt).join(' '));
      self.onmessage = (ev) => {
        try {
          const fn = new Function(ev.data);
          const result = fn();
          if (result !== undefined) logs.push('=> ' + fmt(result));
          self.postMessage({ ok: true, output: logs.join('\\n') });
        } catch (err) {
          self.postMessage({ ok: false, error: err && err.message ? err.message : String(err), output: logs.join('\\n') });
        }
      };
    `;
    const blob = new Blob([workerSource], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({ ok: false, error: `Execution timed out after ${timeoutMs}ms` });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(ev.data);
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({ ok: false, error: err.message || 'Worker execution failed' });
    };

    worker.postMessage(code);
  });
}

function tokenizeCommand(input) {
  const args = [];
  let current = '';
  let quote = null;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        args.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) args.push(current);
  return args;
}

export function TerminalApp() {
  const user = useAuthStore((s) => s.user);
  const theme = useSystemStore((s) => s.theme);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);
  const getChildren = useVfsStore((s) => s.getChildren);
  const getFullPath = useVfsStore((s) => s.getFullPath);
  const resolvePath = useVfsStore((s) => s.resolvePath);
  const createNode = useVfsStore((s) => s.createNode);
  const updateNode = useVfsStore((s) => s.updateNode);
  const trashNode = useVfsStore((s) => s.trashNode);
  const copyNode = useVfsStore((s) => s.copyNode);
  const openFileNode = useVfsStore((s) => s.openFileNode);
  const nodes = useVfsStore((s) => s.nodes);

  const launchApp = useProcessStore((s) => s.launchApp);
  const terminateProcess = useProcessStore((s) => s.terminateProcess);

  const [cwdId, setCwdId] = useState(() => {
    const docs = getRootFolderByName('Documents');
    return docs?._id || null;
  });

  const [lines, setLines] = useState([
    {
      type: 'info',
      text: 'WebOS Shell v1.0 — Connected to MongoDB VFS & Process Manager. Type "help" for commands.',
    },
  ]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const inputRef = useRef(null);
  const bottomRef = useRef(null);

  const cwdPath = cwdId ? getFullPath(cwdId) : '/';
  const promptLabel = `${user?.username || 'user'}@webos:${cwdPath}$`;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const appendLines = (newItems) => {
    setLines((prev) => [...prev, ...newItems]);
  };

  const runCommand = async (raw) => {
    const trimmed = raw.trim();
    appendLines([{ type: 'prompt', prompt: promptLabel, text: trimmed }]);
    if (!trimmed) return;

    setHistory((prev) => [trimmed, ...prev.slice(0, 49)]);
    setHistoryIdx(-1);

    const stages = trimmed.split('|').map((s) => s.trim()).filter(Boolean);
    const primaryRaw = stages[0] || trimmed;
    const pipeStages = stages.slice(1);

    const args = tokenizeCommand(primaryRaw);
    const cmd = args[0].toLowerCase();
    const rest = args.slice(1);

    const emitOutput = (text, type = 'output') => {
      let resultText = text;
      if (pipeStages.length > 0 && type === 'output') {
        for (const stage of pipeStages) {
          resultText = applyPipeStage(resultText, stage);
        }
      }
      appendLines([{ type, text: resultText || '(no matches)' }]);
    };

    try {
      switch (cmd) {
        case 'clear':
          setLines([]);
          return;

        case 'help':
          emitOutput(
            [
              'Available Commands:',
              '  ls [path]             List folder contents',
              '  cd <path>             Change directory (/, ~, .., relative)',
              '  pwd                   Print current directory path',
              '  mkdir <name>          Create a folder in MongoDB VFS',
              '  touch <name>          Create an empty file',
              '  cat <file>            Print text file contents',
              '  echo <txt> [> file]   Print text or write to file',
              '  rm <target>           Move file or folder to Trash',
              '  mv <src> <destDir>    Move item to another folder',
              '  cp <src> <destDir>    Copy item to another folder',
              '  df                    Show VFS & GridFS storage quota usage',
              '  history               Show recent shell command history',
              '  node <file.js>        Run a VFS JavaScript file in sandboxed Worker',
              '  ps                    List active GUI processes & PIDs',
              '  kill <pid>            Terminate running window/process',
              '  open <file|appId>     Open VFS file or launch app',
              '  whoami | date         User & system time',
              '  neofetch              Show WebOS system summary',
              '  clear                 Clear terminal output',
              '',
              'Tip: Supports Tab autocomplete & pipes (| grep, | wc, | head).',
            ].join('\n')
          );
          return;

        case 'pwd':
          appendLines([{ type: 'output', text: cwdPath }]);
          return;

        case 'whoami':
          appendLines([{ type: 'output', text: `${user?.username} (${user?.role})` }]);
          return;

        case 'date':
          appendLines([{ type: 'output', text: new Date().toString() }]);
          return;

        case 'ls': {
          let targetId = cwdId;
          if (rest[0]) {
            if (rest[0] === '~' || rest[0] === '/') {
              targetId = null;
            } else {
              const target = resolvePath(rest[0], cwdId);
              if (target === undefined) {
                appendLines([{ type: 'error', text: `ls: cannot access '${rest[0]}': No such file or directory` }]);
                return;
              }
              if (target && target.type !== 'folder') {
                appendLines([{ type: 'output', text: `${target.name}  (${target.size || 0} B)` }]);
                return;
              }
              targetId = target ? target._id : null;
            }
          }
          const items = getChildren(targetId);
          if (items.length === 0) {
            appendLines([{ type: 'info', text: '(empty directory)' }]);
          } else {
            const formatted = items
              .map((n) => (n.type === 'folder' ? `${n.name}/` : `${n.name}`))
              .join(pipeStages.length > 0 ? '\n' : '   ');
            emitOutput(formatted);
          }
          return;
        }

        case 'cd': {
          const targetArg = rest[0] || '~';
          if (targetArg === '/' || targetArg === '~') {
            setCwdId(null);
            return;
          }
          const target = resolvePath(targetArg, cwdId);
          if (target === undefined) {
            appendLines([{ type: 'error', text: `cd: ${targetArg}: No such directory` }]);
            return;
          }
          if (target === null) {
            setCwdId(null);
            return;
          }
          if (target.type !== 'folder') {
            appendLines([{ type: 'error', text: `cd: ${targetArg}: Not a directory` }]);
            return;
          }
          setCwdId(target._id);
          return;
        }

        case 'mkdir': {
          if (!rest[0]) {
            appendLines([{ type: 'error', text: 'usage: mkdir <folder_name>' }]);
            return;
          }
          await createNode({ name: rest[0], type: 'folder', parentId: cwdId });
          appendLines([{ type: 'success', text: `Created folder '${rest[0]}'` }]);
          return;
        }

        case 'touch': {
          if (!rest[0]) {
            appendLines([{ type: 'error', text: 'usage: touch <filename>' }]);
            return;
          }
          await createNode({ name: rest[0], type: 'file', parentId: cwdId, content: '' });
          appendLines([{ type: 'success', text: `Created file '${rest[0]}'` }]);
          return;
        }

        case 'cat': {
          if (!rest[0]) {
            appendLines([{ type: 'error', text: 'usage: cat <file>' }]);
            return;
          }
          const target = resolvePath(rest[0], cwdId);
          if (!target) {
            appendLines([{ type: 'error', text: `cat: ${rest[0]}: No such file` }]);
            return;
          }
          if (target.type === 'folder') {
            appendLines([{ type: 'error', text: `cat: ${rest[0]}: Is a directory` }]);
            return;
          }
          if (target.gridFsId) {
            appendLines([{ type: 'info', text: `[Binary GridFS file: ${target.mimeType}, ${target.size} bytes]` }]);
            return;
          }
          emitOutput(target.content || '(empty file)');
          return;
        }

        case 'echo': {
          const gtIndex = rest.indexOf('>');
          if (gtIndex !== -1 && rest[gtIndex + 1]) {
            const textBody = rest.slice(0, gtIndex).join(' ');
            const fileName = rest[gtIndex + 1];
            const existing = resolvePath(fileName, cwdId);
            if (existing && existing.type === 'file') {
              await updateNode(existing._id, { content: textBody });
              appendLines([{ type: 'success', text: `Updated '${existing.name}'` }]);
            } else if (!existing) {
              await createNode({
                name: fileName,
                type: 'file',
                parentId: cwdId,
                content: textBody,
              });
              appendLines([{ type: 'success', text: `Wrote '${fileName}'` }]);
            } else {
              appendLines([{ type: 'error', text: `echo: '${fileName}' is a directory` }]);
            }
          } else {
            appendLines([{ type: 'output', text: rest.join(' ') }]);
          }
          return;
        }

        case 'rm': {
          if (!rest[0]) {
            appendLines([{ type: 'error', text: 'usage: rm <name>' }]);
            return;
          }
          const target = resolvePath(rest[0], cwdId);
          if (!target) {
            appendLines([{ type: 'error', text: `rm: cannot remove '${rest[0]}': No such file or directory` }]);
            return;
          }
          await trashNode(target._id);
          appendLines([{ type: 'success', text: `Moved '${target.name}' to Trash` }]);
          return;
        }

        case 'mv': {
          if (!rest[0] || !rest[1]) {
            appendLines([{ type: 'error', text: 'usage: mv <source> <destFolder>' }]);
            return;
          }
          const src = resolvePath(rest[0], cwdId);
          const dest = rest[1] === '/' ? null : resolvePath(rest[1], cwdId);
          if (!src) {
            appendLines([{ type: 'error', text: `mv: '${rest[0]}' not found` }]);
            return;
          }
          if (dest === undefined || (dest && dest.type !== 'folder')) {
            appendLines([{ type: 'error', text: `mv: destination '${rest[1]}' is not a valid folder` }]);
            return;
          }
          await updateNode(src._id, { parentId: dest ? dest._id : null });
          appendLines([{ type: 'success', text: `Moved '${src.name}' -> ${rest[1]}` }]);
          return;
        }

        case 'cp': {
          if (!rest[0]) {
            appendLines([{ type: 'error', text: 'usage: cp <source> [destFolder]' }]);
            return;
          }
          const src = resolvePath(rest[0], cwdId);
          if (!src) {
            appendLines([{ type: 'error', text: `cp: '${rest[0]}' not found` }]);
            return;
          }
          let destId = src.parentId;
          if (rest[1]) {
            const dest = rest[1] === '/' ? null : resolvePath(rest[1], cwdId);
            if (dest === undefined || (dest && dest.type !== 'folder')) {
              appendLines([{ type: 'error', text: `cp: destination '${rest[1]}' is not a valid folder` }]);
              return;
            }
            destId = dest ? dest._id : null;
          }
          const cloned = await copyNode(src._id, destId);
          appendLines([{ type: 'success', text: `Copied '${src.name}' -> '${cloned.name}'` }]);
          return;
        }

        case 'df': {
          const used = nodes.reduce((acc, n) => acc + (n.type === 'file' ? n.size || 0 : 0), 0);
          const limit =
            user?.storageLimitBytes ||
            (user?.role === 'guest' ? 25 * 1024 * 1024 : 100 * 1024 * 1024);
          const pct = Math.min(100, ((used / limit) * 100)).toFixed(1);
          emitOutput(
            [
              'Filesystem      Plan     Used         Limit        Use%  Mounted on',
              `MongoDB-GridFS  ${String(user?.plan || user?.role || 'free').padEnd(8)} ${`${(used / 1024).toFixed(1)} KB`.padEnd(12)} ${`${(limit / (1024 * 1024)).toFixed(0)} MB`.padEnd(12)} ${pct}%  /`,
            ].join('\n')
          );
          return;
        }

        case 'history': {
          if (history.length === 0) {
            appendLines([{ type: 'info', text: '(no commands in history yet)' }]);
            return;
          }
          const ordered = [...history].reverse().map((cmdItem, i) => `${String(i + 1).padStart(3)}  ${cmdItem}`);
          emitOutput(ordered.join('\n'));
          return;
        }

        case 'node': {
          if (!rest[0]) {
            appendLines([{ type: 'error', text: 'usage: node <file.js>' }]);
            return;
          }
          const target = resolvePath(rest[0], cwdId);
          if (!target) {
            appendLines([{ type: 'error', text: `node: cannot find module '${rest[0]}'` }]);
            return;
          }
          if (target.type === 'folder' || target.gridFsId) {
            appendLines([{ type: 'error', text: `node: '${rest[0]}' is not a text JavaScript file` }]);
            return;
          }
          const res = await runInSandboxedWorker(target.content || '');
          if (res.output) emitOutput(res.output);
          if (!res.ok) {
            appendLines([{ type: 'error', text: `RuntimeError: ${res.error}` }]);
          } else if (!res.output) {
            appendLines([{ type: 'info', text: '(script finished with no output)' }]);
          }
          return;
        }

        case 'ps': {
          const procs = useProcessStore.getState().processes;
          const header = 'PID   APP             MEM     TITLE';
          const rows = procs.map(
            (p) =>
              `${String(p.pid).padEnd(5)} ${p.appId.padEnd(15)} ${`${p.memoryMB}MB`.padEnd(7)} ${p.title}`
          );
          emitOutput([header, ...rows].join('\n'));
          return;
        }

        case 'kill': {
          const pid = Number(rest[0]);
          if (!pid) {
            appendLines([{ type: 'error', text: 'usage: kill <pid>' }]);
            return;
          }
          const ok = terminateProcess(pid);
          if (ok) {
            appendLines([{ type: 'success', text: `Sent SIGTERM to PID ${pid}` }]);
          } else {
            appendLines([{ type: 'error', text: `kill: process ${pid} not found` }]);
          }
          return;
        }

        case 'open': {
          if (!rest[0]) {
            appendLines([{ type: 'error', text: 'usage: open <file_or_appId>' }]);
            return;
          }
          const appMatch = APP_REGISTRY.find(
            (a) => a.id === rest[0].toLowerCase() || a.name.toLowerCase() === rest[0].toLowerCase()
          );
          if (appMatch) {
            const newPid = launchApp(appMatch.id);
            appendLines([{ type: 'success', text: `Launched ${appMatch.name} (PID ${newPid})` }]);
            return;
          }
          const target = resolvePath(rest[0], cwdId);
          if (!target) {
            appendLines([{ type: 'error', text: `open: '${rest[0]}' not found` }]);
            return;
          }
          openFileNode(target);
          appendLines([{ type: 'success', text: `Opened '${target.name}'` }]);
          return;
        }

        case 'neofetch': {
          const procs = useProcessStore.getState().processes;
          const art = [
            '  __        __   _     ___  ____   ',
            '  \\ \\      / /__| |__ / _ \\/ ___|  ',
            '   \\ \\ /\\ / / _ \\ \'_ \\ | | \\___ \\  ',
            '    \\ V  V /  __/ |_) | |_| |___) | ',
            '     \\_/\\_/ \\___|_.__/ \\___/|____/  ',
            '',
            `  User:      ${user?.username || 'guest'} (${user?.role || 'guest'})`,
            '  Kernel:    WebOS MERN Kernel v1.0 (Plain JS)',
            '  Storage:   MongoDB + GridFSBucket("media")',
            `  Theme:     ${theme}`,
            `  VFS Nodes: ${nodes.length}`,
            `  Processes: ${procs.length} running`,
          ].join('\n');
          appendLines([{ type: 'accent', text: art }]);
          return;
        }

        default:
          appendLines([
            { type: 'error', text: `command not found: ${cmd}. Type "help" for available commands.` },
          ]);
      }
    } catch (err) {
      appendLines([{ type: 'error', text: err.message || 'Command failed' }]);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = input;
      setInput('');
      runCommand(val);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(historyIdx + 1, history.length - 1);
      setHistoryIdx(nextIdx);
      setInput(history[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInput(history[nextIdx]);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(' ');
      if (parts.length <= 1) {
        const prefix = parts[0].toLowerCase();
        const match = COMMAND_LIST.find((c) => c.startsWith(prefix));
        if (match) setInput(`${match} `);
      } else {
        const partial = parts[parts.length - 1];
        const children = getChildren(cwdId);
        const match = children.find((n) => n.name.startsWith(partial));
        if (match) {
          parts[parts.length - 1] = match.name;
          setInput(parts.join(' '));
        }
      }
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="h-full w-full bg-[#090D16]/95 text-slate-100 font-mono text-xs p-3.5 overflow-y-auto cursor-text select-text"
    >
      <div className="space-y-1.5">
        {lines.map((line, idx) => {
          if (line.type === 'prompt') {
            return (
              <div key={idx} className="flex items-start gap-2">
                <span className="text-emerald-400 shrink-0">{line.prompt}</span>
                <span className="text-white">{line.text}</span>
              </div>
            );
          }
          const colorClass =
            line.type === 'error'
              ? 'text-rose-400'
              : line.type === 'success'
                ? 'text-emerald-400'
                : line.type === 'accent'
                  ? 'text-sky-400'
                  : line.type === 'info'
                    ? 'text-slate-400'
                    : 'text-slate-200';
          return (
            <pre key={idx} className={`whitespace-pre-wrap break-words font-mono ${colorClass}`}>
              {line.text}
            </pre>
          );
        })}
      </div>

      {/* Live Input Prompt */}
      <div className="flex items-center gap-2 mt-2">
        <span className="text-emerald-400 shrink-0">{promptLabel}</span>
        <input
          ref={inputRef}
          type="text"
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          autoComplete="off"
          className="flex-1 bg-transparent text-white focus:outline-none"
        />
      </div>
      <div ref={bottomRef} />
    </div>
  );
}
