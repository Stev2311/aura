import Link from "next/link";
import { sql } from "@/lib/db";
import { exiger } from "@/lib/session";
import { DEPARTEMENTS, nomDepartement } from "@/lib/departements";
import { TAILLES } from "@/lib/naf";
import { REGLAGES } from "@/lib/config";
import { dateFr } from "@/lib/dates";
import { NouvelleRecherche } from "@/composants/champs";
export const metadata = { title: "Rechercher" };

const ETATS: Record<string, string> = { brouillon: "À terminer", en_cours: "En cours", echec: "À relancer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ offre?: string | string[] }> }) {
  const u = await exiger();
  const { offre } = await searchParams;
  const passees = await sql<{ id: number; offre: string; departements: string; cree: string; etat: string; n: number }>("select r.id,r.offre,r.departements,r.cree,r.etat,(select count(*) from resultats x where x.recherche=r.id)::int n from recherches r where utilisateur=$1 order by id desc limit 10", [u.id]);
  return <div className="large travail">
    <section><h1>Nouvelle recherche</h1>
      <NouvelleRecherche offre={typeof offre === "string" ? offre.slice(0, 300) : passees[0]?.offre ?? ""} departements={DEPARTEMENTS} tailles={Object.entries(TAILLES).map(([code, t]) => ({ code, nom: t.nom }))} max={REGLAGES.departementsMax} /></section>
    <aside><h2>Vos recherches</h2>
      {passees.length ? <ul className="passees">{passees.map((r) => <li key={r.id}><Link href={`/recherche/${r.id}`}>{r.offre}</Link>
        <span>{(JSON.parse(r.departements) as string[]).map(nomDepartement).join(", ")}, {dateFr(r.cree)}</span><span>{ETATS[r.etat] ?? `${r.n} entreprise${r.n > 1 ? "s" : ""}`}</span></li>)}</ul>
        : <p className="note">Elles s'afficheront ici. Commencez par décrire ce que vous vendez.</p>}
    </aside></div>;
}
