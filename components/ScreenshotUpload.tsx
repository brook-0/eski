"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Upload, Image as ImageIcon, X, ShieldCheck, AlertCircle } from "lucide-react";
import { validateImageFile } from "@/lib/validation";

type Props = {
  file: File | null;
  onFileChange: (file: File | null) => void;
  disabled?: boolean;
};

export function ScreenshotUpload({ file, onFileChange, disabled = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFile = useCallback(
    (candidate: File | null | undefined) => {
      if (!candidate) return;
      const v = validateImageFile(candidate);
      if (!v.ok) {
        setError(v.message);
        onFileChange(null);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      setError(null);
      onFileChange(candidate);
    },
    [onFileChange]
  );

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const dropped = e.dataTransfer.files?.[0];
    handleFile(dropped);
  };

  const remove = () => {
    onFileChange(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="sr-only"
        id="eski-screenshot-input"
        disabled={disabled}
        onChange={(e) => handleFile(e.target.files?.[0])}
        aria-label="Choose a receipt screenshot"
      />

      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragging(false);
          }}
          onDrop={onDrop}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if (!disabled && (e.key === "Enter" || e.key === " ")) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-label="Drag and drop your receipt screenshot or browse files"
          className={`flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-8 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
            dragging
              ? "border-emerald-600 bg-emerald-50/70"
              : "border-slate-200 bg-slate-50/50 hover:border-emerald-400 hover:bg-emerald-50/30"
          } ${disabled ? "pointer-events-none opacity-60" : ""}`}
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200">
            <Upload className="h-6 w-6" />
          </div>
          <p className="mt-4 text-base font-semibold text-slate-900">
            Drag and drop your receipt screenshot
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            or <span className="font-medium text-emerald-700 underline underline-offset-2">browse files</span> from your device
          </p>
          <p className="mt-5 text-xs text-slate-500">
            JPG, PNG or WebP &middot; Maximum 3.5 MB
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center">
          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Selected receipt preview" className="h-full w-full object-contain" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <ImageIcon className="h-4 w-4 shrink-0 text-emerald-700" />
              <span className="truncate">{file.name}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {(file.size / 1024 / 1024).toFixed(2)} MB &middot; Ready to verify
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Replace image
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={remove}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <p>Your screenshot is sent to our verification provider to check the receipt.</p>
      </div>
    </div>
  );
}
