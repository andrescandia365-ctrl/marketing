// "Lo grabé yo (sin IA)" on the server: before a clip is marked as filmed, its bytes are searched for the IPTC
// generative source types (shared/adsFilmed.ts). The file is only read, never changed.
import { aiSourceIn } from "../shared/adsFilmed.ts";

export function aiProvenance(data: Buffer): string | null {
  return aiSourceIn((needle) => data.indexOf(needle, 0, "latin1"));
}
