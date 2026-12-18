import { useState } from 'react';
import { Bold, Download, Plus } from 'lucide-react';
import {
  colIndexToLetter,
  evaluateCellDisplay,
  sheetToCsv,
} from './formulaEngine.js';

export function SheetsEditor({ sheetData, onChangeSheet, fileName }) {
  const { rows = 20, cols = 10, cells = {} } = sheetData;
  const [activeCell, setActiveCell] = useState('A1');
  const [editingCell, setEditingCell] = useState(null);

  const activeCellObj = cells[activeCell] || { raw: '', bold: false };

  const setCellRaw = (cellId, rawValue) => {
    const nextCells = { ...cells };
    if (!rawValue && !nextCells[cellId]?.bold) {
      delete nextCells[cellId];
    } else {
      nextCells[cellId] = {
        ...nextCells[cellId],
        raw: rawValue,
      };
    }
    onChangeSheet({ rows, cols, cells: nextCells });
  };

  const toggleActiveBold = () => {
    const nextCells = {
      ...cells,
      [activeCell]: {
        raw: activeCellObj.raw || '',
        bold: !activeCellObj.bold,
      },
    };
    onChangeSheet({ rows, cols, cells: nextCells });
  };

  const addRows = () => {
    onChangeSheet({ rows: rows + 5, cols, cells });
  };

  const handleExportCsv = () => {
    const csv = sheetToCsv(cells, rows, cols);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(fileName || 'spreadsheet').replace(/\.(wsheet|csv)$/i, '')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Formula & Action Bar */}
      <div className="px-3 py-1.5 border-b border-[var(--border-subtle)] bg-black/10 flex items-center gap-2">
        <span className="px-2 py-1 rounded-md bg-black/25 border border-[var(--border-subtle)] font-mono text-[11px] font-semibold w-12 text-center text-[var(--accent)]">
          {activeCell}
        </span>
        <span className="font-mono italic text-[var(--text-secondary)]">fx</span>
        <input
          type="text"
          value={activeCellObj.raw || ''}
          onChange={(e) => setCellRaw(activeCell, e.target.value)}
          placeholder="Value or formula (=SUM(A1:A5), =AVG(B1:B4), =A1+B1)"
          className="flex-1 px-2.5 py-1 rounded-lg bg-black/25 border border-[var(--border-subtle)] font-mono text-xs focus:outline-none focus:border-[var(--accent)]"
        />

        <button
          type="button"
          onClick={toggleActiveBold}
          className={`p-1.5 rounded-lg border transition ${
            activeCellObj.bold
              ? 'border-[var(--accent)] bg-[var(--accent)]/20 text-[var(--accent)]'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
          }`}
          title="Bold Cell"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={addRows}
          className="flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[11px]"
        >
          <Plus className="w-3 h-3" /> 5 Rows
        </button>

        <button
          type="button"
          onClick={handleExportCsv}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] text-[11px]"
        >
          <Download className="w-3 h-3 text-emerald-400" />
          <span className="hidden sm:inline">CSV</span>
        </button>
      </div>

      {/* Spreadsheet Grid */}
      <div className="flex-1 overflow-auto bg-black/15">
        <table className="border-collapse table-fixed text-xs select-none">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-20 w-10 h-7 bg-slate-900/95 border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-secondary)]" />
              {Array.from({ length: cols }).map((_, c) => (
                <th
                  key={c}
                  className="sticky top-0 z-10 w-28 h-7 bg-slate-900/90 border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-secondary)] font-semibold"
                >
                  {colIndexToLetter(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, r) => (
              <tr key={r}>
                <td className="sticky left-0 z-10 h-7 bg-slate-900/90 border border-[var(--border-subtle)] text-center text-[10px] font-mono text-[var(--text-secondary)]">
                  {r + 1}
                </td>
                {Array.from({ length: cols }).map((__, c) => {
                  const cellId = `${colIndexToLetter(c)}${r + 1}`;
                  const cell = cells[cellId];
                  const isActive = activeCell === cellId;
                  const isEditing = editingCell === cellId;
                  const displayVal = isEditing
                    ? cell?.raw ?? ''
                    : evaluateCellDisplay(cellId, cells);

                  return (
                    <td
                      key={cellId}
                      onClick={() => {
                        setActiveCell(cellId);
                        if (editingCell && editingCell !== cellId) {
                          setEditingCell(null);
                        }
                      }}
                      onDoubleClick={() => {
                        setActiveCell(cellId);
                        setEditingCell(cellId);
                      }}
                      className={`h-7 px-2 border border-[var(--border-subtle)] truncate cursor-cell ${
                        isActive ? 'ring-2 ring-inset ring-[var(--accent)] bg-[var(--accent)]/10' : ''
                      } ${cell?.bold ? 'font-bold' : ''}`}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={cell?.raw ?? ''}
                          onChange={(e) => setCellRaw(cellId, e.target.value)}
                          onBlur={() => setEditingCell(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === 'Escape') {
                              setEditingCell(null);
                            }
                          }}
                          className="w-full h-full bg-transparent focus:outline-none font-mono text-xs select-text"
                        />
                      ) : (
                        <span className="block truncate">{displayVal}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
