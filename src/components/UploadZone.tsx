import { useCallback, useRef, useState } from 'react';
import { FileText, UploadCloud, X, FileCheck2 } from 'lucide-react';

interface UploadZoneProps {
  file: File | null;
  onFileSelected: (file: File | null) => void;
  disabled?: boolean;
}

export function UploadZone({ file, onFileSelected, disabled }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (disabled) return;
      const droppedFile = e.dataTransfer.files?.[0];
      if (droppedFile) onFileSelected(droppedFile);
    },
    [onFileSelected, disabled],
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) onFileSelected(selected);
  };

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFileSelected(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      <label className="text-sm font-semibold text-slate-300">Resume File</label>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.txt"
        onChange={handleChange}
        disabled={disabled}
        className="hidden"
      />
      {!file ? (
        <div
          onClick={() => !disabled && inputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`group relative cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-300 ${
            isDragging
              ? 'border-sky-400 bg-sky-500/10 scale-[1.01]'
              : 'border-slate-700 bg-slate-900/40 hover:border-slate-600 hover:bg-slate-800/40'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/20 to-blue-600/20 ring-1 ring-sky-500/30 transition-transform duration-300 group-hover:scale-110">
            <UploadCloud className="h-8 w-8 text-sky-400" />
          </div>
          <p className="font-semibold text-slate-200">
            {isDragging ? 'Drop your file here' : 'Drag & drop your resume'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            or click to browse — PDF or TXT
          </p>
          <p className="mt-3 text-xs text-slate-600">
            Processed entirely in your browser. No upload to any server.
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900/60 p-4 animate-fade-up">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-green-600/20 ring-1 ring-emerald-500/30">
            <FileCheck2 className="h-6 w-6 text-emerald-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate font-medium text-slate-200">{file.name}</p>
            <p className="text-sm text-slate-500">
              {(file.size / 1024).toFixed(1)} KB · {file.type || 'Unknown type'}
            </p>
          </div>
          <button
            onClick={removeFile}
            disabled={disabled}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
      <div className="flex items-center gap-2 text-xs text-slate-600">
        <FileText className="h-3.5 w-3.5" />
        <span>Supports text-based PDF and plain text files</span>
      </div>
    </div>
  );
}
