// Who may use the API. The app runs on the person's own computer and its API spends their keys (the writer, images,
// clips, the chat), so by default it answers only this computer: a request from another device on the same Wi-Fi gets
// a 403, whatever the route. ALLOW_LAN=1 in .env opens it to the network on purpose (for example to use it from the
// phone through Tailscale); the routes that change keys or spend by API stay this-computer-only even then (onlyHere in
// server/index.ts).
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;

export function lanAllowed(env: Record<string, string | undefined> = process.env): boolean {
  return /^(1|true|si|sí|yes)$/i.test((env.ALLOW_LAN ?? "").trim());
}

export function fromThisComputer(address: string): boolean {
  return LOOPBACK.test(address);
}

export function mayUseApi(address: string, env: Record<string, string | undefined> = process.env): boolean {
  return fromThisComputer(address) || lanAllowed(env);
}

export const LAN_REFUSAL = "La app solo responde a esta compu. Para usarla desde otro dispositivo, poné ALLOW_LAN=1 en .env y reiniciala.";
