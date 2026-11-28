"use client";

import { useRef } from "react";
import SignatureCanvas from "react-signature-canvas";

const EXPORT_WIDTH = 600;

/** Captures a signature and reports it as a compact PNG data URL, or null when cleared. */
export function SignaturePad({ onChange, disabled }: { onChange: (dataUrl: string | null) => void; disabled?: boolean }) {
  const ref = useRef<SignatureCanvas | null>(null);

  function exportSignature() {
    const pad = ref.current;
    if (!pad || pad.isEmpty()) return onChange(null);
    const source = pad.getCanvas();
    const scale = Math.min(1, EXPORT_WIDTH / source.width);
    const output = document.createElement("canvas");
    output.width = Math.round(source.width * scale);
    output.height = Math.round(source.height * scale);
    output.getContext("2d")?.drawImage(source, 0, 0, output.width, output.height);
    onChange(output.toDataURL("image/png"));
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-lg border border-line-strong bg-surface">
        <SignatureCanvas
          ref={ref}
          penColor="#111827"
          onEnd={exportSignature}
          canvasProps={{ className: `block h-40 w-full touch-none ${disabled ? "pointer-events-none opacity-60" : ""}`, "aria-label": "Signature area" }}
        />
        <span className="pointer-events-none absolute inset-x-4 bottom-8 border-t border-dashed border-line-strong" aria-hidden />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-xs text-fg-3">
        <span>Sign above the line</span>
        <button
          type="button"
          className="rounded px-1.5 py-0.5 text-fg-2 hover:bg-raised hover:text-fg"
          onClick={() => {
            ref.current?.clear();
            onChange(null);
          }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}
