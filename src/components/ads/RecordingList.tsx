// "Lista para grabar": the hooks the person films with a camera, in order, each with its line and the file name the bulk
// upload reads (H12.mp4). It downloads as text, copies, or shows one hook at a time in big letters to read while
// recording ("Leer en pantalla grande": arrows or space to move, Esc to close).
import { useEffect, useState } from "react";
import type { AdsMedia, Hook } from "../../../shared/ads.ts";
import { recordingRows, recordingText, type RecordingRow } from "../../../shared/adsFilmed.ts";
import { copyText } from "../../lib/files.ts";
import { Button } from "../ui.tsx";

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Prompter({ rows, onClose }: { rows: RecordingRow[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const row = rows[Math.min(i, rows.length - 1)];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        setI((n) => Math.min(rows.length - 1, n + 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        setI((n) => Math.max(0, n - 1));
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [rows.length, onClose]);
  if (!row) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black p-6 text-white" role="dialog" aria-label="Leer en pantalla grande">
      <div className="flex flex-wrap items-center gap-3 text-sm text-white/70">
        <span className="font-mono">
          {i + 1} de {rows.length}
        </span>
        <span className="font-mono text-white">
          {row.id} · {row.seconds} s · archivo {row.file}
        </span>
        {row.done && <span className="text-emerald-300">ya grabado</span>}
        <button type="button" className="ml-auto rounded border border-white/40 px-3 py-1 font-semibold hover:border-white" onClick={onClose}>
          Cerrar (Esc)
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <p className="max-w-5xl text-4xl leading-tight font-semibold md:text-6xl">{row.line || "(sin texto)"}</p>
        {row.onScreen && <p className="text-lg text-white/60">En pantalla lo pone la app: {row.onScreen}</p>}
      </div>
      <div className="flex justify-center gap-3">
        <button type="button" className="rounded border border-white/40 px-4 py-2 font-semibold hover:border-white disabled:opacity-40" disabled={i === 0} onClick={() => setI(i - 1)}>
          ← Anterior
        </button>
        <button type="button" className="rounded border border-white/40 px-4 py-2 font-semibold hover:border-white disabled:opacity-40" disabled={i >= rows.length - 1} onClick={() => setI(i + 1)}>
          Siguiente →
        </button>
      </div>
    </div>
  );
}

export function RecordingList({ hooks, media, seriesName, seriesId }: { hooks: Hook[]; media: Record<string, AdsMedia | undefined>; seriesName: string; seriesId: string }) {
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState(false);
  const [prompter, setPrompter] = useState(false);
  const [copied, setCopied] = useState(false);
  const rows = recordingRows(hooks, media, missing);
  const all = recordingRows(hooks, media);
  const done = all.filter((r) => r.done).length;
  if (!all.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white p-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => setOpen(!open)}>
          {open ? "Ocultar la lista para grabar" : `Lista para grabar (${all.length})`}
        </Button>
        <span className="text-muted">
          Para grabar los hooks vos, con el celular: {done} de {all.length} ya grabados.
        </span>
      </div>
      {open && (
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={missing} onChange={(e) => setMissing(e.target.checked)} />
              Solo los que faltan
            </label>
            <Button className="px-2 py-1 text-xs" disabled={!rows.length} onClick={() => setPrompter(true)}>
              Leer en pantalla grande
            </Button>
            <Button variant="secondary" className="px-2 py-1 text-xs" disabled={!rows.length} onClick={() => download(recordingText(seriesName, rows), `lista-para-grabar-${seriesId}.txt`)}>
              Bajar .txt
            </Button>
            <Button
              variant="ghost"
              className="px-2 py-1 text-xs"
              disabled={!rows.length}
              onClick={async () => {
                await copyText(recordingText(seriesName, rows));
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "Copiado ✓" : "Copiar"}
            </Button>
          </div>
          <p className="text-muted">
            Celular en vertical, con la cámara del teléfono (sin filtros ni apps que agreguen su logo). Un archivo por hook con el nombre de la lista; al subirlos con «Subir clips en lote», prendé «Son grabaciones mías (sin IA)».
          </p>
          <ol className="max-h-72 space-y-1 overflow-y-auto">
            {rows.map((r) => (
              <li key={r.id} className="flex gap-2 rounded border border-line px-2 py-1">
                <span className={`font-mono ${r.done ? "text-good" : ""}`}>{r.done ? "✓" : "·"}</span>
                <span className="font-mono">{r.file}</span>
                <span className="text-muted">{r.seconds} s</span>
                <span className="min-w-0 flex-1">«{r.line || "(sin texto)"}»</span>
              </li>
            ))}
          </ol>
          {!rows.length && <p className="text-muted">No falta ninguno.</p>}
        </div>
      )}
      {prompter && rows.length > 0 && <Prompter rows={rows} onClose={() => setPrompter(false)} />}
    </div>
  );
}
