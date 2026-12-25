// What the Hooks tab and the Meats / CTAs tabs share: how many to write (kept while another tab is open) and the row
// with "Que lo digan los personajes" and "Hacer en motion graphics".
import { useEffect, useState, type ReactNode } from "react";
import { rememberCount, rememberedCount, takePreset } from "../../lib/handoffWalk.ts";
import { Button } from "../ui.tsx";

// `preset`: the count "Generar tanda" asked for, taken once.
export function useCount(key: string, preset: number | undefined, fallback: number, max = Infinity): [number, (n: number) => void] {
  const [count, setCountState] = useState(() => rememberedCount(key, preset ?? fallback));
  const setCount = (n: number) => {
    setCountState(n);
    rememberCount(key, n);
  };
  useEffect(() => {
    if (takePreset(key, preset)) setCount(Math.min(max, preset!));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, max, key]);
  return [count, setCount];
}

export function MoreActions({ extra, onMotionBatch, busy, motionBusy }: { extra?: ReactNode; onMotionBatch?: () => void; busy: boolean; motionBusy: boolean }) {
  if (!extra && !onMotionBatch) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {extra}
      {onMotionBatch && (
        <Button variant="secondary" className="px-2 py-1 text-xs" onClick={onMotionBatch} disabled={busy || motionBusy}>
          {motionBusy ? "Armando…" : "Hacer en motion graphics"}
        </Button>
      )}
    </div>
  );
}
