import "server-only";
import { sql, un } from "./db";
import { fermee, fermer, ouvrir } from "./coffre";
import { PAYANTES } from "./config";

export const CLES = ["google_id", "google_secret", "smtp_hote", "smtp_port", "smtp_utilisateur", "smtp_passe", "smtp_nom", "stripe_cle", "stripe_webhook", "stripe_prix_solo", "stripe_prix_pro", "stripe_prix_agence", "stripe_portail", "stripe_coupon", "stripe_tarif", "claude_cle", "emploi_id", "emploi_secret"] as const;
export type Cle = (typeof CLES)[number];
const SECRETS = new Set<string>(["google_secret", "smtp_passe", "stripe_cle", "stripe_webhook", "claude_cle", "emploi_secret"]);

/** Services branchés par le propriétaire : dans les variables de l'hébergeur (STRIPE_CLE, SMTP_HOTE…) ou dans la page Pilotage, gardés en base. Les secrets ne repartent jamais vers le navigateur. */
let cache: Record<string, string> = {};
let relire = 0;
export async function charger(force = false): Promise<Record<string, string>> {
  if (force || Date.now() > relire) {
    try {
      const l = await sql<{ cle: string; valeur: string }>("select cle,valeur from reglages");
      cache = Object.fromEntries(l.map((r) => [r.cle, ouvrir(r.valeur)]));
      // Une clé enregistrée avant le chiffrement est protégée dès qu'on la relit
      for (const r of l) if (SECRETS.has(r.cle) && !fermee(r.valeur)) await sql("update reglages set valeur=$1 where cle=$2 and valeur=$3", [fermer(r.valeur), r.cle, r.valeur]);
      relire = Date.now() + 15_000;
    } catch (e) { console.error("Base injoignable (réglages)", e instanceof Error ? e.message : ""); }
  }
  return cache;
}
export async function regler(cle: Cle, valeur: string) {
  if (valeur) await sql("insert into reglages(cle,valeur) values($1,$2) on conflict(cle) do update set valeur=excluded.valeur", [cle, SECRETS.has(cle) ? fermer(valeur) : valeur]);
  else await sql("delete from reglages where cle=$1", [cle]);
  await charger(true);
}
export const lire = (cle: Cle): string => cache[cle] || process.env[cle.toUpperCase()] || "";
export const lireFrais = async (cle: Cle): Promise<string> => ouvrir((await un<{ valeur: string }>("select valeur from reglages where cle=$1", [cle]))?.valeur ?? "");
export const googleActif = () => Boolean(lire("google_id") && lire("google_secret"));
export const emailActif = () => Boolean(lire("smtp_hote") && lire("smtp_utilisateur") && lire("smtp_passe"));
export const paiementActif = () => Boolean(lire("stripe_cle") && lire("stripe_webhook") && PAYANTES.every((o) => lire(`stripe_prix_${o}`)));
export const adresseSite = () => (process.env.SITE || process.env.NEXT_PUBLIC_SITE || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
