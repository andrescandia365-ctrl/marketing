// What goes with a story: the direction log, and its callbacks, checklist and [VERIFY] list.
import type { Story } from "../../shared/schema.ts";
import { formatElapsed, type LogEntry } from "../lib/markdown.ts";

export function DirectionLog({ log }: { log: LogEntry[] }) {
  return (
    <div className="space-y-2 rounded-xl border border-line bg-white p-4">
      <p className="text-sm font-semibold">Registro de dirección</p>
      {log.length === 0 && (
        <p className="text-xs text-muted">Tus notas y lo que subís queda anotado acá y se exporta con el guion.</p>
      )}
      <ul className="max-h-64 space-y-2 overflow-y-auto">
        {log.map((e, i) => (
          <li key={i} className="text-xs">
            <span className="font-mono text-muted">
              {formatElapsed(e.at)}
              {e.shot === undefined ? "" : ` · toma ${e.shot + 1}`}
            </span>{" "}
            {e.text}
            {e.outcome && <span className="block text-muted">→ {e.outcome}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StoryNotes({ story }: { story: Story }) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-white p-4">
        <p className="text-sm font-semibold">Callbacks</p>
        <ul className="mt-1 space-y-1 text-sm text-muted">
          {story.callbacks.map((c, i) => (
            <li key={i}>
              {c.planted} → {c.payoff}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl border border-line bg-white p-4">
        <p className="text-sm font-semibold">Checklist</p>
        <ul className="mt-2 space-y-2">
          {story.checklist.map((c) => (
            <li key={c.item} className="flex gap-2 text-sm">
              <span className={`mt-0.5 font-bold ${c.pass ? "text-good" : "text-neg"}`}>{c.pass ? "✓" : "✗"}</span>
              <span>
                <span className="font-medium">{c.item}</span>
                <span className="block text-xs text-muted">{c.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {story.verify.length > 0 && (
        <div className="rounded-xl border border-neg/30 bg-neg-soft p-4">
          <p className="text-sm font-semibold text-neg">Verificar antes de publicar</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {story.verify.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
