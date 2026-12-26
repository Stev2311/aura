import { redirect } from "next/navigation";
import { OFFRES } from "@/lib/config";
import { ACTIVITES } from "@/lib/naf";
import { utilisateur } from "@/lib/session";
import { Vitrine } from "@/composants/vitrine/vitrine";

export default async function Accueil() {
  if (await utilisateur()) redirect("/tableau");
  return <Vitrine clients={OFFRES.gratuit.fiches} activites={ACTIVITES.filter((a) => a.code !== "*").map((a) => a.nom)} />;
}
