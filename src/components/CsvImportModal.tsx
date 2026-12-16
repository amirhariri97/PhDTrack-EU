import { useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { PositionInput } from '../types/phd';
import {
  ColumnMapping,
  MAPPABLE_FIELDS,
  ParsedCsv,
  autoMapColumns,
  buildParsedCsv,
  mapRowsToPositions,
  parseCsvText,
} from '../lib/csv';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (positions: PositionInput[]) => Promise<void>;
}

export function CsvImportModal({
  isOpen,
  onClose,
  onImport,
}: CsvImportModalProps) {
  const [step, setStep] = useState<'upload' | 'map' | 'done'>('upload');
  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [importedCount, setImportedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setStep('upload');
    setParsed(null);
    setMapping({});
    setError(null);
    onClose();
  };

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const result = parseCsvText(text);
      if (result.headers.length === 0 || result.rows.length === 0) {
        setError('Could not find any rows or headers in this CSV file.');
        return;
      }
      setParsed(result);
      setMapping(autoMapColumns(result.headers));
      setStep('map');
    } catch {
      setError('Failed to read CSV file.');
    }
  };

  const handleHeaderRowChange = (newIndex: number) => {
    if (!parsed) return;
    const rebuilt = buildParsedCsv(parsed.rawRows, newIndex);
    setParsed(rebuilt);
    setMapping(autoMapColumns(rebuilt.headers));
    setError(null);
  };

  const getSampleForColumn = (header: string): string => {
    if (!parsed) return '';
    for (const row of parsed.rows.slice(0, 5)) {
      const val = (row[header] ?? '').trim();
      if (val) {
        return val.length > 28 ? `${val.slice(0, 28)}…` : val;
      }
    }
    return '';
  };

  const handleConfirmImport = async () => {
    if (!parsed) return;
    if (!mapping.title && !mapping.university) {
      setError('Please map at least Position Title or University.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { valid, skipped } = mapRowsToPositions(parsed.rows, mapping);
      await onImport(valid);
      setImportedCount(valid.length);
      setSkippedCount(skipped);
      setStep('done');
    } catch {
      setError('An error occurred while importing positions.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <FileSpreadsheet size={17} className="text-indigo-500" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Import from Google Sheets CSV
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          {step === 'upload' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                In Google Sheets, go to{' '}
                <strong className="text-zinc-700 dark:text-zinc-200">
                  File → Download → Comma Separated Values (.csv)
                </strong>
                , then select the file below.
              </p>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 px-6 py-12 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-zinc-700 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/20">
                <Upload size={24} className="mb-2 text-zinc-400" />
                <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Choose a .csv file
                </span>
                <span className="mt-1 text-xs text-zinc-400">
                  Headers are auto-detected (even if your sheet has a title banner row)
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                />
              </label>
            </div>
          )}

          {step === 'map' && parsed && (
            <div className="space-y-5">
              {/* Header row selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                <div className="text-xs text-zinc-600 dark:text-zinc-300">
                  Found <strong className="text-zinc-900 dark:text-zinc-100">{parsed.rows.length}</strong> data rows and{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">{parsed.headers.length}</strong> columns.
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Header row:
                  </label>
                  <select
                    value={parsed.headerRowIndex}
                    onChange={(e) =>
                      handleHeaderRowChange(Number(e.target.value))
                    }
                    className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                  >
                    {parsed.rawRows.slice(0, 10).map((rawRow, idx) => {
                      const snippet = rawRow
                        .map((c) => c.trim())
                        .filter(Boolean)
                        .slice(0, 4)
                        .join(' | ');
                      return (
                        <option key={idx} value={idx}>
                          Row {idx + 1}: {snippet.slice(0, 45) || '(empty)'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {MAPPABLE_FIELDS.map((field) => (
                  <div key={field.key} className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {field.label}
                      {field.required && (
                        <span className="ml-0.5 text-rose-500">*</span>
                      )}
                    </label>
                    <select
                      value={mapping[field.key] ?? ''}
                      onChange={(e) =>
                        setMapping((prev) => ({
                          ...prev,
                          [field.key]: e.target.value || undefined,
                        }))
                      }
                      className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      <option value="">— Ignore —</option>
                      {parsed.headers.map((h) => {
                        const sample = getSampleForColumn(h);
                        return (
                          <option key={h} value={h}>
                            {sample ? `${h} (e.g. "${sample}")` : h}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ))}
              </div>

              {/* Preview first 3 rows across all columns */}
              <div className="space-y-1.5">
                <h4 className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                  Preview (first 3 data rows)
                </h4>
                <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-zinc-50 dark:bg-zinc-900">
                      <tr>
                        {parsed.headers.map((h) => (
                          <th
                            key={h}
                            className="whitespace-nowrap px-2.5 py-1.5 font-medium text-zinc-500"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {parsed.rows.slice(0, 3).map((row, idx) => (
                        <tr key={idx}>
                          {parsed.headers.map((h) => (
                            <td
                              key={h}
                              className="max-w-[160px] truncate px-2.5 py-1.5 text-zinc-700 dark:text-zinc-300"
                            >
                              {row[h]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === 'done' && (
            <div className="flex flex-col items-center py-8 text-center">
              <CheckCircle2 size={36} className="mb-3 text-emerald-500" />
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Imported {importedCount} positions
              </h3>
              {skippedCount > 0 && (
                <p className="mt-1 text-xs text-zinc-500">
                  {skippedCount} row(s) without a title or university were skipped.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          {step === 'upload' && (
            <button
              type="button"
              onClick={resetAndClose}
              className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
            >
              Cancel
            </button>
          )}
          {step === 'map' && (
            <>
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmImport()}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? 'Importing...' : `Import ${parsed?.rows.length ?? 0} Rows`}
              </button>
            </>
          )}
          {step === 'done' && (
            <button
              type="button"
              onClick={resetAndClose}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
