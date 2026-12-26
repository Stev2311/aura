import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { sql, un } from "./db";
import { empreinte, nouveauJeton } from "./passe";
import { REGLAGES } from "./config";

export type Utilisateur = { id: number; email: string; offre: string; credits: number; utilises: number; verifie: boolean; admin: boolean; aPasse: boolean; client_stripe: string | null; abonnement: string | null; abonnement_fin: string | null; prenom: string | null; societe: string | null; offre_defaut: string | null; zone_defaut: string | null; profil_defaut: string | null; accueil: string | null; lancement: boolean; fondateur: string | null; fondateur_offre: string | null };
const COOKIE = "session";

export async function ouvrirSession(id: number) {
  const jeton = nouveauJeton();
  const duree = REGLAGES.joursSession * 86400;
  await sql("insert into sessions(jeton,utilisateur,expire) values($1,$2,$3)", [empreinte(jeton), id, Date.now() + duree * 1000]);
  (await cookies()).set(COOKIE, jeton, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: duree });
}
export async function fermerSession() {
  const c = await cookies();
  const j = c.get(COOKIE)?.value;
  if (j) await sql("delete from sessions where jeton=$1", [empreinte(j)]);
  c.delete(COOKIE);
}
/** Ferme toutes les sessions de cette personne, sauf celle de cet appareil. */
export async function garderSeulementIci(id: number) { await sql("delete from sessions where utilisateur=$1 and jeton<>$2", [id, empreinte((await cookies()).get(COOKIE)?.value ?? "")]); }
export async function utilisateur(): Promise<Utilisateur | null> {
  const j = (await cookies()).get(COOKIE)?.value;
  if (!j) return null;
  try {
  return (await un<Utilisateur>("select u.id,u.email,u.offre,u.credits,u.utilises,u.verifie,u.admin,(u.passe is not null) as \"aPasse\",u.client_stripe,u.abonnement,u.abonnement_fin,u.prenom,u.societe,u.offre_defaut,u.zone_defaut,u.profil_defaut,u.accueil,u.lancement,u.fondateur,u.fondateur_offre from sessions s join utilisateurs u on u.id=s.utilisateur where s.jeton=$1 and s.expire>$2", [empreinte(j), Date.now()])) ?? null;
  } catch (e) { console.error("Base injoignable (session)", e instanceof Error ? e.message : ""); return null; }
}
export async function exiger(): Promise<Utilisateur> { return (await utilisateur()) ?? redirect("/connexion"); }
export async function exigerAdmin(): Promise<Utilisateur> { const u = await exiger(); return u.admin ? u : redirect("/tableau"); }

/** Adresse du visiteur, via l'en-tête de Vercel. */
export async function adresse() {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for") || "").split(",")[0]!.trim() || "locale";
}
