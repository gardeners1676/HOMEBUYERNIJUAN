"use client";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/** Submit button that shows progress while saving and a short "saved" confirmation after. */
export default function SaveButton({ children, className, style, done = "✓ Na-save" }:
  { children: React.ReactNode; className?: string; style?: React.CSSProperties; done?: string }) {
  const { pending } = useFormStatus();
  const was = useRef(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (was.current && !pending) {
      setSaved(true);
      const t = setTimeout(() => setSaved(false), 2500);
      was.current = false;
      return () => clearTimeout(t);
    }
    if (pending) was.current = true;
  }, [pending]);
  return (
    <button type="submit" className={`${className ?? ""}${saved ? " saved" : ""}`} style={style} disabled={pending} aria-live="polite">
      {pending ? "Sine-save…" : saved ? done : children}
    </button>
  );
}
