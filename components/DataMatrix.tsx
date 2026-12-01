"use client";

import { useEffect, useRef, useState } from "react";

// DataMatrix rendering uses bwip-js, a maintained barcode library.
// The GS1 string is rendered without parentheses for the barcode itself,
// and the human-readable string is shown below it.
export default function DataMatrix({ text, label }: { text: string; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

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
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
        <p className="font-mono text-xs break-all">{text}</p>
        <p className="mt-1 text-xs text-slate-500">{label}, barcode preview unavailable, use the text above</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-center">
      <canvas ref={canvasRef} className="mx-auto max-w-full" aria-label={`DataMatrix code for ${label}`} />
      <p className="mt-2 font-mono text-[11px] break-all text-slate-600">{text}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
