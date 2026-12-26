import { redirect } from "next/navigation";
import { LANCEMENT, OFFRES } from "@/lib/config";
import { baseBranchee } from "@/lib/db";
import { placesRestantes } from "@/lib/lancement";
import { ACTIVITES } from "@/lib/naf";
import { utilisateur } from "@/lib/session";
import { Vitrine } from "@/composants/vitrine/vitrine";

export default async function Accueil() {
  if (await utilisateur()) redirect("/tableau");
  const places = baseBranchee() ? await placesRestantes() : 0;
  return <Vitrine clients={places ? LANCEMENT.credits : OFFRES.gratuit.fiches} places={places} activites={ACTIVITES.filter((a) => a.code !== "*").map((a) => a.nom)} />;
}
