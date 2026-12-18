import { useEffect, useState } from 'react';
import { Delete, History, Trash2 } from 'lucide-react';

/**
 * Safe recursive-descent math expression evaluator (supports +, -, *, /, ^, %, parentheses,
 * and scientific functions sin, cos, tan, log, ln, sqrt). No eval/Function used.
 */
function evaluateExpression(expr) {
  const tokens = [];
  const clean = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, String(Math.PI))
    .replace(/\be\b/g, String(Math.E));

  let i = 0;
  while (i < clean.length) {
    const ch = clean[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < clean.length && /[0-9.]/.test(clean[i])) {
        num += clean[i];
        i += 1;
      }
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < clean.length && /[a-zA-Z]/.test(clean[i])) {
        ident += clean[i];
        i += 1;
      }
      tokens.push({ type: 'fn', value: ident.toLowerCase() });
      continue;
    }
    if ('+-*/^()%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    throw new Error(`Invalid character "${ch}"`);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr() {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (
      peek()?.type === 'op' &&
      (peek().value === '*' || peek().value === '/' || peek().value === '%')
    ) {
      const op = consume().value;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (peek()?.type === 'op' && peek().value === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek()?.type === 'op' && peek().value === '-') {
      consume();
      return -parseUnary();
    }
    if (peek()?.type === 'op' && peek().value === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('Unexpected end of expression');

    if (t.type === 'num') {
      consume();
      return t.value;
    }

    if (t.type === 'fn') {
      const fnName = consume().value;
      if (peek()?.value !== '(') throw new Error(`Expected "(" after ${fnName}`);
      consume();
      const arg = parseExpr();
      if (peek()?.value !== ')') throw new Error('Missing closing ")"');
      consume();
      switch (fnName) {
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'log':
          return Math.log10(arg);
        case 'ln':
          return Math.log(arg);
        case 'sqrt':
          if (arg < 0) throw new Error('Invalid sqrt input');
          return Math.sqrt(arg);
        default:
          throw new Error(`Unknown function "${fnName}"`);
      }
    }

    if (t.type === 'op' && t.value === '(') {
      consume();
      const val = parseExpr();
      if (peek()?.value !== ')') throw new Error('Missing closing ")"');
      consume();
      return val;
    }

    throw new Error('Malformed expression');
  }

  const result = parseExpr();
  if (pos < tokens.length) throw new Error('Unexpected token');
  if (!Number.isFinite(result)) throw new Error('Math error');
  return Number(result.toPrecision(12));
}

export function CalculatorApp() {
  const [expression, setExpression] = useState('');
  const [display, setDisplay] = useState('0');
  const [scientific, setScientific] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);

  const append = (val) => {
    setExpression((prev) => prev + val);
  };

  const clearAll = () => {
    setExpression('');
    setDisplay('0');
  };

  const backspace = () => {
    setExpression((prev) => prev.slice(0, -1));
  };

  const calculate = () => {
    if (!expression.trim()) return;
    try {
      const result = evaluateExpression(expression);
      const formatted = String(result);
      setDisplay(formatted);
      setHistory((prev) => [
        { expr: expression, result: formatted, id: Date.now() },
        ...prev.slice(0, 19),
      ]);
      setExpression(formatted);
    } catch (err) {
      setDisplay(err.message || 'Error');
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (/^[0-9.+\-*/^()%]$/.test(e.key)) {
        append(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        calculate();
      } else if (e.key === 'Backspace') {
        backspace();
      } else if (e.key === 'Escape') {
        clearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const standardButtons = [
    ['C', '(', ')', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', 'DEL', '='],
  ];

  const scientificButtons = [
    ['sin(', 'cos(', 'tan(', 'sqrt('],
    ['log(', 'ln(', '^', 'π'],
  ];

  const handleBtn = (label) => {
    if (label === 'C') clearAll();
    else if (label === 'DEL') backspace();
    else if (label === '=') calculate();
    else append(label);
  };

  return (
    <div className="h-full flex flex-col p-3.5 text-[var(--text-primary)] relative">
      {/* Header Controls */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/20 border border-[var(--border-subtle)] text-[11px]">
          <button
            type="button"
            onClick={() => setScientific(false)}
            className={`px-2.5 py-1 rounded-md transition ${
              !scientific
                ? 'bg-[var(--surface-hover)] text-[var(--accent)] font-semibold'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Standard
          </button>
          <button
            type="button"
            onClick={() => setScientific(true)}
            className={`px-2.5 py-1 rounded-md transition ${
              scientific
                ? 'bg-[var(--surface-hover)] text-[var(--accent)] font-semibold'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Scientific
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowHistory((h) => !h)}
          className={`p-1.5 rounded-lg border transition ${
            showHistory
              ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/10'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
          }`}
          title="Calculation History"
        >
          <History className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Display */}
      <div className="rounded-2xl bg-black/25 border border-[var(--border-subtle)] p-3.5 mb-3 text-right font-mono">
        <div className="text-[11px] text-[var(--text-secondary)] h-4 truncate">
          {expression || ' '}
        </div>
        <div className="text-2xl font-bold tracking-tight truncate mt-1">{display}</div>
      </div>

      {/* Scientific Row */}
      {scientific && (
        <div className="grid grid-cols-4 gap-1.5 mb-1.5">
          {scientificButtons.flat().map((btn) => (
            <button
              key={btn}
              type="button"
              onClick={() => handleBtn(btn)}
              className="py-2 rounded-xl bg-black/20 hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--accent)] transition"
            >
              {btn.replace('(', '')}
            </button>
          ))}
        </div>
      )}

      {/* Keypad */}
      <div className="flex-1 grid grid-cols-4 gap-1.5">
        {standardButtons.flat().map((btn) => {
          const isEq = btn === '=';
          const isOp = ['÷', '×', '-', '+'].includes(btn);
          const isAction = ['C', 'DEL', '(', ')'].includes(btn);
          return (
            <button
              key={btn}
              type="button"
              onClick={() => handleBtn(btn)}
              style={isEq ? { backgroundColor: 'var(--accent)' } : undefined}
              className={`rounded-xl font-semibold text-sm flex items-center justify-center transition active:scale-95 ${
                isEq
                  ? 'text-slate-950 hover:brightness-110'
                  : isOp
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/25 hover:bg-[var(--accent)]/25'
                    : isAction
                      ? 'bg-black/20 text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                      : 'bg-white/5 border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {btn === 'DEL' ? <Delete className="w-4 h-4" /> : btn}
            </button>
          );
        })}
      </div>

      {/* History Overlay */}
      {showHistory && (
        <div className="absolute inset-x-3.5 bottom-3.5 top-14 os-glass rounded-2xl p-3 flex flex-col z-20 animate-os-in">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
            <span className="text-xs font-semibold">History</span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-[11px] text-[var(--text-secondary)] hover:text-rose-400 flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5">
            {history.length === 0 ? (
              <p className="text-center py-10 text-xs text-[var(--text-secondary)]">
                No calculations yet
              </p>
            ) : (
              history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setExpression(item.result);
                    setDisplay(item.result);
                    setShowHistory(false);
                  }}
                  className="w-full text-right p-2 rounded-xl hover:bg-[var(--surface-hover)] font-mono transition"
                >
                  <div className="text-[10px] text-[var(--text-secondary)] truncate">
                    {item.expr}
                  </div>
                  <div className="text-sm font-semibold text-[var(--accent)]">
                    = {item.result}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
