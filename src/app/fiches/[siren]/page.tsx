import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { activite, codeConnu, nomEffectif } from "@/lib/naf";
import { anciennete, dateFr, joursDepuis } from "@/lib/dates";
import { phraseSignal, VIFS } from "@/lib/score";
import { STATUTS, type Statut } from "@/lib/fiches";
import { budgetDe, euros } from "@/lib/budget";
import { besoinDe, CONSTATS } from "@/lib/besoin";
import { approcher } from "@/lib/approche";
import { metierDe } from "@/lib/metiers";
import { Copier } from "@/composants/copier";
import { CATEGORIES, nomConvention, numeroTva, rentable, villeLisible, type Exercice } from "@/lib/identite";
import { completer, depuisBase, dirigeants, historique, siteDeLigne, type LigneSite } from "@/lib/moteur";
import type { TypeSignal } from "@/lib/sources/types";
import { autresResponsables, rueSeule, surCarte, surGoogle, surLinkedin } from "@/lib/sources/dirigeants";
import { Bouton, Formulaire } from "@/composants/formulaire";
import { suivre } from "../../actions";
export const metadata = { title: "Entreprise" };
export const maxDuration = 60;

type F = Parameters<typeof depuisBase>[0] & LigneSite & { recherche: number | null; offre: string; raisons: string; signal: TypeSignal; signal_date: string | null; source: string; statut: Statut; note: string; maj: string; contact_source: string | null; capital: string | number | null };
const lire = (id: number, siren: string) => un<F>("select f.recherche,f.offre,f.raisons,f.signal,f.signal_date,f.source,f.statut,f.note,e.* from fiches f join entreprises e using(siren) where f.utilisateur=$1 and f.siren=$2", [id, siren]);
const hote = (url: string) => new URL(url).hostname.replace(/^www\./, "");
const espacer = (n: string, re: RegExp) => n.replace(re, "$1 ").trim();

/** Les ventes, année par année. Une barre par exercice, la plus haute sert d'échelle. */
function Comptes({ comptes }: { comptes: Exercice[] }) {
  const max = Math.max(...comptes.map((c) => c.ca ?? 0));
  return <ol className="comptes">{[...comptes].reverse().map((c) => <li key={c.annee}><span className="colonne" aria-hidden="true">{c.ca !== null && <i style={{ height: `${Math.max(4, c.ca / max * 100)}%` }} />}</span>
    <b>{c.annee}</b><span>{c.ca === null ? "Non publié" : euros(c.ca)}</span>{c.resultat !== null && <small className={c.resultat < 0 ? "perte" : undefined}>{c.resultat < 0 ? "Perte" : "Bénéfice"} de {euros(Math.abs(c.resultat))}</small>}</li>)}</ol>;
}
async function Parcours({ siren }: { siren: string }) {
  const h = await historique(siren);
  if (!h) return <p className="note">Le bulletin officiel ne répond pas en ce moment. Revenez dans quelques minutes.</p>;
  if (!h.length) return <p className="note">Aucune annonce officielle trouvée.</p>;
  return <ol className="parcours">{h.slice(0, 12).map((x, i) => <li key={i}><a href={x.lien} target="_blank" rel="noreferrer">{x.texte}</a><span>{dateFr(x.date)}</span></li>)}</ol>;
}

/** Les personnes à demander, avec un lien direct vers chacune. */
async function AQui({ siren, nom, tel }: { siren: string; nom: string; tel: boolean }) {
  const d = await dirigeants(siren), autres = <a className="bouton simple" href={autresResponsables(nom)} target="_blank" rel="noreferrer">{d?.personnes.length ? "D'autres responsables sur LinkedIn" : "Ses responsables sur LinkedIn"}</a>;
  if (!d?.personnes.length) return <><p>{!d ? "Le registre officiel ne répond pas en ce moment. Revenez dans quelques minutes." : d.societes.length ? `Elle est dirigée par une autre société, ${d.societes.join(" et ")}. Aucun nom de personne n'est publié.` : "Le registre officiel ne donne aucun nom pour elle."} {tel ? "Demandez au standard qui s'occupe de votre sujet." : "Cherchez ses responsables sur LinkedIn."}</p>{autres}</>;
  return <><ul className="gens">{d.personnes.map((p) => <li key={p.nom}><span className="sigle" aria-hidden="true">{p.nom[0]}</span><div><b>{p.nom}</b><small>{p.via ? `${p.role} de ${p.via}, la société qui la dirige` : p.role}</small></div>
      <div className="voir"><a className="bouton simple" href={surLinkedin(p.nom, nom)} target="_blank" rel="noreferrer" aria-label={`Chercher ${p.nom} sur LinkedIn`}>LinkedIn</a><a className="bouton simple" href={surGoogle(p.nom, nom)} target="_blank" rel="noreferrer" aria-label={`Chercher ${p.nom} sur Google`}>Google</a></div></li>)}</ul>
    {tel && <p>Au téléphone, demandez {d.personnes[0]!.nom}.</p>}
    <p className="note">Noms publiés au registre national des entreprises. Si LinkedIn ne montre personne, essayez Google, tout le monde n'a pas de profil.</p>{autres}</>;
}

export default async function Page({ params }: { params: Promise<{ siren: string }> }) {
  const u = await exiger();
  const { siren } = await params;
  let f = await lire(u.id, siren);
  if (!f) notFound();
  if (!f.details) { await completer(siren, false); f = await lire(u.id, siren) ?? f; }
  const e = depuisBase(f), d = e.details, site = siteDeLigne(f), budget = budgetDe(e), gagne = rentable(d ?? null), j = joursDepuis(f.signal_date), vif = VIFS.includes(f.signal);
  const publie = await un<{ nom: string | null; reseaux: string | null; tel: string | null }>("select nom,reseaux,tel from joignables where siren=$1", [siren]);
  // Seulement ce que l'entreprise affiche elle-même. Les noms des dirigeants viennent du registre public, à chaque ouverture, et ne sont pas gardés ici. Rien n'est copié de LinkedIn
  const reseaux = [...(site?.plus?.reseaux ?? []), ...(publie?.reseaux ? JSON.parse(publie.reseaux) as { nom: string; url: string }[] : [])].filter((r, i, l) => l.findIndex((x) => x.nom === r.nom) === i);
  const auNom = publie?.tel === f.tel && publie?.nom ? publie.nom : e.enseigne ?? e.nom;
  const approche = approcher({ nom: auNom, signal: f.signal, date: f.signal_date, site, besoin: besoinDe(f.offre), metier: metierDe(f.offre), offre: f.offre, prenom: u.prenom, societe: u.societe, source: f.contact_source });
  const metier = activite(codeConnu(e.naf, e.naf25))?.nom;
  const resultat = d?.comptes.find((c) => c.resultat !== null && c.resultat !== 0);
  const nomLieu = e.enseigne ?? e.nom, rue = e.adresse ? rueSeule(e.adresse) : null, carte = surCarte(nomLieu, e.adresse, e.ville), google = `https://www.google.com/search?q=${encodeURIComponent(`${nomLieu} ${e.ville ?? ""}`)}`;
  const nomSource = f.source.includes("bodacc") ? "BODACC" : f.source.includes("francetravail") ? "France Travail" : "Annuaire des entreprises";
  const adresseSite = site?.url && site.etat !== "aucun" ? site.url : null;
  return <div className="large">
    <p className="retour"><Link href={f.recherche ? `/recherche/${f.recherche}` : "/fiches"}>Retour à la liste</Link></p>
    <div className="fiche"><header className="identite"><span className="sigle" aria-hidden="true">{e.nom[0]}</span><h1>{e.nom}</h1>
        <p className="grand">{metier ?? "Activité non connue"}, {villeLisible(e.ville)}{e.enseigne && e.enseigne.toLowerCase() !== e.nom.toLowerCase() && <>. Enseigne {e.enseigne}</>}</p>
        <p className="signal grand">{vif ? <mark>{phraseSignal(f.signal)}</mark> : phraseSignal(f.signal)}{j !== null && `${vif ? "" : ","} ${anciennete(j).replace(/ /g, "\u00a0")}`}</p>
        {site?.plus?.presentation && <blockquote>{site.plus.presentation}<cite>Lu sur son site</cite></blockquote>}</header>
    <section className="contact"><h2>La joindre</h2>
      <div className="joindre">
        {f.tel && <a href={`tel:${f.tel.replace(/ /g, "")}`}><small>Ligne fixe, {auNom}</small><b>{f.tel}</b></a>}
        {f.email && <a href={`mailto:${f.email}`}><small>Boîte générale de l'entreprise</small><b>{f.email}</b></a>}
        {adresseSite && <a href={adresseSite} target="_blank" rel="noreferrer nofollow"><small>{site!.etat === "possible" ? "Site à vérifier" : "Son site"}</small><b>{hote(adresseSite)}</b></a>}
        <a href={carte} target="_blank" rel="noreferrer"><small>Voir sur Google Maps</small><b>{rue ?? villeLisible(e.ville)}</b></a>
        {!f.tel && !f.email && <a href={google} target="_blank" rel="noreferrer"><small>Aucun contact publié</small><b>Chercher sur Google</b></a>}
      </div>
      {rue && <p className="note">Si Google Maps en montre plusieurs, la bonne est celle qui a cette adresse.</p>}
      {reseaux.length > 0 && <p className="liens-joindre">{reseaux.map((r) => <a key={r.nom} href={r.url} target="_blank" rel="noreferrer nofollow">Son {r.nom}</a>)}</p>}
      {(f.tel || f.email) && <p className="note">Dites qui vous êtes et où vous avez trouvé l'entreprise. Si elle ne veut plus être contactée, arrêtez et notez-le dans le suivi.</p>}
      <h2 className="suite">À qui parler</h2><Suspense fallback={<p className="note" role="status">Recherche des responsables</p>}><AQui siren={siren} nom={nomLieu} tel={Boolean(f.tel)} /></Suspense>
    </section>
    <article>

      <section className="bloc"><h2>Pourquoi elle peut avoir besoin de vous maintenant</h2><ul className="points">{approche.pourquoi.map((r) => <li key={r}>{r}</li>)}</ul></section>

      <section className="bloc approche"><h2>Pour commencer</h2>
        <div><div className="ligne"><p><b>Au téléphone</b></p><Copier texte={approche.appel} /></div><blockquote>{approche.appel}</blockquote></div>
        <div><div className="ligne"><p><b>Par e-mail</b></p>{f.email ? <a className="bouton simple" href={`mailto:${f.email}?subject=${encodeURIComponent(approche.sujet)}&body=${encodeURIComponent(approche.message)}`}>Ouvrir dans ma boîte</a> : <Copier texte={approche.message} />}</div><blockquote>{approche.message}</blockquote></div>
        <p className="note">Un point de départ, à mettre avec vos mots.</p></section>

      <section className="bloc"><h2>Ses chiffres</h2>
        {(d?.comptes.length ?? 0) > 1 && <Comptes comptes={d!.comptes} />}
        <dl className="faits">
          <div><dt>Ventes</dt><dd>{!budget ? "Pas encore connues" : budget.publie ? `${euros(budget.ca)} en ${budget.annee}` : `Environ ${euros(budget.ca)} par an`}{budget && !budget.publie && <small>Estimé d'après l'effectif</small>}</dd></div>
          {gagne !== null && resultat && <div><dt>Résultat</dt><dd>{gagne ? "Bénéfice" : "Perte"} de {euros(Math.abs(resultat.resultat!))}<small>Exercice {resultat.annee}</small></dd></div>}
          <div><dt>Salariés</dt><dd>{nomEffectif(e.effectif)}{d?.effectifAnnee && e.effectif && e.effectif !== "NN" && <small>Relevé en {d.effectifAnnee}</small>}</dd></div>
          {d?.etablissements != null && <div><dt>Adresses ouvertes</dt><dd>{d.etablissements}</dd></div>}
        </dl></section>

      <section className="bloc"><h2>Son site</h2>
        {site?.etat === "trouve" ? <>
          <dl className="faits"><div><dt>Adresse</dt><dd><a href={site.url!} target="_blank" rel="noreferrer nofollow">{hote(site.url!)}</a></dd></div>
            {(site.plus?.outils.length ?? 0) > 0 && <div><dt>Outils repérés</dt><dd>{site.plus!.outils.join(", ")}</dd></div>}
            {(site.plus?.reseaux.length ?? 0) > 0 && <div><dt>Réseaux sociaux</dt><dd className="liens">{site.plus!.reseaux.map((r) => <a key={r.nom} href={r.url} target="_blank" rel="noreferrer nofollow">{r.nom}</a>)}</dd></div>}</dl>
          {site.constats.length ? <ul className="points">{site.constats.map((c) => <li key={c}>{CONSTATS[c]}</li>)}</ul> : <p>Il est sécurisé, adapté au téléphone et bien décrit pour Google.</p>}</>
        : <p>{site?.etat === "aucun" ? "Aucun site trouvé à son nom." : site?.etat === "possible" ? <>Un site porte ce nom, sans preuve que ce soit le sien. <a href={site.url!} target="_blank" rel="noreferrer nofollow">{hote(site.url!)}</a>.</> : "Son site n'a pas pu être vérifié."} <a href={google} target="_blank" rel="noreferrer">Vérifier sur Google</a></p>}</section>

      <section className="bloc"><h2>Son parcours</h2><Suspense fallback={<p className="note" role="status">Lecture des annonces officielles</p>}><Parcours siren={siren} /></Suspense></section>

      <section className="bloc"><h2>Son identité</h2><dl className="faits">
        <div><dt>Création</dt><dd>{e.creation ? dateFr(e.creation) : "Non connue"}</dd></div>
        {d?.installation && d.installation !== e.creation && <div><dt>À cette adresse depuis</dt><dd>{dateFr(d.installation)}</dd></div>}
        {f.capital && <div><dt>Capital de départ</dt><dd>{euros(Number(f.capital))}</dd></div>}
        {d?.forme && <div><dt>Forme</dt><dd>{d.forme}</dd></div>}
        {d?.categorie && CATEGORIES[d.categorie] && <div><dt>Catégorie</dt><dd>{CATEGORIES[d.categorie]}</dd></div>}
        <div><dt>SIREN</dt><dd>{espacer(e.siren, /(\d{3})(?=\d)/g)}</dd></div>
        {d?.siret && <div><dt>SIRET du siège</dt><dd>{d.siret.replace(/(\d{3})(\d{3})(\d{3})(\d{5})/, "$1 $2 $3 $4")}</dd></div>}
        <div><dt>TVA</dt><dd>{numeroTva(e.siren)}</dd></div>
        {e.naf && <div><dt>Code d'activité</dt><dd>{e.naf}</dd></div>}
        {(d?.conventions.length ?? 0) > 0 && <div><dt>Convention collective</dt><dd>{d!.conventions.map(nomConvention).join(", ")}</dd></div>}
        {(d?.labels.length ?? 0) > 0 && <div><dt>Labels</dt><dd>{d!.labels.join(", ")}</dd></div>}
      </dl></section>

      <p className="note">Trouvée dans <a href={f.source} rel="noreferrer" target="_blank">{nomSource}</a>. <a href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${e.siren}`} target="_blank" rel="noreferrer">Voir sa page officielle</a>. Informations relevées le {dateFr(f.maj)}.{f.contact_source === "site" ? " Coordonnées lues sur son site." : f.contact_source === "osm" ? <> Coordonnées © les contributeurs d'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.</> : f.contact_source === "rge" ? " Coordonnées publiées par l'ADEME, dans la liste des professionnels certifiés RGE." : null}</p>
    </article>
    <div className="agir">
      <section><h2>Suivi</h2>
        <Formulaire action={suivre} className="pile"><input type="hidden" name="siren" value={e.siren} />
          <label>Où en êtes-vous ?<select name="statut" defaultValue={f.statut} key={f.statut}>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Mes remarques<textarea name="note" rows={4} maxLength={2000} defaultValue={f.note} key={f.note} /></label>
          <Bouton attente="Enregistrement" genre="simple">Enregistrer le suivi</Bouton></Formulaire>
      </section>
    </div></div></div>;
}
