"use client";

import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";
import {
  BDS_COLORS,
  tokenizeBds,
  type BdsToken,
} from "@/lib/bds-highlight";

export interface ViewerFile {
  id: string;
  filename: string;
  content: string;
}

export function CodeViewer({ files }: { files: ViewerFile[] }) {
  const [selected, setSelected] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = files[selected] ?? files[0];
  const tokenLines = useMemo<BdsToken[][]>(() => {
    const result: BdsToken[][] = [[]];
    if (!current) return result;
    const normalized = current.content.replace(/\r\n/g, "\n");
    for (const tok of tokenizeBds(normalized)) {
      const parts = tok.text.split("\n");
      parts.forEach((part, idx) => {
        if (idx > 0) result.push([]);
        if (part) result[result.length - 1].push({ text: part, kind: tok.kind });
      });
    }
    return result;
  }, [current]);

  if (!current) {
    return (
      <div className="rounded-3xl border border-outline-variant/50 bg-surface-container-low p-6 text-on-surface-variant">
        Bu postta dosya bulunmuyor.
      </div>
    );
  }

  async function copyCurrent() {
    try {
      await navigator.clipboard.writeText(current.content);
      setCopyError(false);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
      setCopied(false);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopyError(false), 3000);
    }
  }

  function downloadCurrent() {
    const blob = new Blob([current.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = current.filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-outline-variant/50 bg-surface-container-lowest">
      <div className="grid md:grid-cols-[280px_minmax(0,1fr)]">
        <div
          className="flex gap-2 overflow-x-auto border-b border-outline-variant/50 p-3 md:flex-col md:overflow-visible md:border-b-0 md:border-r"
          role="tablist"
          aria-label="Dosyalar"
        >
          {files.map((file, index) => (
            <button
              key={file.id}
              type="button"
              role="tab"
              aria-selected={index === selected}
              onClick={() => setSelected(index)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-left font-mono text-sm transition md:w-full md:rounded-2xl",
                index === selected
                  ? "bg-primary-container font-semibold text-on-primary-container"
                  : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
              )}
            >
              <MaterialIcon
                path={MATERIAL_PATHS.file}
                className="h-4 w-4 shrink-0"
              />
              <span className="truncate">{file.filename}</span>
            </button>
          ))}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant/50 bg-surface-container px-4 py-3">
            <span className="flex min-w-0 items-center gap-1.5 font-mono text-sm font-semibold">
              <MaterialIcon
                path={MATERIAL_PATHS.file}
                className="h-4 w-4 shrink-0"
              />
              <span className="truncate">{current.filename}</span>
            </span>
            <span className="text-xs text-on-surface-variant">
              {tokenLines.length} satır
            </span>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={copyCurrent}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-secondary-container px-4 text-sm font-semibold text-on-secondary-container transition hover:opacity-90"
              >
                <MaterialIcon path={MATERIAL_PATHS.copy} className="h-4 w-4" />
                Kopyala
              </button>
              <button
                type="button"
                onClick={downloadCurrent}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-outline px-4 text-sm font-semibold transition hover:bg-surface-container-high"
              >
                <MaterialIcon path={MATERIAL_PATHS.download} className="h-4 w-4" />
                .bds İndir
              </button>
            </div>
          </div>

          <div className="code-scroll max-h-[640px] overflow-auto py-3">
            <pre className="min-w-max font-mono text-[13px] leading-6">
              {tokenLines.map((lineTokens, index) => (
                <div key={index} className="flex hover:bg-white/5">
                  <span className="w-12 shrink-0 select-none pr-4 text-right text-on-surface-variant/50">
                    {index + 1}
                  </span>
                  <code className="whitespace-pre pr-6">
                    {lineTokens.length === 0
                      ? " "
                      : lineTokens.map((tok, ti) => (
                          <span
                            key={ti}
                            style={{
                              color: BDS_COLORS[tok.kind],
                              fontWeight:
                                tok.kind === "bracket" || tok.kind === "semicolon"
                                  ? 700
                                  : undefined,
                            }}
                          >
                            {tok.text}
                          </span>
                        ))}
                  </code>
                </div>
              ))}
            </pre>
          </div>
        </div>
      </div>

      {copied && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 animate-[page-in_220ms_ease-out_both] rounded-full bg-inverse-surface px-5 py-3 text-sm font-medium text-inverse-on-surface shadow-2xl md:bottom-8"
        >
          Kod panoya kopyalandı
        </div>
      )}
      {copyError && (
        <div
          role="alert"
          className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 animate-[page-in_220ms_ease-out_both] rounded-full bg-error-container px-5 py-3 text-sm font-medium text-on-error-container shadow-2xl md:bottom-8"
        >
          Kopyalama başarısız, kodu seçip elle kopyala
        </div>
      )}
    </section>
  );
}
