import Link from "next/link";
import { sql } from "@/lib/db";
import { exiger } from "@/lib/session";
import { STATUTS, type Statut } from "@/lib/fiches";
import { phraseSignal } from "@/lib/score";
import { carreaux, Fenetre } from "@/composants/fenetre";
import type { TypeSignal } from "@/lib/sources/types";
export const metadata = { title: "Mes clients" };
export default async function Page() {
  const u = await exiger();
  const l = await sql<{ siren: string; statut: Statut; note: string; signal: TypeSignal; score: number; nom: string; ville: string | null }>("select f.siren,f.statut,f.note,f.signal,f.score,e.nom,e.ville from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]);
  return <div className="large">
    <div className="entete"><h1>Mes clients</h1>{l.length > 0 && <a className="bouton simple" href="/fiches/export">Télécharger pour Excel</a>}</div>
    {!l.length ? <p>Vous n'avez pas encore de client. <Link href="/recherche">Lancer une recherche</Link></p>
      : <ul className="annonces">{l.map((f) => <li key={f.siren}><Fenetre n={carreaux(f.score)} taille={34} /><div className="quoi"><h2><Link href={`/fiches/${f.siren}`}>{f.nom}</Link></h2><p>{f.ville}</p></div>
        <p className="signal">{phraseSignal(f.signal)}{f.note && <span className="note">{f.note.slice(0, 80)}</span>}</p><p className="score"><b>{f.score}</b> sur 100</p><p className={`statut ${f.statut}`}>{STATUTS[f.statut]}</p></li>)}</ul>}
  </div>;
}
