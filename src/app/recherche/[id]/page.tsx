import Link from "next/link";
import { notFound } from "next/navigation";
import { reparer, sql, un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { activite, ACTIVITES, codeConnu } from "@/lib/naf";
import { nomDepartement } from "@/lib/departements";
import { anciennete, dateFr, joursDepuis } from "@/lib/dates";
import { phraseSignal, VIFS } from "@/lib/score";
import { TOUTES } from "@/lib/metiers";
import { REGLAGES } from "@/lib/config";
import { charger, paiementActif } from "@/lib/reglages";
import { siteDeLigne, type LigneSite, type Recherche } from "@/lib/moteur";
import { besoinDe, phraseSite } from "@/lib/besoin";
import { euros } from "@/lib/budget";
import type { TypeSignal } from "@/lib/sources/types";
import { Actualiser } from "@/composants/champs";
import { Activites } from "@/composants/activites";
import { carreaux, Fenetre } from "@/composants/fenetre";
import { Bouton, Formulaire } from "@/composants/formulaire";
import { debloquerFiche, lancerRecherche } from "../../actions";
/** Une recherche lit des centaines d'annonces : on laisse cinq minutes. */
export const maxDuration = 300;
export const metadata = { title: "Résultats" };

type Ligne = { siren: string; score: number; signal: TypeSignal; signal_date: string | null; naf: string | null; naf25: string | null; ville: string | null; code_postal: string | null; nom: string; ouverte: number } & LigneSite;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await exiger();
  const { id } = await params;
  await charger();
  await reparer();
  const r = await un<Recherche>("select * from recherches where id=$1 and utilisateur=$2", [Number(id), u.id]);
  if (!r) notFound();
  const codes = JSON.parse(r.codes) as string[];
  const lieux = (JSON.parse(r.departements) as string[]).map(nomDepartement).join(", ");

  if (r.etat === "brouillon" || r.etat === "echec") {
    return <div className="large moyen"><h1>Qui contacter ?</h1>
      <p className="rappel">{r.offre}<span>{lieux}{r.prix ? `, vente à ${euros(r.prix)}` : ""}</span></p>
      {r.erreur && <p className="erreur" role="alert">{r.erreur}</p>}
      <Formulaire action={lancerRecherche} className="pile"><input type="hidden" name="id" value={r.id} />
        <p>{codes.length ? "Voici les activités les plus proches de votre offre. Touchez celles que vous voulez retirer." : "Choisissez qui viser. Touchez « Toutes les activités » si votre offre convient à n'importe quelle entreprise."}</p>
        <Activites toutes={[{ code: TOUTES, nom: "Toutes les activités" }, ...ACTIVITES.map(({ code, nom }) => ({ code, nom }))]} proposees={codes} />
      </Formulaire></div>;
  }

  if (r.etat === "en_cours") return <div className="large moyen"><Actualiser /><h1>Lecture des annonces en cours</h1>
    <p className="rappel">{r.offre}<span>{lieux}{r.prix ? `, vente à ${euros(r.prix)}` : ""}</span></p>
    <div className="lecture" aria-hidden="true"><i /><i /><i /><i /><i /></div>
    <p role="status">Flair lit les annonces, puis vérifie les entreprises une par une. Cela peut prendre jusqu'à cinq minutes. Vous pouvez quitter cette page, la recherche continue et vous la retrouverez dans vos recherches.</p></div>;

  const lignes = await sql<Ligne>(`select x.siren,x.score,x.signal,x.signal_date,e.naf,e.naf25,e.ville,e.code_postal,e.nom,e.site_etat,e.site_url,e.site_constats,
    exists(select 1 from fiches f where f.utilisateur=$1 and f.siren=x.siren) ouverte
    from resultats x join entreprises e using(siren) where x.recherche=$2 order by x.score desc, x.signal_date desc, x.siren limit $3`, [u.id, r.id, REGLAGES.resultatsAffiches]);
  const publics = await sql<{ id: string; objet: string; acheteur: string; limite: string; lien: string }>("select id,objet,acheteur,limite,lien from marches where recherche=$1 and limite >= $2 order by limite limit 8", [r.id, new Date().toISOString().slice(0, 10)]);
  const reste = u.credits - u.utilises, besoin = besoinDe(r.offre);
  return <div className="large">
    <div className="entete"><div><h1>{lignes.length ? `${lignes.length} entreprise${lignes.length > 1 ? "s" : ""} à regarder` : "Aucune entreprise trouvée"}</h1>
      <p className="rappel">{r.offre}<span>{lieux}{r.prix ? `, vente à ${euros(r.prix)}` : ""}</span></p></div>
      <p className="solde"><b>{reste}</b> client{reste > 1 ? "s" : ""} à ouvrir</p></div>
    {r.erreur && <p className="erreur" role="alert">{r.erreur}</p>}
    {!lignes.length && <p>Aucune entreprise ne correspond à ces activités dans ces départements. <Link href="/recherche">Élargissez avec d'autres activités ou un département voisin.</Link></p>}
    {reste === 0 && lignes.length > 0 && <p className="info">Vous avez ouvert vos {u.credits} clients. Vous les retrouvez dans <Link href="/fiches">vos clients</Link>. {u.offre === "gratuit" && paiementActif() && <Link href="/compte">En avoir plus</Link>}</p>}
    <ul className="annonces">{lignes.map((l) => {
      const j = joursDepuis(l.signal_date);
      const vif = VIFS.includes(l.signal);
      const phrase = phraseSignal(l.signal), site = siteDeLigne(l), manque = site && phraseSite(site, besoin);
      return <li key={l.siren} className={l.ouverte ? "ouverte" : undefined}>
        <Fenetre n={carreaux(l.score)} taille={34} />
        <div className="quoi"><h2>{l.ouverte ? <Link href={`/fiches/${l.siren}`}>{l.nom}</Link> : activite(codeConnu(l.naf, l.naf25))?.nom ?? "Entreprise"}</h2>
          <p>{l.ouverte ? `${activite(codeConnu(l.naf, l.naf25))?.nom}, ` : ""}{l.ville ?? "Ville non connue"}{l.code_postal ? `, ${l.code_postal}` : ""}</p></div>
        <p className="signal">{manque && <mark className="besoin">{manque}</mark>}{vif ? <mark>{phrase}</mark> : phrase}{j !== null && `${vif ? "" : ","} ${anciennete(j).replace(/ /g, "\u00a0")}`}</p>
        <p className="score"><b>{l.score}</b> sur 100</p>
        {l.ouverte ? <Link className="bouton simple" href={`/fiches/${l.siren}`}>Ouvrir la fiche</Link>
          : reste > 0 ? <Formulaire action={debloquerFiche}><input type="hidden" name="recherche" value={r.id} /><input type="hidden" name="siren" value={l.siren} /><Bouton attente="Ouverture">Débloquer</Bouton></Formulaire>
          : <span className="note">Quota atteint</span>}
      </li>; })}</ul>
    {publics.length > 0 && <section className="publics"><h2>Ils le demandent déjà</h2><p>Des acheteurs publics cherchent en ce moment ce type de service. C'est offert, hors de vos clients.</p>
      <ul>{publics.map((m) => <li key={m.id}><a href={m.lien} target="_blank" rel="noreferrer">{m.objet}</a><span>{m.acheteur}. Réponse avant le {dateFr(m.limite)}</span></li>)}</ul><p className="note">Source BOAMP</p></section>}</div>;
}
