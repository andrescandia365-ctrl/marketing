// "De producto a campaña" (idea 79), on top of the offer profile in Publicidad: one product goes, step by step and with
// the person's ok at each one, to the offer profile, the series cast, the first hooks and the landing in the Chat.
// 1 the product's data (pasted, or «Traer de Dropi» from the account, read only); 2 «Analizar» (the writer, the sample,
// or claude.ai by paste); 3 the profile fields to apply, ticked one by one; 4 the product into the cast; 5 hooks; 6 the
// landing (opens the Chat with the generator skill and the KIT_CONTRACT).
import { useState } from "react";
import type { Offer } from "../../../shared/ads.ts";
import type { CastMember } from "../../../shared/series.ts";
import { applyOffer, landingChatText, offerChanges, productMember, proposedOffer, PRODUCT_TEXT_MAX, type OfferField, type ProductWire } from "../../../shared/productCampaign.ts";
import { ads as adsApi, api } from "../../lib/api.ts";
import { openChat } from "../../lib/chatHandoff.ts";
import { ClaudeHandoff } from "../ClaudeHandoff.tsx";
import { Button, Notice, Spinner, inputClass } from "../ui.tsx";
import { message } from "../../lib/text.ts";

type Props = {
  seriesId: string;
  offer: Offer;
  cast: CastMember[];
  writer: boolean;
  onOffer: (offer: Offer) => Promise<void>;
  onCast: (member: CastMember) => Promise<void>;
  onHooks: () => void;
};

const shown = (v: unknown) => (Array.isArray(v) ? (v.length ? v.join(" · ") : "—") : String(v || "—"));

export function ProductCampaign({ seriesId, offer, cast, writer, onOffer, onCast, onHooks }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState<ProductWire | null>(null);
  const [sample, setSample] = useState(false);
  const [picked, setPicked] = useState<OfferField[] | null>(null);
  const [done, setDone] = useState<{ offer?: boolean; cast?: string }>({});
  const [busy, setBusy] = useState<"" | "dropi" | "analyze" | "offer" | "cast">("");
  const [error, setError] = useState("");

  const run = async (kind: typeof busy, work: () => Promise<void>) => {
    setError("");
    setBusy(kind);
    try {
      await work();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy("");
    }
  };
  const take = (wire: ProductWire, demo: boolean) => {
    setProduct(wire);
    setSample(demo);
    setPicked(null);
    setDone({});
  };

  const proposal = product ? proposedOffer(product) : null;
  const changes = proposal ? offerChanges(offer, proposal.offer) : [];
  const ticked = picked ?? changes.filter((c) => c.empty).map((c) => c.field);

  return (
    <section className="rounded-xl border border-line bg-white p-4" aria-label="De producto a campaña">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">De producto a campaña</h3>
        <span className="text-xs text-muted">Un producto → el perfil de la oferta, el elenco, los primeros hooks y la landing, paso a paso.</span>
        <Button variant="secondary" className="ml-auto px-2 py-1 text-xs" onClick={() => setOpen(!open)}>
          {open ? "Cerrar" : "Empezar"}
        </Button>
      </div>
      {open && (
        <div className="mt-3 space-y-4 text-sm">
          <div className="space-y-2">
            <p className="font-semibold">1 · Los datos del producto</p>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                className={`${inputClass} max-w-72 py-1 text-xs`}
                placeholder="Nombre o ID en Dropi"
                aria-label="Producto en Dropi"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Button
                variant="secondary"
                className="px-2 py-1 text-xs"
                disabled={busy !== "" || query.trim().length < 2}
                title="Claude busca el producto en tu cuenta de Dropi (solo lee) y trae sus datos acá. Necesita la clave de Claude y Dropi conectado."
                onClick={() =>
                  run("dropi", async () => {
                    const r = await api.dropiProduct(query);
                    setText(r.text);
                  })
                }
              >
                {busy === "dropi" ? <Spinner /> : "Traer de Dropi"}
              </Button>
              <span className="text-muted">o pegá abajo la ficha del proveedor.</span>
            </div>
            <textarea
              className={`${inputClass} min-h-28 text-xs`}
              aria-label="Datos del producto"
              placeholder="Nombre, precio de proveedor, medidas, materiales, descripción, garantía, fotos…"
              maxLength={PRODUCT_TEXT_MAX}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <p className="font-semibold">2 · Analizar</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                className="px-3 py-1 text-xs"
                disabled={busy !== "" || text.trim().length < 20}
                onClick={() =>
                  run("analyze", async () => {
                    const r = await adsApi.analyzeProduct(seriesId, text);
                    take(r.product, r.demo);
                  })
                }
              >
                {busy === "analyze" ? <Spinner /> : writer ? "Analizar el producto" : "Ver un ejemplo"}
              </Button>
              {!writer && (
                <ClaudeHandoff
                  title="Analizar el producto"
                  what="el análisis"
                  disabled={busy !== "" || text.trim().length < 20}
                  via={{
                    prompt: () => adsApi.analyzeProductPrompt(seriesId, text),
                    paste: async (reply) => {
                      const r = await adsApi.analyzeProductPaste(seriesId, text, reply);
                      take(r.product, false);
                    },
                  }}
                />
              )}
            </div>
            {sample && <Notice tone="warn">Es un ejemplo inventado (no hay clave de IA): sirve para ver los pasos, no para usar.</Notice>}
          </div>

          {product && proposal && (
            <>
              <div className="space-y-1">
                <p className="font-semibold">
                  {product.productName} {product.pattern && <span className="font-normal text-muted">· {product.pattern}</span>}
                </p>
                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold">Ficha y KIT_CONTRACT</summary>
                  <pre className="mt-1 whitespace-pre-wrap rounded bg-paper p-2">{product.ficha}</pre>
                  <pre className="mt-1 whitespace-pre-wrap rounded bg-paper p-2 font-mono">{product.kitContract}</pre>
                </details>
                {(product.verify.length > 0 || proposal.moved.length > 0) && (
                  <div className="rounded border border-line bg-paper p-2 text-xs">
                    <p className="font-semibold">Para revisar antes de publicar</p>
                    <ul className="list-disc pl-4">
                      {[...product.verify, ...proposal.moved.map((m) => `${m} (no entra como prueba hasta confirmarlo)`)].map((v, i) => (
                        <li key={i}>{v}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="font-semibold">3 · El perfil de la oferta</p>
                {changes.length === 0 ? (
                  <p className="text-xs text-muted">El perfil ya dice lo mismo.</p>
                ) : (
                  <>
                    <p className="text-xs text-muted">Los campos vacíos vienen marcados. Lo que ya escribiste se cambia solo si lo marcás.</p>
                    <ul className="space-y-1 text-xs">
                      {changes.map((c) => (
                        <li key={c.field} className="flex gap-2 rounded border border-line p-1.5">
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            aria-label={c.label}
                            checked={ticked.includes(c.field)}
                            onChange={(e) => setPicked(e.target.checked ? [...ticked, c.field] : ticked.filter((f) => f !== c.field))}
                          />
                          <span>
                            <b>{c.label}:</b> {shown(c.proposed)}
                            {!c.empty && <span className="block text-muted">Hoy: {shown(c.current)}</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="px-3 py-1 text-xs"
                      disabled={busy !== "" || sample || ticked.length === 0}
                      onClick={() =>
                        run("offer", async () => {
                          await onOffer(applyOffer(offer, proposal.offer, ticked));
                          setDone((d) => ({ ...d, offer: true }));
                        })
                      }
                    >
                      {busy === "offer" ? <Spinner /> : `Aplicar ${ticked.length} al perfil`}
                    </Button>
                  </>
                )}
                {done.offer && <p className="text-xs text-good">Perfil guardado.</p>}
              </div>

              <div className="space-y-1">
                <p className="font-semibold">4 · El producto en el elenco</p>
                <p className="text-xs text-muted">
                  Entra como «{product.cast.name || product.productName}», con su línea para los prompts: <i>{product.cast.identity}</i>. Después subile una foto
                  aprobada en Editar serie.
                </p>
                <Button
                  variant="secondary"
                  className="px-3 py-1 text-xs"
                  disabled={busy !== "" || sample || Boolean(done.cast)}
                  onClick={() =>
                    run("cast", async () => {
                      const member = productMember(product, cast, query.trim() ? "Dropi" : "datos pegados");
                      await onCast(member);
                      setDone((d) => ({ ...d, cast: `@${member.ref}` }));
                    })
                  }
                >
                  {busy === "cast" ? <Spinner /> : "Sumar al elenco"}
                </Button>
                {done.cast && <p className="text-xs text-good">Sumado como {done.cast}.</p>}
              </div>

              <div className="space-y-1">
                <p className="font-semibold">5 · Los primeros hooks</p>
                <Button variant="secondary" className="px-3 py-1 text-xs" onClick={onHooks}>
                  Ir a Hooks
                </Button>
              </div>

              <div className="space-y-1">
                <p className="font-semibold">6 · La landing</p>
                <p className="text-xs text-muted">Abre el Chat con el Generador de landings y el KIT_CONTRACT; completá los días de garantía y las fotos.</p>
                <Button
                  variant="secondary"
                  className="px-3 py-1 text-xs"
                  disabled={!product.kitContract.trim()}
                  onClick={() => openChat({ text: landingChatText(product), skills: ["mashogar-generador-landing"] })}
                >
                  Armar la landing en el Chat
                </Button>
              </div>
            </>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      )}
    </section>
  );
}
