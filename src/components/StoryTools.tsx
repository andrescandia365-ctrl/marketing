// Two ways to check a story before the storyboard (idea 79):
// - "Mapa de la pieza": the lines on a time line at the speaking pace, colored by beat, with the hook, loops, callbacks,
//   runner, Turn, bridges and Button where they happen, and the "baches" (shared/storyMap.ts).
// - "Lectura de mesa": the story read aloud with the computer's voices, one per character, line by line, measuring
//   how long each one takes (shared/tableRead.ts, src/lib/speech.ts). Free; nothing is recorded.
import { useEffect, useRef, useState } from "react";
import type { Story } from "../../shared/schema.ts";
import { STORY_QUIET } from "../../shared/floorPace.ts";
import { isFloor } from "../../shared/funnel.ts";
import { GAP_SECONDS, storyMap } from "../../shared/storyMap.ts";
import { castVoices, readVerdict } from "../../shared/tableRead.ts";
import { spanishVoices } from "../../shared/speech.ts";
import { formatTime, spokenSeconds } from "../../shared/template.ts";
import { listVoices, onVoicesChanged, speakLine, speechSupported, stopSpeaking } from "../lib/speech.ts";
import { Button } from "./ui.tsx";

const BEAT_BG: Record<string, string> = { negative: "bg-neg/70", touching: "bg-touch/70", good: "bg-good/70" };
const MARK_TEXT: Record<string, string> = {
  gancho: "text-ink",
  puente: "text-muted",
  escala: "text-neg",
  abre: "text-neg",
  cierra: "text-good",
  callback: "text-touch",
  corredor: "text-touch",
  giro: "text-touch",
  boton: "text-ink",
};

export function StoryMapView({ story, floor }: { story: Story; floor?: string | null }) {
  const gap = isFloor(floor) ? STORY_QUIET[floor] : GAP_SECONDS;
  const map = storyMap(story, gap);
  const names = Object.fromEntries(story.characters.map((c) => [c.id, c.name]));
  if (!map.rows.length) return null;
  const pct = (s: number) => `${(s / map.total) * 100}%`;
  return (
    <details className="rounded-xl border border-line bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold">
        Mapa de la pieza · {formatTime(map.total)} · {map.gaps.length ? `${map.gaps.length} ${map.gaps.length === 1 ? "bache" : "baches"}` : "sin baches"}
      </summary>
      <p className="mt-2 text-xs text-muted">
        Al ritmo de lectura (2,5 palabras por segundo). Un bache es un tramo de más de {gap} s sin nada nuevo: ni una pregunta que se abre o se
        cierra, ni un escalón de la escalada, ni un callback, ni el corredor, ni un giro. Ahí la gente se va; afilá una línea o pedí una nota.
      </p>
      <div className="relative mt-3 h-6 overflow-hidden rounded bg-paper" aria-label="Línea de tiempo">
        {map.rows.map((r, i) => (
          <span
            key={i}
            title={`${formatTime(r.start)} ${names[r.speaker] ?? r.speaker}: ${r.text}`}
            className={`absolute top-0 h-full border-r border-white ${BEAT_BG[r.beat] ?? "bg-muted"}`}
            style={{ left: pct(r.start), width: pct(r.end - r.start) }}
          />
        ))}
        {map.gaps.map((g, i) => (
          <span key={`g${i}`} className="absolute top-0 h-full border-2 border-dashed border-ink" style={{ left: pct(g.from), width: pct(g.to - g.from) }} title="Bache" />
        ))}
      </div>
      <ol className="mt-3 space-y-1 text-xs">
        {map.rows.map((r, i) => {
          const gap = map.gaps.find((g) => g.afterRow === i);
          return (
            <li key={i}>
              <span className="font-mono text-muted">{formatTime(r.start)}</span> <b>{names[r.speaker] ?? r.speaker}:</b> {r.text}
              {r.marks.map((m, k) => (
                <span key={k} className={`ml-1.5 font-semibold ${MARK_TEXT[m.kind]}`}>
                  · {m.label}
                </span>
              ))}
              {gap && (
                <p className="my-1 rounded border border-dashed border-ink px-2 py-0.5 font-semibold">
                  Bache de {Math.round(gap.to - gap.from)} s ({formatTime(gap.from)}–{formatTime(gap.to)}): nada nuevo se abre ni se cierra.
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {map.unplaced.length > 0 && <p className="mt-2 text-xs text-muted">Sin ubicar (no citan palabras de una línea): {map.unplaced.join(" · ")}</p>}
    </details>
  );
}

type Row = { topic: number; line: number; speaker: string; text: string };

export function TableRead({ story, target }: { story: Story; target: { min: number; max: number } }) {
  const rows: Row[] = story.topics.flatMap((t, ti) => t.lines.map((l, li) => ({ topic: ti, line: li, speaker: l.speaker, text: l.text })));
  const names = Object.fromEntries(story.characters.map((c) => [c.id, c.name]));
  const [voices, setVoices] = useState(() => spanishVoices(listVoices()));
  const [at, setAt] = useState<number | null>(null);
  const [took, setTook] = useState<Record<number, number>>({});
  const stopped = useRef(false);

  useEffect(() => {
    const off = onVoicesChanged(() => setVoices(spanishVoices(listVoices())));
    return () => {
      off();
      stopped.current = true;
      stopSpeaking();
    };
  }, []);

  if (!speechSupported() || !rows.length) return null;
  const cast = castVoices(
    rows.map((r) => r.speaker),
    voices,
  );

  function readFrom(i: number) {
    if (i >= rows.length || stopped.current) {
      setAt(null);
      return;
    }
    setAt(i);
    const who = cast[rows[i].speaker];
    let began = 0;
    speakLine(rows[i].text, {
      voice: who.voice,
      pitch: who.pitch,
      rate: 1,
      onStart: () => {
        began = performance.now();
      },
      onEnd: (wasStopped) => {
        if (began && !wasStopped) setTook((t) => ({ ...t, [i]: (performance.now() - began) / 1000 }));
        if (wasStopped || stopped.current) {
          setAt(null);
          return;
        }
        readFrom(i + 1);
      },
    });
  }

  const measured = Object.values(took);
  const readTotal = measured.reduce((a, b) => a + b, 0);
  const estimated = rows.reduce((n, r) => n + spokenSeconds(r.text), 0);
  const verdict = measured.length === rows.length ? readVerdict(readTotal, target) : null;

  return (
    <details className="rounded-xl border border-line bg-white p-4">
      <summary className="cursor-pointer text-sm font-semibold">Lectura de mesa</summary>
      <p className="mt-2 text-xs text-muted">
        La compu lee la historia, con una voz por personaje, y mide cuánto tarda cada línea. La voz de la compu tiene su propio ritmo: tomalo como
        referencia para ver qué línea se hace larga, no como el tiempo final. Gratis; no se graba nada.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {at === null ? (
          <Button
            className="px-3 py-1 text-xs"
            onClick={() => {
              stopped.current = false;
              setTook({});
              readFrom(0);
            }}
          >
            Leer la historia
          </Button>
        ) : (
          <Button
            variant="secondary"
            className="px-3 py-1 text-xs"
            onClick={() => {
              stopped.current = true;
              stopSpeaking();
              setAt(null);
            }}
          >
            Parar
          </Button>
        )}
        <span className="text-xs text-muted">
          Estimado: {formatTime(estimated)} · leído: {measured.length ? formatTime(readTotal) : "—"} · la pieza pide {formatTime(target.min)}–{formatTime(target.max)}
          {verdict && <b className={verdict === "justa" ? "text-good" : "text-neg"}> · {verdict === "justa" ? "entra" : verdict === "corta" ? "queda corta" : "se pasa"}</b>}
        </span>
      </div>
      <ol className="mt-2 space-y-1 text-xs">
        {rows.map((r, i) => {
          const est = spokenSeconds(r.text);
          const real = took[i];
          const slow = real !== undefined && real > est * 1.4 && real - est > 1;
          return (
            <li key={i} className={`flex gap-2 rounded px-1 ${at === i ? "bg-touch-soft" : ""}`}>
              <button type="button" className="text-muted underline" title="Leer desde acá" onClick={() => ((stopped.current = false), readFrom(i))}>
                ▶
              </button>
              <span className="min-w-0 flex-1">
                <b>{names[r.speaker] ?? r.speaker}</b> <span className="text-muted">({cast[r.speaker]?.voice || "voz del navegador"})</span>: {r.text}
              </span>
              <span className={`shrink-0 font-mono ${slow ? "font-semibold text-neg" : "text-muted"}`} title={slow ? "Esta línea tarda bastante más de lo estimado: ¿se puede decir más corta?" : undefined}>
                {est.toFixed(1)} s{real !== undefined ? ` → ${real.toFixed(1)} s` : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
