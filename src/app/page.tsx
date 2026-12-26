import { redirect } from "next/navigation";
import { FONDATEUR, LANCEMENT, OFFRES } from "@/lib/config";
import { baseBranchee } from "@/lib/db";
import { placesRestantes } from "@/lib/lancement";
import { ACTIVITES } from "@/lib/naf";
import { charger, paiementActif } from "@/lib/reglages";
import { utilisateur } from "@/lib/session";
import { Vitrine } from "@/composants/vitrine/vitrine";

export default async function Accueil() {
  if (await utilisateur()) redirect("/tableau");
  await charger();
  const places = baseBranchee() ? await placesRestantes() : 0;
  return <Vitrine clients={places ? LANCEMENT.credits : OFFRES.gratuit.fiches} places={places} paiement={paiementActif()} fondateur={places > 0 && Date.now() <= Date.parse(FONDATEUR.fin)} activites={ACTIVITES.filter((a) => a.code !== "*").map((a) => a.nom)} />;
}
