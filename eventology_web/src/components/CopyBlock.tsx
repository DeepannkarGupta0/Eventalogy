"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyBlockProps {
  label: string;
  code: string;
  meta?: string;
}

export function CopyBlock({ label, code, meta }: CopyBlockProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable; ignore gracefully
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-hairline bg-midnight">
      <div className="flex items-center justify-between border-b border-hairline bg-surface-2/60 px-4 py-2.5">
        <div className="flex items-center gap-3 overflow-hidden">
          <span className="text-xs font-medium text-text-primary">{label}</span>
          {meta ? (
            <span className="truncate font-mono text-[11px] text-text-secondary">
              {meta}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-hairline bg-surface px-2.5 py-1 text-xs font-medium text-text-primary transition-colors duration-150 ease-editorial hover:border-hairline-strong"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy
                className="h-3.5 w-3.5 text-text-secondary"
                aria-hidden="true"
              />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-text-primary">
        <code>{code}</code>
      </pre>
    </div>
  );
}
