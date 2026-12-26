import Link from "next/link";
import { un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { OFFRES } from "@/lib/config";
import { etatFondateur, lePrix } from "@/lib/fondateur";
import { charger, paiementActif } from "@/lib/reglages";
import { Abonner } from "@/composants/champs";
import { Bilan } from "@/composants/bilan";
export const metadata = { title: "Votre bilan" };
export default async function Page() {
  const u = await exiger(); await charger();
  const fait = await un<{ suite: string }>("select suite from avis where utilisateur=$1 and page='/bilan' order by id desc limit 1", [u.id]), choix = fait?.suite === "solo" || fait?.suite === "pro" ? fait.suite : null;
  if (fait) return <div className="etroit"><h1>Merci{u.prenom ? ` ${u.prenom}` : ""}</h1><p>Votre avis est bien arrivé. C'est avec lui qu'on décide quoi améliorer.</p>
    {choix ? paiementActif() ? <><p>Il reste à ouvrir votre formule {OFFRES[choix].nom}.</p><Abonner offre={choix} nom={OFFRES[choix].nom} /></> : <p className="info">La formule {OFFRES[choix].nom} n'est pas encore ouverte. Vous serez parmi les premiers prévenus, et rien n'est débité d'ici là.</p>
      : <p className="info">Votre compte reste ouvert et gratuit. Vos entreprises et votre suivi ne bougent pas.</p>}
    <Link className="bouton simple" href="/fiches">Voir mes entreprises</Link></div>;
  const remise = etatFondateur(u).remise, reste = u.credits - u.utilises;
  return <div className="etroit texte"><h1>{reste ? "Votre avis sur Flair" : `Vos ${u.credits} crédits sont utilisés`}</h1><p>Trois questions, une minute. Que vous continuiez ou non, votre réponse compte autant.</p>
    <Bilan solo={`${OFFRES.solo.fiches} crédits par mois, ${lePrix("solo", remise)}`} pro={`${OFFRES.pro.fiches} crédits par mois, ${lePrix("pro", remise)}`} ouvert={paiementActif()} /></div>;
}
