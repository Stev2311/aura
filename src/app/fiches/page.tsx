import Link from "next/link";
import { sql } from "@/lib/db";
import { exiger } from "@/lib/session";
import { STATUTS, type Statut } from "@/lib/fiches";
import { phraseSignal } from "@/lib/score";
import { activite, codeConnu } from "@/lib/naf";
import { budgetDe, euros } from "@/lib/budget";
import { villeLisible } from "@/lib/identite";
import { depuisBase } from "@/lib/moteur";
import type { TypeSignal } from "@/lib/sources/types";
export const metadata = { title: "Mes clients" };
export default async function Page({ searchParams }: { searchParams: Promise<{ statut?: string | string[] }> }) {
  const u = await exiger();
  const { statut } = await searchParams, choisi = typeof statut === "string" && statut in STATUTS ? statut as Statut : null;
  const tous = await sql<Parameters<typeof depuisBase>[0] & { statut: Statut; note: string; signal: TypeSignal; tel: string | null; email: string | null }>("select f.statut,f.note,f.signal,e.* from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]);
  const l = choisi ? tous.filter((f) => f.statut === choisi) : tous, combien = (s: Statut) => tous.filter((f) => f.statut === s).length;
  return <div className="large">
    <div className="entete"><h1>Mes clients</h1>{tous.length > 0 && <a className="bouton simple" href="/fiches/export">Télécharger pour Excel</a>}</div>
    {!tous.length ? <div className="carton"><p>Les entreprises que vous ouvrez arrivent ici, avec leur suivi.</p><Link className="bouton" href="/recherche">Trouver des clients</Link></div> : <>
      <nav className="statuts" aria-label="Où en êtes-vous"><Link href="/fiches" aria-current={choisi ? undefined : "true"}>Tous <b>{tous.length}</b></Link>{(Object.keys(STATUTS) as Statut[]).filter((s) => combien(s) || s === choisi).map((s) => <Link key={s} href={`/fiches?statut=${s}`} aria-current={s === choisi ? "true" : undefined}>{STATUTS[s]} <b>{combien(s)}</b></Link>)}</nav>
      {!l.length && <p className="info">Aucun client à cette étape.</p>}
      <div className="tableau"><div className="colonnes clients" aria-hidden="true"><span>Entreprise</span><span>Pourquoi elle</span><span>Contact</span><span>Ventes par an</span><span>Suivi</span></div>
      <ul className="rangs clients">{l.map((f) => { const b = budgetDe(depuisBase(f)); return <li key={f.siren}>
        <div className="r-qui"><span className="sigle" aria-hidden="true">{f.nom[0]}</span><h2><Link href={`/fiches/${f.siren}`}>{f.nom}</Link></h2><p>{activite(codeConnu(f.naf, f.naf25))?.nom ?? "Autre activité"}, {villeLisible(f.ville)}</p></div>
        <div className="r-raison"><b>{phraseSignal(f.signal)}</b></div>
        <div className="r-fait"><small>Contact</small><span className="r-contact">{f.tel && <a href={`tel:${f.tel.replace(/ /g, "")}`}>{f.tel}</a>}{f.email && <a href={`mailto:${f.email}`}>{f.email}</a>}{!f.tel && !f.email && "Adresse"}</span></div>
        <div className="r-fait"><small>Ventes par an</small><span>{b ? `${b.publie ? "" : "Environ "}${euros(b.ca)}` : "Pas encore connues"}</span></div>
        <div className="r-fait"><small>Suivi</small><span className={`statut ${f.statut}`}>{STATUTS[f.statut]}</span></div>
        {f.note && <p className="r-note">{f.note.slice(0, 160)}</p>}</li>; })}</ul></div></>}
  </div>;
}
