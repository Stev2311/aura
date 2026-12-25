import Link from "next/link";
import { notFound } from "next/navigation";
import { sql, un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { activite, ACTIVITES, codeConnu } from "@/lib/naf";
import { nomDepartement } from "@/lib/departements";
import { anciennete, joursDepuis } from "@/lib/dates";
import { phraseSignal } from "@/lib/score";
import { REGLAGES } from "@/lib/config";
import { charger, paiementActif } from "@/lib/reglages";
import type { Recherche } from "@/lib/moteur";
import type { TypeSignal } from "@/lib/sources/types";
import { Actualiser } from "@/composants/champs";
import { Bouton, Formulaire } from "@/composants/formulaire";
import { debloquerFiche, lancerRecherche } from "../../actions";
/** Une recherche lit des centaines d'annonces : on laisse cinq minutes. */
export const maxDuration = 300;
export const metadata = { title: "Résultats" };

type Ligne = { siren: string; score: number; signal: TypeSignal; signal_date: string | null; naf: string | null; naf25: string | null; ville: string | null; code_postal: string | null; nom: string; ouverte: number };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await exiger();
  const { id } = await params;
  await charger();
  const r = await un<Recherche>("select * from recherches where id=$1 and utilisateur=$2", [Number(id), u.id]);
  if (!r) notFound();
  const codes = JSON.parse(r.codes) as string[];
  const lieux = (JSON.parse(r.departements) as string[]).map(nomDepartement).join(", ");

  if (r.etat === "brouillon" || r.etat === "echec") {
    const coches = new Set(codes);
    const Case = ({ code, nom }: { code: string; nom: string }) => <label className="case"><input type="checkbox" name="code" value={code} defaultChecked={coches.has(code)} />{nom}</label>;
    return <div className="large moyen"><h1>Qui voulez-vous contacter ?</h1>
      <p className="rappel">{r.offre}<span>{lieux}</span></p>
      {r.erreur && <p className="erreur" role="alert">{r.erreur}</p>}
      <Formulaire action={lancerRecherche} className="pile"><input type="hidden" name="id" value={r.id} />
        {codes.length > 0 ? <><p>Voici les activités les plus proches de votre offre. Décochez celles qui ne vous intéressent pas.</p>
          <div className="cases">{ACTIVITES.filter((a) => coches.has(a.code)).map((a) => <Case key={a.code} {...a} />)}</div></>
          : <p>Votre offre ne correspond à aucune activité de notre liste. Choisissez vous-même qui viser.</p>}
        <details open={!codes.length}><summary>{codes.length ? "Ajouter d'autres activités" : "Toutes les activités"}</summary>
          <div className="cases">{ACTIVITES.filter((a) => !coches.has(a.code)).map((a) => <Case key={a.code} {...a} />)}</div></details>
        <Bouton attente="Lancement">Lancer la recherche</Bouton>
      </Formulaire></div>;
  }

  if (r.etat === "en_cours") return <div className="large moyen"><Actualiser /><h1>Lecture des annonces en cours</h1>
    <p className="rappel">{r.offre}<span>{lieux}</span></p>
    <div className="lecture" aria-hidden="true"><i /><i /><i /><i /><i /></div>
    <p role="status">Cela prend le plus souvent moins de deux minutes. Vous pouvez quitter cette page, la recherche continue et vous la retrouverez dans vos recherches.</p></div>;

  const lignes = await sql<Ligne>(`select x.siren,x.score,x.signal,x.signal_date,e.naf,e.naf25,e.ville,e.code_postal,e.nom,
    exists(select 1 from fiches f where f.utilisateur=$1 and f.siren=x.siren) ouverte
    from resultats x join entreprises e using(siren) where x.recherche=$2 order by x.score desc, x.signal_date desc, x.siren limit $3`, [u.id, r.id, REGLAGES.resultatsAffiches]);
  const reste = u.credits - u.utilises;
  return <div className="large">
    <div className="entete"><div><h1>{lignes.length ? `${lignes.length} entreprise${lignes.length > 1 ? "s" : ""} à regarder` : "Aucune entreprise trouvée"}</h1>
      <p className="rappel">{r.offre}<span>{lieux}</span></p></div>
      <p className="solde"><b>{reste}</b> client{reste > 1 ? "s" : ""} à ouvrir</p></div>
    {r.erreur && <p className="erreur" role="alert">{r.erreur}</p>}
    {!lignes.length && <p>Aucune entreprise ne correspond à ces activités dans ces départements. <Link href="/recherche">Élargissez avec d'autres activités ou un département voisin.</Link></p>}
    {reste === 0 && lignes.length > 0 && <p className="info">Vous avez ouvert vos {u.credits} clients. Vous les retrouvez dans <Link href="/fiches">vos clients</Link>. {u.offre === "gratuit" && paiementActif() && <Link href="/compte">En avoir plus</Link>}</p>}
    <ul className="annonces">{lignes.map((l) => {
      const j = joursDepuis(l.signal_date);
      const vif = l.signal === "creation" || l.signal === "reprise";
      const phrase = phraseSignal(l.signal);
      return <li key={l.siren} className={l.ouverte ? "ouverte" : undefined}>
        <div className="quoi"><h2>{l.ouverte ? <Link href={`/fiches/${l.siren}`}>{l.nom}</Link> : activite(codeConnu(l.naf, l.naf25))?.nom ?? "Entreprise"}</h2>
          <p>{l.ouverte ? `${activite(codeConnu(l.naf, l.naf25))?.nom}, ` : ""}{l.ville ?? "ville non connue"}{l.code_postal ? ` (${l.code_postal})` : ""}</p></div>
        <p className="signal">{vif ? <mark>{phrase}</mark> : phrase}{j !== null && `, ${anciennete(j)}`}</p>
        <p className="score"><b>{l.score}</b> sur 100</p>
        {l.ouverte ? <Link className="bouton simple" href={`/fiches/${l.siren}`}>Ouvrir la fiche</Link>
          : reste > 0 ? <Formulaire action={debloquerFiche}><input type="hidden" name="recherche" value={r.id} /><input type="hidden" name="siren" value={l.siren} /><Bouton attente="Ouverture">Débloquer</Bouton></Formulaire>
          : <span className="note">Quota atteint</span>}
      </li>; })}</ul></div>;
}
