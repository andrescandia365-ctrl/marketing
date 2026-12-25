// "Ritmo de Descubrir": what the app measured against the funnel floor's own pace (shared/floorPace.ts), in a story, a
// storyboard or an explainer. A notice: it never blocks. "Pasar a la nota" puts it in the director's note, so the next
// round fixes it.
import { paceAsNote, type PaceNote } from "../../shared/floorPace.ts";
import { FLOOR_INFO, isFloor } from "../../shared/funnel.ts";

type Props = {
  floor?: string | null;
  notes: PaceNote[];
  onNote: (text: string) => void;
  // Explainers: opens the preview at that second.
  onAt?: (seconds: number) => void;
};

export function PaceNotes({ floor, notes, onNote, onAt }: Props) {
  if (!isFloor(floor)) return null;
  const { label, tone, pace } = FLOOR_INFO[floor];
  return (
    <section aria-label={`Ritmo de ${label}`} className="rounded-xl border border-line bg-white p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold" title={`${tone} ${pace}`}>
          {notes.length ? `Ritmo de ${label}: ${notes.length === 1 ? "un aviso" : `${notes.length} avisos`}` : <span className="text-good">✓ Va al ritmo de {label}.</span>}
          {notes.length > 0 && <span className="font-normal text-muted"> · no frena nada</span>}
        </p>
        {notes.length > 0 && (
          <button type="button" className="text-xs font-semibold text-muted underline hover:text-ink" title="Lo suma a la nota del director, para que lo arregle la próxima ronda" onClick={() => onNote(paceAsNote(notes, floor))}>
            Pasar a la nota
          </button>
        )}
      </div>
      {notes.length > 0 && (
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {notes.map((n) => (
            <li key={n.id}>
              {onAt && n.at !== undefined ? (
                <button type="button" className="text-left align-top hover:underline" title="Ir a ese segundo" onClick={() => onAt(n.at!)}>
                  {n.text}
                </button>
              ) : (
                n.text
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
