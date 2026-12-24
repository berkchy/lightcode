"use client";

import { useEffect, useRef, useState } from "react";
import { MaterialIcon, MATERIAL_PATHS } from "@/components/MaterialIcon";
import { cn } from "@/lib/utils";

export function CopyButton({
  text,
  label,
  className,
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest transition hover:bg-surface-container-high",
        copied ? "text-primary" : "text-on-surface-variant",
        className,
      )}
    >
      <MaterialIcon
        path={copied ? MATERIAL_PATHS.check : MATERIAL_PATHS.copy}
        className="h-4 w-4"
      />
    </button>
  );
}
