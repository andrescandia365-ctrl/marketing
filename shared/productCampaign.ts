// "De producto a campaña" (idea 79): one product (pasted, or brought from the Dropi account) becomes, step by step and
// with the person's ok at each one, the series' offer profile in Publicidad, a cast member, the first hooks and the
// landing in the Chat. The writer analyses the product once (FICHA + KIT_CONTRACT + the offer fields); code does the
// rest. Pure parts: the writer's answer, how it fills the offer, the cast member and the landing message.
import { z } from "zod";
import { CAST_MAX, castRef, type CastMember } from "./series.ts";
import { EMPTY_OFFER, type Offer } from "./ads.ts";

export const PRODUCT_TEXT_MAX = 30_000;

export const ProductWireSchema = z.object({
  productName: z.string().describe("The product's plain name in Spanish, as a shopper would say it (at most 8 words, no adjectives)."),
  pattern: z.string().describe("The narrative pattern the analysis picked (for Mashogar: REVERSIBILIDAD, TRANSFORMACION, INSPIRACION, GUSTO_CULPOSO or PREVENCION), with one line why. Empty if the data is not enough."),
  ficha: z.string().describe("The product sheet in Spanish (Markdown): what it is, who it is for, the pain it removes, what it does NOT do, specs from the data, alerts. Anything not in the data is [VERIFY]."),
  kitContract: z.string().describe("The KIT_CONTRACT block for the landing generator, in the analysis method's exact format. Stats only with a real source from the data; else OMITIR."),
  offer: z.object({
    product: z.string().describe("Spanish: what is sold, plain."),
    audience: z.string().describe("Spanish: who buys it and when."),
    problem: z.string().describe("Spanish: the everyday pain it removes, concrete."),
    promise: z.string().describe("Spanish: the one result it promises, only what the data backs."),
    objections: z.array(z.string()).describe("Spanish: the 3-6 doubts a buyer has before paying."),
    proofs: z.array(z.string()).describe("Spanish: ONLY real proofs found in the data (measured specs, the supplier's stated warranty). Never invented reviews, numbers or press. Usually empty."),
    tone: z.string().describe("dry, warm or absurdist."),
    forbidden: z.string().describe("Spanish: claims that must never be made for this product (health, safety, guarantees not in the data)."),
    landing: z.string().describe("Spanish: what the landing offers (price if given, payment on delivery, shipping) only from the data; else empty."),
  }),
  cast: z.object({
    name: z.string().describe("The product's short name for the cast (Spanish)."),
    identity: z.string().describe("ENGLISH one-line visual description repeated in every image prompt: shape, material, colour, size cue. Only what the data or photos say."),
  }),
  verify: z.array(z.string()).describe("Spanish: each thing the person must check before publishing (claims, specs, warranty, price)."),
});
export type ProductWire = z.infer<typeof ProductWireSchema>;

export const OFFER_FIELDS = ["product", "audience", "problem", "promise", "objections", "proofs", "tone", "forbidden", "landing"] as const;
export type OfferField = (typeof OFFER_FIELDS)[number];
export const OFFER_FIELD_LABEL: Record<OfferField, string> = {
  product: "Producto",
  audience: "Público",
  problem: "Problema",
  promise: "Promesa",
  objections: "Objeciones",
  proofs: "Pruebas",
  tone: "Tono",
  forbidden: "Prohibido",
  landing: "Landing",
};

const TONES = ["dry", "warm", "absurdist"] as const;
const clip = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
const unverified = (s: string) => /\[VERIFY/i.test(s);

// The writer's offer as the app's Offer: trimmed to the limits, a tone it knows, and no proof that is still [VERIFY]
// (the proofs are the only numbers and testimonials the writers may quote). Those go to the list to check instead.
export function proposedOffer(wire: ProductWire): { offer: Offer; moved: string[] } {
  const proofs = wire.offer.proofs.map((p) => clip(p, 400)).filter(Boolean);
  const moved = proofs.filter(unverified);
  return {
    offer: {
      ...EMPTY_OFFER,
      product: clip(wire.offer.product, 400),
      audience: clip(wire.offer.audience, 1000),
      problem: clip(wire.offer.problem, 1000),
      promise: clip(wire.offer.promise, 600),
      objections: wire.offer.objections.map((o) => clip(o, 300)).filter(Boolean).slice(0, 20),
      proofs: proofs.filter((p) => !unverified(p)).slice(0, 20),
      tone: (TONES as readonly string[]).includes(wire.offer.tone.trim()) ? (wire.offer.tone.trim() as Offer["tone"]) : "warm",
      forbidden: clip(wire.offer.forbidden, 1500),
      landing: clip(wire.offer.landing, 800),
    },
    moved,
  };
}

const isEmpty = (v: Offer[OfferField]) => (Array.isArray(v) ? v.length === 0 : !String(v).trim());
const same = (a: Offer[OfferField], b: Offer[OfferField]) => JSON.stringify(a) === JSON.stringify(b);

export type OfferChange = { field: OfferField; label: string; current: Offer[OfferField]; proposed: Offer[OfferField]; empty: boolean };

// What would change in the profile: each field the analysis fills differently. Empty fields come ticked by default;
// a field the person already wrote is offered but never replaced unless they tick it.
export function offerChanges(current: Offer, proposed: Offer): OfferChange[] {
  return OFFER_FIELDS.filter((f) => !isEmpty(proposed[f]) && !same(current[f], proposed[f])).map((f) => ({
    field: f,
    label: OFFER_FIELD_LABEL[f],
    current: current[f],
    proposed: proposed[f],
    empty: isEmpty(current[f]),
  }));
}

export function applyOffer(current: Offer, proposed: Offer, fields: OfferField[]): Offer {
  const next = { ...current };
  for (const f of fields) (next as Record<OfferField, unknown>)[f] = proposed[f];
  return next;
}

// The product as a cast member (kind product), with a unique id and @ref, ready for its approved photo.
export function productMember(wire: ProductWire, cast: Pick<CastMember, "id" | "ref">[], source: string): CastMember {
  if (cast.length >= CAST_MAX) throw new Error(`El elenco ya tiene ${CAST_MAX} integrantes: sacá alguno antes de sumar otro.`);
  const name = clip(wire.cast.name || wire.productName, 60) || "Producto";
  let n = cast.filter((m) => m.id.startsWith("producto-")).length + 1;
  while (cast.some((m) => m.id === `producto-${n}`)) n++;
  const stem = castRef(name).slice(0, 27);
  let ref = stem;
  for (let k = 2; cast.some((m) => m.ref === ref); k++) ref = `${stem}${k}`;
  return {
    id: `producto-${n}`,
    name,
    ref,
    kind: "product",
    identity: clip(wire.cast.identity || name, 600),
    note: clip(`Sumado desde «De producto a campaña» (${source}). Subí una foto aprobada del producto.`, 600),
    image: "",
    sheet: "",
    puppet: { layers: [] },
    rig: { file: "", clips: { idle: "", walk: "", turnL: "", turnR: "", point: "" } },
    refs: [],
    views: [],
  };
}

// The Chat message that asks the landing generator for this product: the KIT_CONTRACT, and the inputs only the person
// knows left for them to fill.
export function landingChatText(wire: ProductWire): string {
  return [
    `Armame la landing de «${wire.productName}» con el Generador v8.`,
    "",
    "DIAS_GARANTIA -> (completá: días de garantía reales de la tienda)",
    "URL_IMAGEN_HERO -> (pegá la URL o dejala vacía)",
    "URL_IMAGEN_USECASE_1 ->",
    "URL_IMAGEN_USECASE_2 ->",
    "URL_IMAGEN_USECASE_3 ->",
    "",
    "KIT_CONTRACT:",
    "```",
    wire.kitContract.trim(),
    "```",
    ...(wire.verify.length ? ["", "Para revisar antes de publicar:", ...wire.verify.map((v) => `- ${v}`)] : []),
  ].join("\n");
}

// What «Traer de Dropi» asks Claude (with the account's read tools) to bring back, as plain text for the box.
export function dropiProductPrompt(query: string): string {
  return `Buscá en mi cuenta de Dropi el producto «${query.trim()}» (puede ser el nombre, una parte o su ID). Traé solo sus datos, tal como están en Dropi, en texto: nombre, ID, precio de proveedor, precio sugerido, stock, categoría, variantes, medidas, materiales, descripción completa del proveedor, garantía del proveedor y URLs de las fotos. Si hay varios parecidos, listalos (nombre, ID, precio) y elegí el más parecido aclarándolo. No agregues opiniones ni inventes nada que no esté en Dropi.`;
}

// Sample mode (no AI key): an invented home product, with its gaps marked, so the steps can be tried.
export const SAMPLE_PRODUCT: ProductWire = {
  productName: "Especiero giratorio de 16 frascos",
  pattern: "REVERSIBILIDAD: el desorden de frascos se ve todos los días al cocinar y se arregla en un rato.",
  ficha: [
    "## Especiero giratorio de 16 frascos (ejemplo)",
    "- **Qué es:** un soporte que gira con 16 frascos de vidrio con tapa.",
    "- **Para quién:** quien cocina seguido y tiene las especias en bolsitas o desparramadas.",
    "- **Dolor que saca:** abrir tres bolsitas para encontrar el comino.",
    "- **Lo que no hace:** no trae especias; no va en el lavavajillas [VERIFY].",
    "- **Medidas:** [VERIFY: faltan en los datos].",
  ].join("\n"),
  kitContract: ["PATRON_PRINCIPAL: REVERSIBILIDAD", "PATRON_SECUNDARIO: INSPIRACION", "TONO_BADGE: calmo", "STATS: OMITIR"].join("\n"),
  offer: {
    product: "Especiero giratorio de 16 frascos de vidrio",
    audience: "Gente que cocina en casa varias veces por semana y tiene las especias desordenadas.",
    problem: "Buscar una especia entre bolsitas y frascos sin nombre mientras se quema la cebolla.",
    promise: "Todas las especias a la vista y a un giro de distancia.",
    objections: ["¿Ocupa mucho lugar en la mesada?", "¿Los frascos son de vidrio o de plástico?", "¿Cuánto tarda el envío?"],
    proofs: ["Garantía del proveedor de 30 días [VERIFY]"],
    tone: "warm",
    forbidden: "No prometer que conserva las especias por más tiempo.",
    landing: "",
  },
  cast: { name: "Especiero giratorio", identity: "a round rotating spice rack with sixteen small clear glass jars with silver lids, on a kitchen counter" },
  verify: ["Medidas del especiero", "Si los frascos van al lavavajillas", "Garantía real de la tienda"],
};
