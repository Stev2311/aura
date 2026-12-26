import Link from "next/link";
import { sql, un } from "@/lib/db";
import { exiger } from "@/lib/session";
import { STATUTS, type Statut } from "@/lib/fiches";
import { phraseSignal, VIFS } from "@/lib/score";
import { activite, codeConnu } from "@/lib/naf";
import { budgetDe, euros } from "@/lib/budget";
import { villeLisible } from "@/lib/identite";
import { depuisBase } from "@/lib/moteur";
import type { TypeSignal } from "@/lib/sources/types";
import { EtapeClient } from "@/composants/etape-client";
export const metadata = { title: "Mes entreprises" };
export default async function Page({ searchParams }: { searchParams: Promise<{ statut?: string | string[] }> }) {
  const u = await exiger();
  const { statut } = await searchParams, choisi = typeof statut === "string" && statut in STATUTS ? statut as Statut : null;
  const [tous, derniere] = await Promise.all([
    sql<Parameters<typeof depuisBase>[0] & { statut: Statut; note: string; signal: TypeSignal; tel: string | null; email: string | null }>("select f.statut,f.note,f.signal,e.* from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]),
    un<{ id: number; n: number }>("select x.recherche id,count(*)::int n from resultats x join recherches r on r.id=x.recherche where r.utilisateur=$1 and not exists(select 1 from fiches f where f.utilisateur=$1 and f.siren=x.siren) group by x.recherche order by x.recherche desc limit 1", [u.id]),
  ]);
  const l = choisi ? tous.filter((f) => f.statut === choisi) : tous, combien = (s: Statut) => tous.filter((f) => f.statut === s).length, etapes = Object.entries(STATUTS) as [Statut, string][], reste = u.credits - u.utilises;
  // Ce que veut dire le chiffre des crédits, là où on se pose la question
  const plus = <section className="panneau encore"><div><h2>{reste ? `Vous pouvez en débloquer ${reste} de plus` : "Vous avez utilisé tous vos crédits"}</h2>
    <p>{reste ? derniere ? `Elles ne sont pas encore choisies. ${derniere.n > 1 ? `${derniere.n} entreprises attendent` : "Une entreprise attend"} dans votre dernière recherche, prenez celles qui vous plaisent.` : "Lancez une recherche, puis choisissez celles qui vous plaisent." : "Vos entreprises restent ici, avec leur suivi. Dites-nous si vous continuez, et ce qu'on doit améliorer."}</p></div>
    {reste > 0 && <Link className="bouton" href={derniere ? `/recherche/${derniere.id}` : "/recherche"}>{derniere ? "Choisir dans la liste" : "Lancer une recherche"}</Link>}{reste === 0 && <Link className="bouton" href="/bilan">Et maintenant ?</Link>}</section>;
  return <div className="large">
    <div className="entete"><div><h1>Mes entreprises</h1><p className="sous">Celles que vous avez débloquées, et où vous en êtes avec chacune</p></div>{tous.length > 0 && <a className="bouton simple" href="/fiches/export">Télécharger pour Excel</a>}</div>
    {!tous.length ? plus : <>
      <nav className="statuts" aria-label="Où en êtes-vous"><Link href="/fiches" aria-current={choisi ? undefined : "true"}>Toutes <b>{tous.length}</b></Link>{etapes.map(([s, nom]) => <Link key={s} href={`/fiches?statut=${s}`} aria-current={s === choisi ? "true" : undefined}>{nom} <b>{combien(s)}</b></Link>)}</nav>
      {!l.length ? <p className="info vide">Aucune entreprise à cette étape pour l'instant.</p> :
      <div className="tableau"><div className="colonnes clients" aria-hidden="true"><span>Entreprise</span><span>Pourquoi la contacter</span><span>La joindre</span><span>Ventes par an</span><span>Où en êtes-vous ?</span></div>
      <ul className="rangs clients">{l.map((f) => { const b = budgetDe(depuisBase(f)); return <li key={f.siren}>
        <div className="r-qui"><span className="sigle" aria-hidden="true">{f.nom[0]}</span><h2><Link href={`/fiches/${f.siren}`}>{f.nom}</Link></h2><p>{activite(codeConnu(f.naf, f.naf25))?.nom ?? "Autre activité"}, {villeLisible(f.ville)}</p></div>
        <div className="r-raison"><b className={VIFS.includes(f.signal) ? "vif" : undefined}>{phraseSignal(f.signal)}</b></div>
        <div className="r-fait"><small>La joindre</small><span className="r-contact">{f.tel && <a href={`tel:${f.tel.replace(/ /g, "")}`}>{f.tel}</a>}{f.email && <a href={`mailto:${f.email}`}>{f.email}</a>}{!f.tel && !f.email && "Adresse seulement"}</span></div>
        <div className="r-fait"><small>Ventes par an</small><span>{b ? `${b.publie ? "" : "Environ "}${euros(b.ca)}` : "Pas encore connues"}</span></div>
        <div className="r-fait"><small>Où en êtes-vous ?</small><EtapeClient siren={f.siren} nom={f.nom} statut={f.statut} etapes={etapes} /></div>
        {f.note && <p className="r-note">{f.note.slice(0, 160)}</p>}</li>; })}</ul></div>}
      {!choisi && plus}</>}
  </div>;
}
