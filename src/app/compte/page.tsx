import Link from "next/link";
import { exiger } from "@/lib/session";
import { OFFRES } from "@/lib/config";
import { dateFr } from "@/lib/dates";
import { charger, emailActif, paiementActif } from "@/lib/reglages";
import { deconnecter } from "../actions";
import { Abonner, Gerer, Renvoyer, Suppression } from "@/composants/champs";
export const metadata = { title: "Compte" };
export default async function Page({ searchParams }: { searchParams: Promise<{ paiement?: string }> }) {
  const u = await exiger();
  await charger();
  const { paiement } = await searchParams;
  const o = OFFRES[u.offre as keyof typeof OFFRES] ?? OFFRES.gratuit;
  return <div className="etroit"><h1>Votre compte</h1>
    {paiement === "ok" && <p className="reussite" role="status">{u.abonnement ? `Merci, la formule ${o.nom} est active.` : "Merci, votre paiement est bien parti. Vos entreprises arrivent d'ici une minute, rechargez cette page."}</p>}
    <dl className="infos"><div><dt>E-mail</dt><dd>{u.email}</dd></div><div><dt>Formule</dt><dd>{o.nom}{u.abonnement_fin && `, jusqu'au ${dateFr(u.abonnement_fin)}`}</dd></div><div><dt>Crédits restants</dt><dd>{u.credits - u.utilises} sur {u.credits}<small>1 crédit débloque une entreprise</small></dd></div></dl>
    {!u.verifie && emailActif() && <div className="info"><p>Votre adresse n'est pas encore confirmée. Regardez aussi dans vos indésirables.</p><Renvoyer /></div>}
    {u.abonnement ? <Gerer /> : paiementActif() ? <section className="formules"><h2>Avoir plus de crédits</h2>
      <p>Sans engagement. Vous arrêtez quand vous voulez.</p>
      {(["solo", "pro"] as const).map((k) => <div key={k}><p><b>{OFFRES[k].nom}</b><span>{OFFRES[k].fiches} crédits par mois, {OFFRES[k].prix} € par mois</span></p><Abonner offre={k} nom={OFFRES[k].nom} genre={k === "solo" ? "plein" : "simple"} /></div>)}</section>
      : <p className="note">Les abonnements Solo et Pro arrivent bientôt.</p>}
    <form action={deconnecter}><button className="bouton simple">Se déconnecter</button></form>
    <details><summary>Supprimer mon compte</summary><p>Vos recherches, les entreprises débloquées et vos notes seront effacées tout de suite et pour toujours. {u.abonnement && "Votre abonnement sera arrêté. "}Téléchargez votre liste avant si vous voulez la garder.</p><Suppression aPasse={Boolean(u.aPasse)} /></details>
    <nav className="legal" aria-label="Informations"><Link href="/confidentialite">Données personnelles</Link><Link href="/conditions">Conditions</Link><Link href="/mentions-legales">Mentions légales</Link><Link href="/retrait">Retirer une entreprise</Link></nav></div>;
}
