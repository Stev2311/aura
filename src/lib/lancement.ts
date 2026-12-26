import "server-only";
import { un, type Tx } from "./db";
import { FONDATEUR, LANCEMENT, OFFRES } from "./config";
import { etatFondateur, prixFr, reduit } from "./fondateur";
import { paiementActif } from "./reglages";
import type { Utilisateur } from "./session";

/** Les crédits d'un nouveau compte. Le verrou empêche deux inscriptions simultanées de prendre la même dernière place. */
export async function creditsDeBienvenue(t: Tx, email: string): Promise<{ credits: number; lancement: boolean }> {
  if (process.env.ADMIN_EMAIL && email === process.env.ADMIN_EMAIL.trim().toLowerCase()) return { credits: LANCEMENT.credits, lancement: false }; // le compte d'essai du propriétaire ne prend la place de personne
  await t.q("select pg_advisory_xact_lock(7300125)");
  const { n } = (await t.un<{ n: number }>("select count(*)::int n from utilisateurs where lancement"))!;
  return n < LANCEMENT.places ? { credits: LANCEMENT.credits, lancement: true } : { credits: OFFRES.gratuit.fiches, lancement: false };
}
export async function placesRestantes(): Promise<number> {
  try { return Math.max(0, LANCEMENT.places - ((await un<{ n: number }>("select count(*)::int n from utilisateurs where lancement"))?.n ?? 0)); } catch { return 0; }
}
/** Ce que la fenêtre et les Réglages montrent à un compte fondateur. null si l'offre ne le concerne pas. */
export function offreFondateur(u: Utilisateur) {
  const e = etatFondateur(u); if (!e.propose || u.abonnement) return null;
  return { code: FONDATEUR.code, remise: FONDATEUR.remise, fin: FONDATEUR.finDite, applique: e.remise, paiement: paiementActif(), reservee: u.fondateur_offre,
    formules: (["solo", "pro"] as const).map((k) => ({ cle: k, nom: OFFRES[k].nom, prix: prixFr(OFFRES[k].prix), reduit: prixFr(reduit(OFFRES[k].prix)), credits: OFFRES[k].fiches })) };
}
