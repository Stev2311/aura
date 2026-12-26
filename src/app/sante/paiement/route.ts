import { autorise } from "@/lib/db";
import { OFFRES } from "@/lib/config";
import { charger, lire, paiementActif } from "@/lib/reglages";
import { preparerStripe } from "@/lib/paiement";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Relie Stripe à partir de la clé posée chez l'hébergeur (STRIPE_CLE). Se relance sans doublon, et ne montre jamais la clé. */
export async function GET() {
  await charger(true);
  const cle = process.env.STRIPE_CLE?.trim() ?? "", tarif = `${OFFRES.solo.prix}-${OFFRES.pro.prix}`, mode = (c: string) => (c.includes("_test_") ? "essai" : "réel");
  if (paiementActif() && (!cle || lire("stripe_cle") === cle) && lire("stripe_tarif") === tarif) return Response.json({ paiement: "ouvert", mode: mode(lire("stripe_cle")) });
  if (!/^(sk|rk)_(test|live)_\w+$/.test(cle)) return Response.json({ paiement: "fermé", raison: cle ? "la clé posée n'a pas la bonne forme" : "aucune clé posée" });
  if (!(await autorise("stripe-auto", 5, 3_600_000))) return Response.json({ paiement: "fermé", raison: "trop d'essais, attendez une heure" });
  try { await preparerStripe(cle); return Response.json({ paiement: "ouvert", mode: mode(cle) }); }
  catch (e) { return Response.json({ paiement: "fermé", raison: e instanceof Error ? e.message.replace(/(sk|rk)_\w+/g, "la clé").slice(0, 200) : "inconnue" }); }
}
