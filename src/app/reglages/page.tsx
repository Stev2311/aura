import Link from "next/link";
import { un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { OFFRES, PAYANTES } from "@/lib/config";
import { dateFr } from "@/lib/dates";
import { DEPARTEMENTS } from "@/lib/departements";
import { parJour, recherchesRestantes } from "@/lib/limites";
import { charger, emailActif, paiementActif } from "@/lib/reglages";
import { offreFondateur } from "@/lib/lancement";
import { Formules } from "@/composants/fondateur";
import { deconnecter } from "../actions";
import { Abonner, Gerer, Renvoyer, Suppression } from "@/composants/champs";
import { MonActivite, MonAdresse, MonPasse, MonProfil, AutresAppareils } from "@/composants/reglages";
export const metadata = { title: "Réglages" };

const Partie = ({ id, titre, texte, children }: { id: string; titre: string; texte: string; children: React.ReactNode }) =>
  <section className="partie" id={id} aria-labelledby={`t-${id}`}><div><h2 id={`t-${id}`}>{titre}</h2><p>{texte}</p></div><div className="panneau">{children}</div></section>;
export default async function Page({ searchParams }: { searchParams: Promise<{ paiement?: string }> }) {
  const u = await exiger();
  await charger();
  const { paiement } = await searchParams, o = OFFRES[u.offre as keyof typeof OFFRES] ?? OFFRES.gratuit;
  const [restantes, appareils] = await Promise.all([recherchesRestantes(u), un<{ n: number }>("select count(*)::int n from sessions where utilisateur=$1 and expire>$2", [u.id, Date.now()])]);
  const fondateur = offreFondateur(u), autres = (appareils?.n ?? 1) - 1;
  return <div className="large reglages"><h1>Réglages</h1>
    {paiement === "ok" && <p className="reussite" role="status">{u.abonnement ? `Merci, la formule ${o.nom} est active.` : "Merci, votre paiement est bien parti. Vos crédits arrivent d'ici une minute, rechargez cette page."}</p>}
    <Partie id="profil" titre="Profil" texte="Comment Flair s'adresse à vous."><MonProfil prenom={u.prenom ?? ""} societe={u.societe ?? ""} /></Partie>
    <Partie id="activite" titre="Votre activité" texte="Ce qui est déjà rempli quand vous lancez une recherche. Vous pouvez toujours le changer sur le moment."><MonActivite offre={u.offre_defaut ?? ""} zone={u.zone_defaut ? JSON.parse(u.zone_defaut) as string[] : []} profil={u.profil_defaut ?? "toutes"} departements={DEPARTEMENTS} /></Partie>
    <Partie id="formule" titre="Formule et crédits" texte="1 crédit débloque le nom et le contact d'une entreprise. Chercher ne coûte aucun crédit.">
      <dl className="faits"><div><dt>Formule</dt><dd>{o.nom}{u.abonnement_fin && <small>Jusqu'au {dateFr(u.abonnement_fin)}</small>}</dd></div><div><dt>Crédits restants</dt><dd>{u.credits - u.utilises} sur {u.credits}</dd></div><div><dt>Recherches du jour</dt><dd>Encore {restantes} sur {parJour(u)}</dd></div></dl>
      {u.abonnement ? <Gerer /> : fondateur ? <><p className="sous">Vous êtes parmi les 50 premiers. Votre code vous donne {fondateur.remise} % de remise tant que vous restez abonné, à utiliser jusqu'au {fondateur.fin}.</p><Formules o={fondateur} /></> : paiementActif() ? <div className="formules">{PAYANTES.map((k) => <div key={k}><p><b>{OFFRES[k].nom}</b><span>{OFFRES[k].fiches} crédits par mois, {OFFRES[k].prix} € par mois, sans engagement. {OFFRES[k].pour}</span></p><Abonner offre={k} nom={OFFRES[k].nom} genre={k === "pro" ? "plein" : "simple"} /></div>)}</div>
        : <p className="note">Les formules payantes ne sont pas encore ouvertes. Rien ne vous sera facturé.</p>}</Partie>
    <Partie id="connexion" titre="Connexion et sécurité" texte="Votre adresse, votre mot de passe et vos appareils.">
      {!u.verifie && emailActif() && <div className="info"><p>Votre adresse n'est pas encore confirmée. Regardez aussi dans vos indésirables.</p><Renvoyer /></div>}
      {u.aPasse ? <><MonAdresse email={u.email} /><MonPasse /></> : <p>Vous vous connectez avec Google, avec l'adresse {u.email}. Elle se change chez Google.</p>}
      <div className="ligne"><p><b>{autres > 0 ? `Connecté sur ${autres} autre${autres > 1 ? "s" : ""} appareil${autres > 1 ? "s" : ""}` : "Connecté sur cet appareil seulement"}</b></p>{autres > 0 && <AutresAppareils />}</div>
      <div className="ligne"><p><b>Se déconnecter</b><small>De cet appareil</small></p><form action={deconnecter}><button className="bouton simple">Se déconnecter</button></form></div></Partie>
    <Partie id="donnees" titre="Vos données" texte="Elles vous appartiennent. Vous pouvez les emporter ou tout effacer.">
      <div className="ligne"><p><b>Télécharger mes entreprises</b><small>Un fichier pour Excel, avec votre suivi et vos remarques</small></p><a className="bouton simple" href="/fiches/export">Télécharger</a></div>
      <details><summary>Supprimer mon compte</summary><p>Vos recherches, les entreprises débloquées et vos notes seront effacées tout de suite et pour toujours. {u.abonnement && "Votre abonnement sera arrêté. "}Téléchargez votre liste avant si vous voulez la garder.</p><Suppression aPasse={u.aPasse} /></details></Partie>
    <nav className="legal" aria-label="Informations"><Link href="/conditions">Conditions d'utilisation</Link><Link href="/confidentialite">Données personnelles</Link><Link href="/mentions-legales">Mentions légales</Link></nav></div>;
}
