"use client";

import { useEffect, useRef, useState } from "react";

// DataMatrix rendering uses bwip-js, a maintained barcode library.
// The GS1 string is rendered without parentheses for the barcode itself,
// and the human-readable string is shown below it, one application
// identifier per line, so no AI ever splits mid-token across a line break.
export default function DataMatrix({ text, label }: { text: string; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const lines = text.match(/\(\d{2}\)[^(]+/g) || [text];

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bwipjs = (await import("bwip-js")).default;
        const plain = text.replace(/[()]/g, "");
        if (canvasRef.current && !cancelled) {
          bwipjs.toCanvas(canvasRef.current, {
            bcid: "datamatrix",
            text: plain,
            scale: 3,
            includetext: false,
          });
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [text]);

  if (failed) {
    return (
      <div className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-3 text-center">
        <p className="font-mono text-[10.5px] leading-relaxed break-all">
          {lines.map((l) => (
            <span key={l} className="block">{l}</span>
          ))}
        </p>
        <p className="mt-1 text-xs text-[var(--muted)]">{label}, barcode preview unavailable, use the text above</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-3 text-center">
      <div className="relative inline-block overflow-hidden rounded-md bg-white p-2">
        <canvas ref={canvasRef} className="mx-auto block w-[120px] max-w-full" style={{ height: "auto" }} aria-label={`DataMatrix code for ${label}`} />
        <span aria-hidden="true" className="animate-scan pointer-events-none absolute left-2 right-2 top-[6%] h-0.5 bg-[var(--lime)] opacity-0" />
      </div>
      <p className="mt-2 font-mono text-[10.5px] leading-relaxed break-all text-[var(--foreground)]">
        {lines.map((l) => (
          <span key={l} className="block">{l}</span>
        ))}
      </p>
      <p className="text-xs text-[var(--muted)]">{label}</p>
    </div>
  );
}
