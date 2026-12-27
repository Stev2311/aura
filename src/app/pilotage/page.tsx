import { sql, un } from "@/lib/db";
import { LIMITES } from "@/lib/config";
import { recherchesDuJour } from "@/lib/limites";
import { dateFr } from "@/lib/dates";
import { mesures } from "@/lib/mesures";
import { exigerAdmin } from "@/lib/session";
import { PRODUIT } from "@/lib/config";
import { adresseSite, charger, emailActif, googleActif, lire, paiementActif } from "@/lib/reglages";
import { iaActive } from "@/lib/claude";
import { ReglageClaude, ReglageEmploi, ReglageEmail, ReglageGoogle, ReglageStripe } from "@/composants/champs";
export const metadata = { title: "Pilotage", robots: { index: false } };

const Partie = ({ titre, actif, oui, children }: { titre: string; actif: boolean; oui: string; children: React.ReactNode }) =>
  <details className="reglage" open={!actif}><summary><h2>{titre}</h2><span className={actif ? "oui" : undefined}>{actif ? oui : "À relier"}</span></summary>{children}</details>;
export default async function Page() {
  await exigerAdmin();
  await charger(true);
  const n = (await un<{ c: number; p: number; fi: number }>("select count(*)::int c, count(*) filter (where offre<>'gratuit')::int p, coalesce(sum(utilises),0)::int fi from utilisateurs where email not like '%@flair.invalid' and email not like 'ancien-%'"))!;
  const suivi = await mesures(), part = (n: number, t: number) => `${t ? Math.round(n / t * 100) : 0} %`;
  const [avis, jour] = await Promise.all([sql<{ id: number; email: string; page: string; texte: string; cree: string; contact: string | null; suite: string | null }>("select a.id,u.email,a.page,a.texte,a.cree,a.contact,a.suite from avis a join utilisateurs u on u.id=a.utilisateur order by a.id desc limit 50"), recherchesDuJour()]);
  const test = lire("stripe_cle").includes("_test_");
  return <div className="etroit texte"><h1>Pilotage de Flair</h1>
    <p className="sous">Cette page n'est visible que par vous.</p>
    <dl className="infos"><div><dt>Comptes</dt><dd>{n.c}, dont {n.p} abonné{n.p > 1 ? "s" : ""}</dd></div><div><dt>Entreprises débloquées</dt><dd>{n.fi}</dd></div><div><dt>Recherches du jour</dt><dd>{jour} sur {LIMITES.recherchesTous} au maximum</dd></div></dl>
    <h2>Informations connues</h2><p className="sous">Sur les entreprises que Flair a vérifiées. Une ligne par jour.</p>
    {suivi.length ? <div className="mesures-jour"><table><thead><tr><th>Jour</th><th>Vérifiées</th><th>Téléphone</th><th>E-mail</th><th>Ventes</th><th>Salariés</th><th>Tout</th></tr></thead><tbody>{suivi.map((m) => <tr key={m.jour}><td>{dateFr(m.jour)}</td><td>{m.entreprises}</td>{[m.telephone, m.email, m.ventes, m.salaries, m.toutes].map((v, i) => <td key={i}>{part(v, m.entreprises)}</td>)}</tr>)}</tbody></table></div> : <p className="info">La première mesure arrive cette nuit.</p>}
    <h2>Avis reçus</h2>
    {avis.length ? <ul className="avis-recus">{avis.map((a) => <li key={a.id}><p>{a.texte}</p><small>{a.email}, {dateFr(a.cree)}, {a.suite ? `bilan, ${{ resultat: "a eu un résultat", sans_reponse: "contacté sans réponse", pas_encore: "n'a pas encore contacté" }[a.contact ?? ""] ?? ""}, ${{ solo: "veut Solo", pro: "veut Pro", agence: "veut Agence", non: "s'arrête" }[a.suite] ?? ""}` : `page ${a.page}`}</small></li>)}</ul> : <p className="info">Aucun avis pour l'instant. Ils arrivent ici dès qu'un utilisateur touche « Donner mon avis ».</p>}
    <h2>Services à relier</h2>
    <Partie titre="Connexion avec Google" actif={googleActif()} oui="Relié">
      <p>Dans Google Cloud, créez un client OAuth de type application Web, avec cette adresse de retour.</p>
      <p className="code">{adresseSite()}/api/google/retour</p>
      <ReglageGoogle id={lire("google_id")} pose={Boolean(lire("google_secret"))} /></Partie>
    <Partie titre="E-mails" actif={emailActif()} oui={lire("smtp_utilisateur")}>
      <p>L'adresse professionnelle qui envoie les confirmations et les mots de passe oubliés.</p>
      <ReglageEmail pose={Boolean(lire("smtp_passe"))} initial={{ utilisateur: lire("smtp_utilisateur"), nom: lire("smtp_nom") || PRODUIT.nom, hote: lire("smtp_hote"), port: lire("smtp_port") || "465" }} /></Partie>
    <Partie titre="Paiement avec Stripe" actif={paiementActif()} oui={test ? "Relié en mode essai" : "Relié"}>
      <p>Collez votre clé secrète. Les formules, les prix et la gestion des abonnements se créent tout seuls dans Stripe.</p>
      <ReglageStripe /></Partie>
    <Partie titre="Entreprises qui recrutent" actif={Boolean(lire("emploi_id") && lire("emploi_secret"))} oui="Relié">
      <p>Gratuit. Sur francetravail.io, créez une application, ajoutez l'API Offres d'emploi, puis collez ici ses deux identifiants.</p>
      <ReglageEmploi id={lire("emploi_id")} pose={Boolean(lire("emploi_secret"))} /></Partie>
    <Partie titre="Ciblage assisté" actif={iaActive()} oui="Activée"><p>Facultatif. Avec une clé, le choix des activités est plus fin.</p><ReglageClaude /></Partie></div>;
}
