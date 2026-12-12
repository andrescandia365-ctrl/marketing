// "Generar la imagen": the same prompt the person would copy into Grok, sent to an image generator by API (Modelos:
// OpenAI, Replicate, xAI or fal.ai). The picture comes back as a file and goes through the slot's own upload, so it
// lands exactly where a picture made by hand would (Imagen fija, Estáticos, the metaphor scenes).
import { useEffect, useState } from "react";
import type { ImageProviderInfo } from "../../shared/schema.ts";
import { api } from "../lib/api.ts";
import { Button, Spinner, inputClass } from "./ui.tsx";

const PICK_KEY = "generar-imagen-proveedor";

function readPick(): string {
  try {
    return localStorage.getItem(PICK_KEY) ?? "";
  } catch {
    return "";
  }
}
function savePick(id: string) {
  try {
    localStorage.setItem(PICK_KEY, id);
  } catch {
    /* private window: the pick is only for this page */
  }
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

// The generators that really make a picture: the placeholder only writes the prompt on a grey card.
export function realImageProviders(list: ImageProviderInfo[]): ImageProviderInfo[] {
  return list.filter((p) => p.id !== "placeholder");
}

export async function dataUrlFile(dataUrl: string, base: string): Promise<File> {
  const blob = await (await fetch(dataUrl)).blob();
  const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
  return new File([blob], `${base}.${ext}`, { type: blob.type || "image/png" });
}

let cached: Promise<ImageProviderInfo[]> | null = null;
function loadProviders(): Promise<ImageProviderInfo[]> {
  cached ??= api
    .status()
    .then((s) => realImageProviders(s.imageProviders))
    .catch(() => {
      cached = null;
      return [];
    });
  return cached;
}

type Props = {
  prompt: string;
  aspect: "vertical" | "horizontal" | "square";
  // Why it cannot run now (an unconfirmed claim, an empty prompt); null when it can.
  blocked?: string | null;
  fileName: string;
  onFile: (file: File) => Promise<void> | void;
};

export function GenerateImage({ prompt, aspect, blocked, fileName, onFile }: Props) {
  const [providers, setProviders] = useState<ImageProviderInfo[] | null>(null);
  const [pick, setPick] = useState(readPick);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    void loadProviders().then((list) => alive && setProviders(list));
    return () => {
      alive = false;
    };
  }, []);

  if (!providers) return null;
  const ready = providers.filter((p) => p.available);
  if (!ready.length) {
    return <p className="text-[11px] text-muted">Para generar la imagen acá, cargá una clave de imágenes en Modelos (OpenAI, Replicate, xAI o fal.ai).</p>;
  }
  const provider = ready.find((p) => p.id === pick) ?? ready[0];
  const reason = blocked || (!prompt.trim() ? "Falta el prompt." : null);

  async function run() {
    setBusy(true);
    setError("");
    try {
      const { dataUrl } = await api.imageReady(provider.id, prompt, aspect);
      await onFile(await dataUrlFile(dataUrl, fileName));
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        {ready.length > 1 && (
          <select
            className={`${inputClass} w-auto py-1 text-xs`}
            value={provider.id}
            aria-label="Generador de imágenes"
            onChange={(e) => {
              setPick(e.target.value);
              savePick(e.target.value);
            }}
          >
            {ready.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        )}
        <Button variant="secondary" className="px-3 py-1 text-xs" disabled={busy || !!reason} onClick={() => void run()}>
          {busy ? <Spinner /> : null} Generar la imagen{ready.length === 1 ? ` (${provider.label})` : ""}
        </Button>
      </div>
      {reason && !busy && <p className="text-[11px] text-muted">{reason}</p>}
      {error && <p className="text-[11px] text-neg">{error}</p>}
    </div>
  );
}
