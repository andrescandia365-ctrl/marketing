// The pictures, clips and voices of Publicidad's pieces, as the studio shows them. A saved one is known by the address
// it is served at and nothing of it is downloaded until it is watched, heard or rendered: a campaign with 50 filmed
// hooks opens at once, whatever they weigh. One added now is known by its object URL.
import type { AdsState } from "../../shared/ads.ts";
import { voiceNumber } from "../../shared/voiceVariants.ts";

export type MediaFile = { url: string; name: string; duration: number; from?: number };
export type VoiceClip = MediaFile & { id: string; cutOk?: boolean };
export const ELEMENT_SETS = ["e1", "e2", "e3"] as const;
export type ElementSetId = (typeof ELEMENT_SETS)[number];
export type PieceMediaState = {
  image?: string;
  clip?: MediaFile;
  clips?: (MediaFile | null)[];
  // The piece's voices, by number.
  voices?: VoiceClip[];
  voiceSeq?: number;
  voiceErrors?: string[];
  loading?: boolean;
  voiceLoading?: boolean;
  error?: string;
  elements?: Partial<Record<ElementSetId, { image?: string; clip?: MediaFile }>>;
};

export const byVoiceId = (a: { id: string }, b: { id: string }) => voiceNumber(a.id) - voiceNumber(b.id);

// Every piece's saved media. `urlOf` gives a file's address.
export function savedMedia(state: Pick<AdsState, "media">, urlOf: (file: string) => string): Record<string, PieceMediaState> {
  type Saved = { file: string; name: string; duration: number; from?: number };
  const clipOf = ({ file, name, duration, from }: Saved): MediaFile => ({ url: urlOf(file), name, duration, ...(from !== undefined && { from }) });
  return Object.fromEntries(
    Object.entries(state.media).map(([id, m]) => {
      const elements = ELEMENT_SETS.flatMap((set) => {
        const slot = m.elements?.[set];
        return slot?.image || slot?.clip ? [[set, { ...(slot.image && { image: urlOf(slot.image) }), ...(slot.clip && { clip: clipOf(slot.clip) }) }] as const] : [];
      });
      const media: PieceMediaState = {
        ...(m.image && { image: urlOf(m.image) }),
        ...(m.clip && { clip: clipOf(m.clip) }),
        ...(m.clips?.some(Boolean) && { clips: m.clips.map((c) => (c ? clipOf(c) : null)) }),
        ...(m.voices?.length && {
          voices: m.voices.map((v) => ({ id: v.id, url: urlOf(v.file), name: v.name, duration: v.seconds, ...(v.cutOk && { cutOk: true }) })).sort(byVoiceId),
        }),
        ...((m.voiceSeq || m.voices?.length) && { voiceSeq: m.voiceSeq }),
        ...(elements.length && { elements: Object.fromEntries(elements) }),
      };
      return [id, media];
    }),
  );
}

// A clip's or a voice's bytes, read when a render needs them.
export async function readMedia(file: MediaFile | null | undefined): Promise<Blob | undefined> {
  if (!file) return undefined;
  const res = await fetch(file.url).catch(() => null);
  if (!res?.ok) throw new Error(`No se pudo leer «${file.name}». Fijate si el archivo sigue en la carpeta de la serie.`);
  return res.blob();
}
