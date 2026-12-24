"use client";

import { useMemo, useRef } from "react";
import { BDS_COLORS, tokenizeBds } from "@/lib/bds-highlight";

/**
 * BDFD sozdizimi renkleriyle yazan kod duzenleme alani.
 * Saydam textarea + altinda renkli <pre> katmani; kaydirma senkronize edilir.
 */
export function HighlightedCodeEditor({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const preRef = useRef<HTMLPreElement>(null);
  const tokens = useMemo(() => tokenizeBds(value), [value]);

  return (
    <div className="relative h-56 resize-y overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest focus-within:border-primary">
      <pre
        ref={preRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre p-4 font-mono text-[13px] leading-6"
      >
        <code>
          {tokens.map((tok, i) => (
            <span
              key={i}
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
          {" "}
        </code>
      </pre>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          const pre = preRef.current;
          if (pre) {
            pre.scrollTop = event.currentTarget.scrollTop;
            pre.scrollLeft = event.currentTarget.scrollLeft;
          }
        }}
        placeholder={placeholder}
        spellCheck={false}
        wrap="off"
        aria-label={ariaLabel}
        className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-4 font-mono text-[13px] leading-6 text-transparent caret-primary outline-none placeholder:text-on-surface-variant/40 selection:bg-primary/30"
      />
    </div>
  );
}
