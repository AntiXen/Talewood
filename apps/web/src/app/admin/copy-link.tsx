"use client";

import { useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <code className="min-w-0 truncate rounded-lg bg-paper px-2.5 py-1.5 caption-2 text-ink">{url}</code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          } catch {
            /* clipboard blocked: the link is visible to select by hand */
          }
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 button-sm text-ink hover:bg-sage-soft"
      >
        {copied ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}
        {copied ? "Copied" : "Copy link"}
      </button>
    </>
  );
}
