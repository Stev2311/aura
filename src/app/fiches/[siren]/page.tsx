import Link from "next/link";
import { notFound } from "next/navigation";
import { un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { activite, codeConnu, nomEffectif } from "@/lib/naf";
import { anciennete, dateFr, joursDepuis } from "@/lib/dates";
import { phraseSignal, VIFS, type Raison } from "@/lib/score";
import { STATUTS, type Statut } from "@/lib/fiches";
import { budgetDe, phraseBudget } from "@/lib/budget";
import { besoinDe, CONSTATS } from "@/lib/besoin";
import { siteDeLigne, type LigneSite } from "@/lib/moteur";
import type { TypeSignal } from "@/lib/sources/types";
import { carreaux, Fenetre } from "@/composants/fenetre";
import { Bouton, Formulaire } from "@/composants/formulaire";
import { suivre } from "../../actions";
export const metadata = { title: "Fiche" };

type F = { siren: string; recherche: number | null; raisons: string; score: number; signal: TypeSignal; signal_date: string | null; source: string; statut: Statut; note: string; offre: string; nom: string; enseigne: string | null; ca: string | null; ca_annee: number | null; naf: string | null; naf25: string | null; adresse: string | null; ville: string | null; effectif: string | null; creation: string | null; maj: string; contact_source: string | null } & LigneSite;
export default async function Page({ params }: { params: Promise<{ siren: string }> }) {
  const u = await exiger();
  const { siren } = await params;
  const f = await un<F>("select f.*,e.nom,e.naf,e.naf25,e.adresse,e.ville,e.effectif,e.creation,e.maj,e.enseigne,e.ca,e.ca_annee,e.site_etat,e.site_url,e.site_constats,e.email,e.tel,e.contact_source from fiches f join entreprises e using(siren) where f.utilisateur=$1 and f.siren=$2", [u.id, siren]);
  if (!f) notFound();
  const j = joursDepuis(f.signal_date);
  const vif = VIFS.includes(f.signal);
  const budget = budgetDe({ siren: f.siren, nom: f.nom, naf: f.naf, naf25: f.naf25, adresse: f.adresse, codePostal: null, ville: f.ville, departement: null, effectif: f.effectif, creation: f.creation, enseigne: f.enseigne, ca: f.ca === null ? null : Number(f.ca), caAnnee: f.ca_annee, lat: null, lon: null });
  const site = siteDeLigne(f), besoin = besoinDe(f.offre);
  const verifier = `https://www.google.com/search?q=${encodeURIComponent(`${f.enseigne ?? f.nom} ${f.ville ?? ""}`)}`;
  const nomSource = f.source.includes("bodacc") ? "BODACC" : f.source.includes("francetravail") ? "France Travail" : "Annuaire des entreprises";
  return <div className="large">
    <p className="retour"><Link href={f.recherche ? `/recherche/${f.recherche}` : "/fiches"}>Retour à la liste</Link></p>
    <div className="fiche"><article>
      <div className="nom"><h1>{f.nom}</h1><Fenetre n={carreaux(f.score)} taille={44} /></div>
      <p className="signal grand">{vif ? <mark>{phraseSignal(f.signal)}</mark> : phraseSignal(f.signal)}{j !== null && `${vif ? "" : ","} ${anciennete(j).replace(/ /g, "\u00a0")}`}</p>
      <dl className="infos">
        <div><dt>Activité</dt><dd>{activite(codeConnu(f.naf, f.naf25))?.nom ?? "Non connue"}</dd></div>
        <div><dt>Adresse</dt><dd>{f.adresse ?? f.ville ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.adresse ?? f.ville ?? "")}`} target="_blank" rel="noreferrer">{f.adresse ?? f.ville}</a> : "Non connue"}</dd></div>
        {f.enseigne && f.enseigne.toLowerCase() !== f.nom.toLowerCase() && <div><dt>Enseigne</dt><dd>{f.enseigne}</dd></div>}
        {f.tel && <div><dt>Téléphone</dt><dd><a href={`tel:${f.tel.replace(/ /g, "")}`}>{f.tel}</a></dd></div>}
        {f.email && <div><dt>E-mail</dt><dd><a href={`mailto:${f.email}`}>{f.email}</a></dd></div>}
        <div><dt>Ventes</dt><dd>{phraseBudget(budget)}</dd></div>
        {(besoin || site?.etat === "trouve") && <div><dt>Site</dt><dd>{site?.url && site.etat !== "aucun" ? <a href={site.url} target="_blank" rel="noreferrer nofollow">{new URL(site.url).hostname.replace(/^www\./, "")}</a> : site?.etat === "aucun" ? "Aucun trouvé à son nom" : "Non vérifié"}{site?.etat === "possible" && ", à vérifier"}{site?.etat !== "trouve" && <>. <a href={verifier} target="_blank" rel="noreferrer">Vérifier sur Google</a></>}</dd></div>}
        <div><dt>Taille</dt><dd>{nomEffectif(f.effectif)}</dd></div>
        <div><dt>Création</dt><dd>{f.creation ? dateFr(f.creation) : "Non connue"}</dd></div>
        <div><dt>SIREN</dt><dd>{f.siren.replace(/(\d{3})(?=\d)/g, "$1 ")}</dd></div>
      </dl>
      {(f.tel || f.email) && <p className="note">Dites qui vous êtes, où vous avez trouvé l'entreprise, et arrêtez si elle le demande.</p>}
      {besoin && site?.etat === "trouve" && site.constats.length > 0 && <div className="constats"><h2>Ce qui manque à son site</h2><ul>{site.constats.map((c) => <li key={c}>{CONSTATS[c]}</li>)}</ul></div>}
    </article>
    <div className="agir">
      <section><h2>Suivi</h2>
        <Formulaire action={suivre} className="pile"><input type="hidden" name="siren" value={f.siren} />
          <label>Où en êtes-vous ?<select name="statut" defaultValue={f.statut} key={f.statut}>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Note<textarea name="note" rows={3} maxLength={2000} defaultValue={f.note} key={f.note} /></label>
          <Bouton attente="Enregistrement" genre="simple">Enregistrer le suivi</Bouton></Formulaire>
      </section>
    </div>
    <details className="pourquoi" open><summary><h2>Pourquoi cette entreprise</h2><span>{f.score} sur 100</span></summary>
      <table className="raisons"><tbody>{(JSON.parse(f.raisons) as Raison[]).map((r) => <tr key={r.texte}><th>{r.texte}</th><td>{r.points} points</td></tr>)}</tbody><tfoot><tr><th>Score</th><td>{f.score} sur 100</td></tr></tfoot></table>
      <p className="note">Source <a href={f.source} rel="noreferrer" target="_blank">{nomSource}</a>. Informations relevées le {dateFr(f.maj)}.{f.contact_source === "site" ? " Coordonnées lues sur son site." : f.contact_source === "osm" ? <> Coordonnées © les contributeurs d'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.</> : null}</p>
    </details></div></div>;
}
