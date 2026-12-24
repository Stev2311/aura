import { cookies } from "next/headers";
import { relierGoogle, verifierJetonGoogle } from "@/lib/google";
import { ouvrirSession } from "@/lib/session";
import { adresseSite, charger, lire } from "@/lib/reglages";
export async function GET(q: Request) {
  const site = adresseSite();
  const vers = (c: string) => new Response(null, { status: 302, headers: { Location: site + c, "Cache-Control": "no-store" } });
  const p = new URL(q.url).searchParams;
  await charger();
  const boite = await cookies();
  const brut = boite.get("google")?.value;
  boite.delete({ name: "google", path: "/api/google" });
  try {
    if (!brut) throw new Error("Cookie absent");
    const { etat, nonce, preuve, offre } = JSON.parse(brut) as Record<"etat" | "nonce" | "preuve" | "offre", string>;
    const code = p.get("code");
    if (!code || !etat || p.get("state") !== etat) throw new Error("Réponse Google refusée");
    const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(10_000), body: new URLSearchParams({ code, client_id: lire("google_id"), client_secret: lire("google_secret"), redirect_uri: `${site}/api/google/retour`, grant_type: "authorization_code", code_verifier: preuve }) });
    if (!r.ok) throw new Error(`Google, code ${r.status}`);
    const { id_token } = (await r.json()) as { id_token?: string };
    if (!id_token) throw new Error("Jeton absent");
    await ouvrirSession(await relierGoogle(await verifierJetonGoogle(id_token, lire("google_id"), nonce)));
    return vers(offre ? `/recherche?offre=${encodeURIComponent(offre)}` : "/recherche");
  } catch (e) {
    console.error("Connexion Google", e instanceof Error ? e.message : "");
    return vers("/connexion?google=echec");
  }
}
