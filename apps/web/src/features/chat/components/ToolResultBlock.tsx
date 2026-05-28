"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

export function ToolResultBlock({ name, result }: { name: string; result: unknown }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mr-4 rounded-lg border border-zinc-800 bg-zinc-900/80 text-xs">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-3 py-2 text-zinc-400"
      >
        <span>Tool: {name}</span>
        <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <pre className="max-h-40 overflow-auto border-t border-zinc-800 p-2 text-zinc-500 whitespace-pre-wrap">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}
