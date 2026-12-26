import Link from "next/link";
import { Bientot } from "@/composants/bientot";
import { baseBranchee } from "@/lib/db";
import { redirect } from "next/navigation";
import { AvecGoogle, Inscription } from "@/composants/champs";
import { charger, googleActif } from "@/lib/reglages";
import { LANCEMENT, OFFRES } from "@/lib/config";
import { placesRestantes } from "@/lib/lancement";
import { utilisateur } from "@/lib/session";
export const metadata = { title: "Créer un compte" };
export default async function Page({ searchParams }: { searchParams: Promise<{ offre?: string | string[] }> }) {
  if (!baseBranchee()) return <Bientot />;
  await charger();
  const p = await searchParams, places = await placesRestantes();
  const offre = typeof p.offre === "string" ? p.offre.slice(0, 300) : "";
  if (await utilisateur()) redirect(offre ? `/recherche?offre=${encodeURIComponent(offre)}` : "/tableau");
  return <div className="etroit"><h1>Créer votre compte</h1><p>{places ? `Vous arrivez parmi les ${LANCEMENT.places} premiers, vos ${LANCEMENT.credits} premières entreprises sont offertes. En échange, on vous demandera votre avis.` : `Vos ${OFFRES.gratuit.fiches} premières entreprises sont offertes, une seule fois.`} Sans carte bancaire.</p>
    {googleActif() && <AvecGoogle offre={offre} />}<Inscription offre={offre} />
    <p className="note">En créant un compte, vous acceptez les <Link href="/conditions">conditions d'utilisation</Link>. Vous en avez déjà un ? <Link href="/connexion">Se connecter</Link></p></div>;
}
