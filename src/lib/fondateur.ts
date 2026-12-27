import { FONDATEUR, OFFRES, type Payante } from "./config";

type Compte = { email: string; lancement: boolean; fondateur: string | null; fondateur_offre: string | null };
/** 23.4 devient « 23,40 € », 39 reste « 39 € ». */
export const prixFr = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2).replace(".", ",")}\u00a0€`;
export const reduit = (prix: number) => Math.round(prix * (100 - FONDATEUR.remise)) / 100;
export const lePrix = (o: Payante, remise: boolean) => prixFr(remise ? reduit(OFFRES[o].prix) : OFFRES[o].prix);
/** Réservé aux premiers comptes. Le propriétaire y a droit aussi, pour pouvoir l'essayer. */
export function etatFondateur(u: Compte, ref = new Date()) {
  const eligible = u.lancement || Boolean(process.env.ADMIN_EMAIL && u.email === process.env.ADMIN_EMAIL.trim().toLowerCase()), ouvert = ref.getTime() <= Date.parse(FONDATEUR.fin), code = Boolean(u.fondateur);
  // Le prix réservé avant la date limite reste acquis : personne n'est pénalisé si le paiement ouvre plus tard
  const remise = eligible && code && (ouvert || Boolean(u.fondateur_offre));
  return { eligible, ouvert, code, remise, propose: eligible && (ouvert || remise) };
}
export const memeCode = (v: string) => v.replace(/[\s-]/g, "").toUpperCase() === FONDATEUR.code;
