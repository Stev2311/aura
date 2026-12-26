import Link from "next/link";
import { sql } from "@/lib/db";
import { exiger } from "@/lib/session";
import { STATUTS, type Statut } from "@/lib/fiches";
import { phraseSignal } from "@/lib/score";
import { activite, codeConnu, nomEffectif } from "@/lib/naf";
import { budgetDe, euros } from "@/lib/budget";
import { villeLisible } from "@/lib/identite";
import { depuisBase } from "@/lib/moteur";
import type { TypeSignal } from "@/lib/sources/types";
export const metadata = { title: "Mes clients" };
export default async function Page() {
  const u = await exiger();
  const l = await sql<Parameters<typeof depuisBase>[0] & { statut: Statut; note: string; signal: TypeSignal; tel: string | null; email: string | null }>("select f.statut,f.note,f.signal,e.* from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]);
  return <div className="large">
    <div className="entete"><h1>Mes clients</h1>{l.length > 0 && <a className="bouton simple" href="/fiches/export">Télécharger pour Excel</a>}</div>
    {!l.length ? <p>Vous n'avez pas encore de client. <Link href="/recherche">Lancer une recherche</Link></p>
      : <ul className="cartes">{l.map((f) => { const b = budgetDe(depuisBase(f)); return <li key={f.siren}>
        <div className="carte-tete"><div><h2><Link href={`/fiches/${f.siren}`}>{f.nom}</Link></h2><p>{activite(codeConnu(f.naf, f.naf25))?.nom ?? "Autre activité"}, {villeLisible(f.ville)}</p></div><p className={`statut ${f.statut}`}>{STATUTS[f.statut]}</p></div>
        <dl className="faits"><div><dt>Raison</dt><dd>{phraseSignal(f.signal)}</dd></div><div><dt>Ventes par an</dt><dd>{b ? `${b.publie ? "" : "Environ "}${euros(b.ca)}` : "Pas encore connues"}</dd></div><div><dt>Salariés</dt><dd>{nomEffectif(f.effectif)}</dd></div>
          <div><dt>Joignable</dt><dd>{[f.tel, f.email].filter(Boolean).join(", ") || "Adresse postale"}</dd></div>{f.note && <div><dt>Mes remarques</dt><dd>{f.note.slice(0, 120)}</dd></div>}</dl></li>; })}</ul>}
  </div>;
}
