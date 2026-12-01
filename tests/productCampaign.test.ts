// "De producto a campaña": the writer's analysis into the offer (no unconfirmed proof), what would change in the profile,
// the product as a cast member, the landing message and the Dropi lookup.
import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_OFFER, OfferSchema } from "../shared/ads.ts";
import { CastMemberSchema } from "../shared/series.ts";
import { applyOffer, dropiProductPrompt, landingChatText, offerChanges, productMember, proposedOffer, ProductWireSchema, SAMPLE_PRODUCT } from "../shared/productCampaign.ts";

test("the analysis becomes an offer: trimmed, a known tone, and a proof still [VERIFY] moves to the list to check", () => {
  const wire = { ...SAMPLE_PRODUCT, offer: { ...SAMPLE_PRODUCT.offer, tone: "épico", proofs: ["Frascos de vidrio de 120 ml (ficha del proveedor)", "4,9 estrellas [VERIFY]"] } };
  const { offer, moved } = proposedOffer(wire);
  assert.equal(offer.tone, "warm");
  assert.deepEqual(offer.proofs, ["Frascos de vidrio de 120 ml (ficha del proveedor)"]);
  assert.deepEqual(moved, ["4,9 estrellas [VERIFY]"]);
  assert.ok(OfferSchema.safeParse(offer).success);
  assert.ok(ProductWireSchema.safeParse(SAMPLE_PRODUCT).success);
});

test("the profile: empty fields come ticked, written ones are offered but only replaced when picked", () => {
  const current = { ...EMPTY_OFFER, product: "Especiero", tone: "dry" as const };
  const { offer } = proposedOffer(SAMPLE_PRODUCT);
  const changes = offerChanges(current, offer);
  const byField = Object.fromEntries(changes.map((c) => [c.field, c.empty]));
  assert.equal(byField.product, false);
  assert.equal(byField.tone, false);
  assert.equal(byField.audience, true);
  assert.equal(byField.landing, undefined, "an empty proposal changes nothing");
  const next = applyOffer(current, offer, ["audience", "objections"]);
  assert.equal(next.product, "Especiero");
  assert.equal(next.tone, "dry");
  assert.equal(next.audience, offer.audience);
  assert.deepEqual(next.objections, offer.objections);
  assert.deepEqual(offerChanges(next, { ...next }), []);
});

test("the product joins the cast with a free id and @ref, and its note says where it came from", () => {
  const cast = [
    { id: "producto-1", ref: "EspecieroGiratorio" },
    { id: "marta", ref: "Marta" },
  ];
  const m = productMember(SAMPLE_PRODUCT, cast, "Dropi");
  assert.equal(m.id, "producto-2");
  assert.equal(m.ref, "EspecieroGiratorio2");
  assert.equal(m.kind, "product");
  assert.match(m.note, /Dropi/);
  assert.ok(CastMemberSchema.safeParse(m).success);
  assert.throws(() => productMember(SAMPLE_PRODUCT, Array.from({ length: 150 }, (_, i) => ({ id: `x${i}`, ref: `X${i}` })), "Dropi"), /150/);
});

test("the landing message carries the KIT_CONTRACT and leaves the warranty and photos to the person", () => {
  const text = landingChatText(SAMPLE_PRODUCT);
  assert.match(text, /^Armame la landing de «Especiero giratorio de 16 frascos»/);
  assert.match(text, /DIAS_GARANTIA -> \(completá/);
  assert.match(text, /KIT_CONTRACT:\n```\nPATRON_PRINCIPAL: REVERSIBILIDAD/);
  assert.match(text, /Para revisar antes de publicar:\n- Medidas del especiero/);
  assert.match(dropiProductPrompt("  especiero  "), /«especiero»/);
  assert.match(dropiProductPrompt("x"), /No agregues opiniones ni inventes/);
});
