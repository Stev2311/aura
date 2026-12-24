import Link from "next/link";
import { redirect } from "next/navigation";
import { OFFRES, PRODUIT } from "@/lib/config";
import { utilisateur } from "@/lib/session";
import { charger, paiementActif } from "@/lib/reglages";

const AVIS = [
  ["Studio Marée", "Angoulême", "Installation de studio photo. Ouverture d'un établissement secondaire."],
  ["La Table du Quai", "Cognac", ""],
  ["Transports Vigier", "Jarnac", "Transfert du siège social au 14 rue de l'Exemple."],
  ["Garage des Tilleuls", "Saintes", "Modification du capital, porté à 20 000 euros."],
] as const;

export default async function Accueil() {
  await charger();
  if (await utilisateur()) redirect("/recherche");
  return <>
    <section className="ouverture large">
      <div className="dire">
        <h1>Trouvez les entreprises qui viennent d'ouvrir près de chez vous</h1>
        <p className="chapo">Dites ce que vous vendez. {PRODUIT.nom} lit les annonces officielles et vous donne des fiches claires, avec la raison de contacter chaque entreprise.</p>
        <form action="/inscription" className="essai">
          <label htmlFor="offre">Qu'est-ce que vous vendez ?</label>
          <div><input id="offre" name="offre" maxLength={300} placeholder="Des sites pour les restaurants" /><button className="bouton plein">Trouver 10 entreprises</button></div>
          <small>10 fiches gratuites, sans carte bancaire</small>
        </form>
      </div>
      <figure className="gazette">
        <figcaption>Exemple avec des entreprises inventées</figcaption>
        {AVIS.map(([nom, ville, texte]) => texte
          ? <p key={nom} className="avis"><b>{nom}</b>, {ville}. {texte}</p>
          : <div key={nom} className="avis retenu">
              <p><b>{nom}</b>, {ville}. <mark>Vient d'être immatriculée</mark>, il y a 4 jours. Restauration traditionnelle.</p>
              <dl><div><dt>Pourquoi elle</dt><dd>Restaurant tout neuf, l'activité que vous visez</dd></div><div><dt>Taille</dt><dd>1 ou 2 salariés</dd></div><div><dt>Score</dt><dd>100 sur 100</dd></div></dl>
            </div>)}
      </figure>
    </section>

    <section className="bande"><div className="large">
      <h2>De votre offre à la fiche</h2>
      <ol className="etapes">
        <li><h3>Vous décrivez votre offre</h3><p>Une phrase suffit. On vous propose les activités à viser, vous gardez celles qui vous parlent.</p></li>
        <li><h3>On lit les sources officielles</h3><p>Créations, reprises et entreprises installées, dans les départements que vous choisissez.</p></li>
        <li><h3>Vous débloquez les bonnes</h3><p>Avant de débloquer, vous voyez l'activité, la ville, la raison et le score.</p></li>
      </ol>
    </div></section>

    <section className="large savoir">
      <h2>Ce que contient une fiche, et ce qu'elle ne contient pas</h2>
      <div className="deux">
        <div><h3>Dedans</h3><ul><li>Le nom, l'activité et l'adresse de l'entreprise</li><li>Sa taille et sa date de création</li><li>L'événement récent, avec le lien vers sa source</li><li>Un premier message à relire et à envoyer vous-même</li></ul></div>
        <div><h3>Jamais dedans</h3><ul><li>Un numéro de téléphone</li><li>Le nom ou l'e-mail personnel d'un dirigeant</li><li>Un entrepreneur individuel ou une association</li><li>Une entreprise qui a demandé à ne plus apparaître</li></ul></div>
      </div>
    </section>

    <section className="bande"><div className="large">
      <h2>Tarifs</h2>
      <table className="tarifs"><thead><tr><th>Formule</th><th>Fiches</th><th>Prix</th></tr></thead><tbody>
        {Object.values(OFFRES).map((o) => <tr key={o.nom}><th>{o.nom}</th><td>{o.fiches} {o.prix ? "par mois" : "au total"}</td><td>{o.prix ? `${o.prix} € par mois` : "0 €"}</td></tr>)}
      </tbody></table>
      <p className="note">{paiementActif() ? "Sans engagement. Vous arrêtez quand vous voulez depuis votre compte, et vos fiches débloquées restent à vous." : "La formule gratuite est ouverte. Les abonnements arrivent bientôt."}</p>
      <Link className="bouton plein" href="/inscription">Créer mon compte gratuit</Link>
    </div></section>
  </>;
}
