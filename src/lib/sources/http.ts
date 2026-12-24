import { SourceIndisponible } from "./types";

type Options = { delaiMs?: number; essais?: number; parSeconde?: number };
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
const prochain = new Map<string, number>();

/** Espace les appels pour rester sous la limite des API publiques (7 par seconde). */
async function creneau(source: string, parSeconde: number) {
  const maintenant = Date.now();
  const libre = Math.max(maintenant, prochain.get(source) ?? 0);
  prochain.set(source, libre + 1000 / parSeconde);
  if (libre > maintenant) await attendre(libre - maintenant);
}

export async function lireJson(source: string, url: string, o: Options = {}): Promise<unknown> {
  const { delaiMs = 8000, essais = 3, parSeconde = 5 } = o;
  let detail = "erreur inconnue";
  for (let i = 0; i < essais; i++) {
    await creneau(source, parSeconde);
    let pause = 400 * 2 ** i;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(delaiMs), headers: { Accept: "application/json" }, cache: "no-store" });
      if (r.ok) return await r.json();
      detail = `code ${r.status}`;
      if (r.status === 429) {
        const s = Number(r.headers.get("retry-after"));
        if (Number.isFinite(s) && s > 0) pause = Math.min(s, 20) * 1000;
      } else if (r.status < 500) break; // une demande refusée le restera
    } catch (e) {
      detail = e instanceof Error ? e.name : "réseau";
    }
    if (i < essais - 1) await attendre(pause);
  }
  throw new SourceIndisponible(source, detail);
}
