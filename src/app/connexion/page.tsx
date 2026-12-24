import Link from "next/link";
import { Bientot } from "@/composants/bientot";
import { baseBranchee } from "@/lib/db";
import { redirect } from "next/navigation";
import { AvecGoogle, Connexion } from "@/composants/champs";
import { charger, emailActif, googleActif } from "@/lib/reglages";
import { utilisateur } from "@/lib/session";
export const metadata = { title: "Se connecter" };
export default async function Page({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  if (!baseBranchee()) return <Bientot />;
  await charger();
  if (await utilisateur()) redirect("/recherche");
  const { google } = await searchParams;
  return <div className="etroit"><h1>Se connecter</h1>
    {google === "echec" && <p className="erreur" role="alert">La connexion avec Google n'a pas abouti. Réessayez, ou utilisez votre e-mail.</p>}
    {googleActif() && <AvecGoogle />}<Connexion />
    <p className="note">{emailActif() && <><Link href="/mot-de-passe-oublie">Mot de passe oublié</Link><br /></>}Pas encore de compte ? <Link href="/inscription">Créer un compte gratuit</Link></p></div>;
}
