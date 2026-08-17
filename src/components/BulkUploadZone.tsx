import { useCallback, useRef, useState } from 'react';
import { UploadCloud, X, FileText, FileCheck2, Plus } from 'lucide-react';

interface BulkUploadZoneProps {
  files: File[];
  onFilesSelected: (files: File[]) => void;
  onFileRemove: (index: number) => void;
  onClear: () => void;
  disabled?: boolean;
}

export function BulkUploadZone({ files, onFilesSelected, onFileRemove, onClear, disabled }: BulkUploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (disabled) return;
      const dropped = Array.from(e.dataTransfer.files || []).filter((f) =>
        /\.(pdf|txt)$/i.test(f.name),
      );
      if (dropped.length) onFilesSelected([...files, ...dropped]);
    },
    [onFilesSelected, files, disabled],
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []).filter((f) =>
      /\.(pdf|txt)$/i.test(f.name),
    );
    if (selected.length) onFilesSelected([...files, ...selected]);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-slate-300">Resume Files ({files.length})</label>
        {files.length > 0 && !disabled && (
          <button onClick={onClear} className="text-xs text-slate-500 transition-colors hover:text-red-400">
            Clear all
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.txt"
        multiple
        onChange={handleChange}
        disabled={disabled}
        className="hidden"
      />
      <div
        onClick={() => !disabled && inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setIsDragging(true); }}
        onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
        className={`group relative cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-300 ${
          isDragging
            ? 'border-sky-400 bg-sky-500/10 scale-[1.01]'
            : 'border-slate-700 bg-slate-900/40 hover:border-slate-600 hover:bg-slate-800/40'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/20 to-blue-600/20 ring-1 ring-sky-500/30 transition-transform duration-300 group-hover:scale-110">
          <UploadCloud className="h-7 w-7 text-sky-400" />
        </div>
        <p className="font-semibold text-slate-200">
          {isDragging ? 'Drop files here' : 'Drag & drop resumes'}
        </p>
        <p className="mt-1 text-sm text-slate-500">or click to browse — PDF or TXT, multiple files OK</p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {files.map((file, i) => (
            <div
              key={`${file.name}-${i}`}
              className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 animate-fade-up"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 ring-1 ring-emerald-500/20">
                <FileCheck2 className="h-5 w-5 text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium text-slate-200">{file.name}</p>
                <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
              {!disabled && (
                <button
                  onClick={(e) => { e.stopPropagation(); onFileRemove(i); }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && !disabled && (
        <button
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/40 py-2.5 text-sm text-slate-400 transition-colors hover:border-sky-500/40 hover:text-sky-400"
        >
          <Plus className="h-4 w-4" />
          Add more files
        </button>
      )}

      <div className="flex items-center gap-2 text-xs text-slate-600">
        <FileText className="h-3.5 w-3.5" />
        <span>Supports text-based PDF and plain text files</span>
      </div>
    </div>
  );
}
