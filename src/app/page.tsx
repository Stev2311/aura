import { redirect } from "next/navigation";
import { OFFRES } from "@/lib/config";
import { utilisateur } from "@/lib/session";
import { Vitrine } from "@/composants/vitrine/vitrine";

export default async function Accueil() {
  if (await utilisateur()) redirect("/recherche");
  return <Vitrine clients={OFFRES.gratuit.fiches} />;
}
