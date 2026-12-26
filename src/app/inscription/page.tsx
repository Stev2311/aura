import Link from "next/link";
import { Bientot } from "@/composants/bientot";
import { baseBranchee } from "@/lib/db";
import { redirect } from "next/navigation";
import { AvecGoogle, Inscription } from "@/composants/champs";
import { charger, googleActif } from "@/lib/reglages";
import { utilisateur } from "@/lib/session";
export const metadata = { title: "Créer un compte" };
export default async function Page({ searchParams }: { searchParams: Promise<{ offre?: string | string[] }> }) {
  if (!baseBranchee()) return <Bientot />;
  await charger();
  const p = await searchParams;
  const offre = typeof p.offre === "string" ? p.offre.slice(0, 300) : "";
  if (await utilisateur()) redirect(offre ? `/recherche?offre=${encodeURIComponent(offre)}` : "/recherche");
  return <div className="etroit"><h1>Créer votre compte</h1><p>Vos 10 premières entreprises sont offertes, une seule fois, sans carte bancaire.</p>
    {googleActif() && <AvecGoogle offre={offre} />}<Inscription offre={offre} />
    <p className="note">En créant un compte, vous acceptez les <Link href="/conditions">conditions d'utilisation</Link>. Vous en avez déjà un ? <Link href="/connexion">Se connecter</Link></p></div>;
}
