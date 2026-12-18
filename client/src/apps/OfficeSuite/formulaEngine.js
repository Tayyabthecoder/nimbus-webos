export function colIndexToLetter(index) {
  let num = index;
  let result = '';
  while (num >= 0) {
    result = String.fromCharCode((num % 26) + 65) + result;
    num = Math.floor(num / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters) {
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
}

export function parseCellRef(ref) {
  const match = /^([A-Z]+)(\d+)$/i.exec((ref || '').trim());
  if (!match) return null;
  return {
    col: letterToColIndex(match[1].toUpperCase()),
    row: parseInt(match[2], 10) - 1,
  };
}

function expandRange(startRef, endRef) {
  const a = parseCellRef(startRef);
  const b = parseCellRef(endRef);
  if (!a || !b) return [];
  const minCol = Math.min(a.col, b.col);
  const maxCol = Math.max(a.col, b.col);
  const minRow = Math.min(a.row, b.row);
  const maxRow = Math.max(a.row, b.row);
  const refs = [];
  for (let r = minRow; r <= maxRow; r += 1) {
    for (let c = minCol; c <= maxCol; c += 1) {
      refs.push(`${colIndexToLetter(c)}${r + 1}`);
    }
  }
  return refs;
}

function evaluateArithmetic(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i];
        i += 1;
      }
      tokens.push({ type: 'num', value: parseFloat(num) });
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    throw new Error('Syntax error');
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr() {
    let left = parseTerm();
    while (peek()?.value === '+' || peek()?.value === '-') {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    while (peek()?.value === '*' || peek()?.value === '/') {
      const op = consume().value;
      const right = parseUnary();
      if (op === '*') left *= right;
      else {
        if (right === 0) throw new Error('Divide by zero');
        left /= right;
      }
    }
    return left;
  }

  function parseUnary() {
    if (peek()?.value === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('Empty');
    if (t.type === 'num') {
      consume();
      return t.value;
    }
    if (t.value === '(') {
      consume();
      const val = parseExpr();
      if (peek()?.value !== ')') throw new Error('Unclosed (');
      consume();
      return val;
    }
    throw new Error('Bad token');
  }

  const res = parseExpr();
  if (pos < tokens.length || !Number.isFinite(res)) {
    throw new Error('Invalid');
  }
  return Number(res.toPrecision(10));
}

export function evaluateCellDisplay(cellId, cells, visited = new Set()) {
  const cell = cells[cellId];
  const raw = cell?.raw ?? '';
  if (!String(raw).startsWith('=')) return raw;

  if (visited.has(cellId)) return '#REF!';
  const nextVisited = new Set(visited);
  nextVisited.add(cellId);

  const formula = String(raw).slice(1).trim();
  if (!formula) return '';

  try {
    // Handle aggregate functions: SUM(A1:A5), AVG(A1:A5), MIN(...), MAX(...), COUNT(...)
    const resolvedFunctions = formula.replace(
      /\b(SUM|AVG|AVERAGE|MIN|MAX|COUNT)\(([^)]+)\)/gi,
      (_, fnName, argText) => {
        const parts = argText.split(',').map((s) => s.trim());
        const values = [];
        for (const p of parts) {
          if (p.includes(':')) {
            const [startRef, endRef] = p.split(':');
            for (const ref of expandRange(startRef, endRef)) {
              const val = Number(evaluateCellDisplay(ref, cells, nextVisited));
              if (!Number.isNaN(val) && String(cells[ref]?.raw ?? '').trim() !== '') {
                values.push(val);
              }
            }
          } else if (parseCellRef(p)) {
            const ref = p.toUpperCase();
            const val = Number(evaluateCellDisplay(ref, cells, nextVisited));
            if (!Number.isNaN(val) && String(cells[ref]?.raw ?? '').trim() !== '') {
              values.push(val);
            }
          } else {
            const num = Number(p);
            if (!Number.isNaN(num)) values.push(num);
          }
        }

        const upperFn = fnName.toUpperCase();
        if (upperFn === 'COUNT') return String(values.length);
        if (values.length === 0) return '0';
        if (upperFn === 'SUM') return String(values.reduce((a, b) => a + b, 0));
        if (upperFn === 'AVG' || upperFn === 'AVERAGE') {
          return String(values.reduce((a, b) => a + b, 0) / values.length);
        }
        if (upperFn === 'MIN') return String(Math.min(...values));
        if (upperFn === 'MAX') return String(Math.max(...values));
        return '0';
      }
    );

    // Replace standalone cell references like A1, B12
    const resolvedRefs = resolvedFunctions.replace(/\b([A-Z]+\d+)\b/gi, (match) => {
      const ref = match.toUpperCase();
      const val = evaluateCellDisplay(ref, cells, nextVisited);
      if (val === '#REF!' || val === '#ERR!') throw new Error(val);
      const num = Number(val);
      return Number.isNaN(num) || String(val).trim() === '' ? '0' : String(num);
    });

    return String(evaluateArithmetic(resolvedRefs));
  } catch (err) {
    return err.message === '#REF!' ? '#REF!' : '#ERR!';
  }
}

export function sheetToCsv(cells, rows, cols) {
  const lines = [];
  for (let r = 0; r < rows; r += 1) {
    const rowVals = [];
    for (let c = 0; c < cols; c += 1) {
      const id = `${colIndexToLetter(c)}${r + 1}`;
      const val = String(evaluateCellDisplay(id, cells) ?? '');
      const escaped = /[",\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val;
      rowVals.push(escaped);
    }
    lines.push(rowVals.join(','));
  }
  return lines.join('\n');
}

export function csvToSheet(csvText) {
  const lines = String(csvText || '').split(/\r?\n/);
  const cells = {};
  let maxCols = 10;

  lines.forEach((line, r) => {
    if (!line && r === lines.length - 1) return;
    const cols = line.split(',');
    maxCols = Math.max(maxCols, cols.length);
    cols.forEach((rawVal, c) => {
      const cleaned = rawVal.replace(/^"|"$/g, '').replace(/""/g, '"');
      if (cleaned !== '') {
        cells[`${colIndexToLetter(c)}${r + 1}`] = { raw: cleaned };
      }
    });
  });

  return {
    rows: Math.max(20, lines.length + 5),
    cols: maxCols,
    cells,
  };
}
