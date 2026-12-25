// "Mesa de remates": under one line of the story, three sharper versions, each with its technique. «Usar» puts that
// version in the story (speaker, beat, emotion and direction stay); nothing changes until then. Without a key the
// button shows the sample and the same request goes to claude.ai by copy and paste.
import { useState } from "react";
import type { PromptOnly } from "../../shared/handoff.ts";
import { PUNCH_HINT, PUNCH_LABEL, type PunchOption } from "../../shared/punch.ts";
import { ClaudeHandoff } from "./ClaudeHandoff.tsx";
import { Button, Notice, Spinner } from "./ui.tsx";
import { message } from "../lib/text.ts";

type Props = {
  load: (reply?: string) => Promise<{ options: PunchOption[]; demo?: boolean }>;
  prompt?: (() => Promise<PromptOnly>) | null;
  onUse: (text: string) => void;
  onClose: () => void;
};

export function PunchPanel({ load, prompt, onUse, onClose }: Props) {
  const [options, setOptions] = useState<PunchOption[] | null>(null);
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask(reply?: string) {
    setBusy(true);
    setError("");
    try {
      const r = await load(reply);
      setOptions(r.options);
      setDemo(Boolean(r.demo));
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 space-y-2 rounded-lg border border-line bg-paper p-2 text-xs" aria-label="Mesa de remates">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Mesa de remates</span>
        <Button variant="secondary" className="px-2 py-0.5 text-xs" disabled={busy} onClick={() => void ask()}>
          {busy ? <Spinner /> : options ? "Otras tres" : prompt ? "Ver un ejemplo" : "Pedir tres versiones"}
        </Button>
        <button type="button" className="ml-auto text-muted underline" onClick={onClose}>
          Cerrar
        </button>
      </div>
      {prompt && <ClaudeHandoff title="Afilar esta línea" what="las tres versiones" disabled={busy} via={{ prompt, paste: (reply) => ask(reply) }} />}
      {demo && <p className="text-muted">Son ejemplos (no hay clave de IA): muestran la forma, no se usan así.</p>}
      {options?.length === 0 && <p className="text-muted">No vinieron versiones distintas de la línea. Probá «Otras tres».</p>}
      {options?.map((o, i) => (
        <div key={i} className="rounded border border-line bg-white p-2">
          <p className="font-medium">“{o.text}”</p>
          <p className="mt-0.5 text-muted">
            <span className="mr-1 rounded-full border border-touch/40 bg-touch-soft px-1.5 font-semibold text-touch" title={PUNCH_HINT[o.technique]}>
              {PUNCH_LABEL[o.technique]}
            </span>
            {o.why}
          </p>
          <Button className="mt-1 px-2 py-0.5 text-xs" disabled={demo} onClick={() => onUse(o.text)}>
            Usar esta
          </Button>
        </div>
      ))}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
