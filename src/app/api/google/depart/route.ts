import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { nouveauJeton } from "@/lib/passe";
import { adresseSite, charger, googleActif, lire } from "@/lib/reglages";
export async function GET(q: Request) {
  await charger();
  if (!googleActif()) return Response.redirect(`${adresseSite()}/connexion`, 302);
  const [etat, nonce, preuve] = [nouveauJeton(), nouveauJeton(), nouveauJeton()];
  const offre = (new URL(q.url).searchParams.get("offre") ?? "").slice(0, 300);
  (await cookies()).set("google", JSON.stringify({ etat, nonce, preuve, offre }), { httpOnly: true, sameSite: "lax", secure: adresseSite().startsWith("https"), path: "/api/google", maxAge: 600 });
  const p = new URLSearchParams({ client_id: lire("google_id"), response_type: "code", scope: "openid email", redirect_uri: `${adresseSite()}/api/google/retour`, state: etat, nonce, prompt: "select_account",
    code_challenge: createHash("sha256").update(preuve).digest("base64url"), code_challenge_method: "S256" });
  return new Response(null, { status: 302, headers: { Location: `https://accounts.google.com/o/oauth2/v2/auth?${p}`, "Cache-Control": "no-store" } });
}
