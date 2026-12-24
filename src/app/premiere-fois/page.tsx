import Link from "next/link";
import { tx } from "@/lib/db";
import { jetonValable } from "@/lib/jetons";
import { PremierAcces } from "@/composants/champs";
export const metadata = { title: "Premier accès", robots: { index: false }, referrer: "no-referrer" as const };
export default async function Page({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  const bon = typeof jeton === "string" && (await tx((t) => jetonValable(t, "admin", jeton)));
  return <div className="etroit"><h1>Bienvenue chez vous</h1>
    {bon ? <><p>Créez votre compte administrateur. Vous pourrez ensuite relier Google, votre e-mail et Stripe.</p><PremierAcces jeton={jeton} /></>
      : <><p>Ce lien a expiré ou a déjà servi. Si vous avez déjà votre compte, connectez-vous.</p><Link className="bouton plein" href="/connexion">Se connecter</Link></>}</div>;
}
