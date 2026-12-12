// "Conexiones": the person's own accounts the Chat can consult through MCP. Today: Dropi. «Conectar» opens Dropi's own
// sign-in page in a new tab; when it comes back the status updates here. The tokens stay on this computer (the server
// keeps them); this panel only sees whether it is connected.
import { useEffect, useState } from "react";
import { DROPI, PERMISSION_LABEL, type McpPermission } from "../../shared/mcp.ts";
import { api, type ConnectionStatus } from "../lib/api.ts";
import { Button, Notice, Spinner } from "./ui.tsx";

const PERMISSIONS: McpPermission[] = ["lectura", "cambios", "general"];

export function ConnectionsBox() {
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [permission, setPermission] = useState<McpPermission>("lectura");
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tools, setTools] = useState<{ name: string; description: string; changes: boolean }[] | null>(null);

  const refresh = () =>
    api.conexiones().then(
      (r) => {
        const s = r.connections.find((c) => c.id === DROPI.id) ?? null;
        setStatus(s);
        if (s?.connected || s?.error) setWaiting(false);
        return s;
      },
      (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
    );

  useEffect(() => {
    void refresh();
    // The sign-in tab tells this one when it is done; until then it checks every 2 s.
    const back = (e: MessageEvent) => {
      if (e.origin === location.origin && (e.data as { conexion?: string } | null)?.conexion === DROPI.id) void refresh();
    };
    window.addEventListener("message", back);
    return () => window.removeEventListener("message", back);
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [waiting]);

  async function connect() {
    setError("");
    setTools(null);
    setBusy(true);
    try {
      const r = await api.connect(DROPI.id, { permission, allowChanges: false });
      setStatus(r.status);
      if (r.url) {
        window.open(r.url, "_blank", "noopener");
        setWaiting(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setError("");
    setBusy(true);
    try {
      setTools((await api.connectionTools(DROPI.id)).tools);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      void refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-line bg-white p-4" aria-label="Conexiones">
      <div>
        <h3 className="font-bold">Conexiones · tu cuenta de Dropi</h3>
        <p className="text-xs text-muted">
          Para que el Chat consulte tus productos, pedidos, billetera y reportes de Dropi (y «De producto a campaña» traiga un producto). {DROPI.where} El
          permiso queda guardado solo en esta compu y «Desconectar» lo anula en Dropi.
        </p>
      </div>
      {status?.connected ? (
        <div className="space-y-2 text-sm">
          <p>
            <b className="text-good">Conectado</b>
            {status.connectedAt ? ` desde el ${new Date(status.connectedAt).toLocaleDateString("es-AR")}` : ""} · {PERMISSION_LABEL[status.permission]}
          </p>
          {status.permission !== "lectura" && (
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={status.allowChanges}
                onChange={async (e) => {
                  try {
                    setStatus((await api.setConnectionChanges(DROPI.id, e.target.checked)).status);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                  }
                }}
              />
              <span>
                Dejar que Claude proponga cambios (crear o cancelar pedidos, guías, inventario). <b>Cada uno te pide confirmación</b> en el chat antes de
                hacerse. Apagado: solo lee.
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="px-3 py-1 text-xs" disabled={busy} onClick={() => void test()}>
              {busy ? <Spinner /> : "Probar la conexión"}
            </Button>
            <Button
              variant="ghost"
              className="px-3 py-1 text-xs"
              disabled={busy}
              onClick={async () => {
                if (!confirm("¿Desconectar Dropi? Se anula el permiso y se borra de esta compu.")) return;
                try {
                  const r = await api.disconnect(DROPI.id);
                  setStatus(r.status);
                  setTools(null);
                } catch (e) {
                  setError(e instanceof Error ? e.message : String(e));
                }
              }}
            >
              Desconectar
            </Button>
          </div>
          {tools && (
            <div className="text-xs">
              <p className="font-semibold">Dropi ofrece {tools.length} herramientas:</p>
              <ul className="mt-1 max-h-48 space-y-0.5 overflow-y-auto font-mono">
                {tools.map((t) => (
                  <li key={t.name} title={t.description}>
                    {t.changes ? "✎ " : "· "}
                    {t.name}
                    {t.changes && !status.allowChanges && <span className="text-muted"> (cambia cosas: apagada)</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2 text-sm">
          <fieldset className="space-y-1 text-xs">
            <legend className="mb-1 font-semibold">Qué puede hacer la app en tu cuenta</legend>
            {PERMISSIONS.map((p) => (
              <label key={p} className="flex items-start gap-2">
                <input type="radio" className="mt-0.5" name="dropi-permiso" checked={permission === p} onChange={() => setPermission(p)} />
                <span>{PERMISSION_LABEL[p]}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center gap-2">
            <Button className="px-3 py-1 text-xs" disabled={busy} onClick={() => void connect()}>
              {busy ? <Spinner /> : "Conectar Dropi"}
            </Button>
            {waiting && <span className="text-xs text-muted">Esperando que inicies sesión en la pestaña de Dropi…</span>}
          </div>
          <p className="text-xs text-muted">
            Aunque elijas el permiso general, la app solo lee hasta que prendas «Dejar que Claude proponga cambios», y cada cambio pide tu confirmación.
          </p>
        </div>
      )}
      {(error || status?.error) && <Notice tone="error">{error || status?.error}</Notice>}
    </section>
  );
}
