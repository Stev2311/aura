import Link from "next/link";
import { sql } from "@/lib/db";
import { exiger } from "@/lib/session";
import { DEPARTEMENTS } from "@/lib/departements";
import { nomZone } from "@/lib/zone";
import { recherchesRestantes } from "@/lib/limites";
import { TAILLES } from "@/lib/naf";
import { dateFr } from "@/lib/dates";
import { Etapes } from "@/composants/etapes";
import { NouvelleRecherche } from "@/composants/champs";
export const metadata = { title: "Rechercher" };

const ETATS: Record<string, string> = { brouillon: "À terminer", en_cours: "En cours", echec: "À relancer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ offre?: string | string[] }> }) {
  const u = await exiger();
  const { offre } = await searchParams;
  const passees = await sql<{ id: number; offre: string; departements: string; cree: string; etat: string; n: number }>("select r.id,r.offre,r.departements,r.cree,r.etat,(select count(*) from resultats x where x.recherche=r.id)::int n from recherches r where utilisateur=$1 order by id desc limit 10", [u.id]);
  const restantes = await recherchesRestantes(u);
  return <div className="large"><Etapes ici={1} />
    <div className="travail"><section><div><h1>Que vendez-vous ?</h1><p className="sous">{restantes ? `Encore ${restantes} recherche${restantes > 1 ? "s" : ""} aujourd'hui. Chercher ne coûte aucun crédit.` : "Vous avez fait vos recherches du jour. Vous pouvez préparer la suivante et la lancer demain."}</p></div>
      <NouvelleRecherche offre={typeof offre === "string" ? offre.slice(0, 300) : u.offre_defaut ?? passees[0]?.offre ?? ""} zone={u.zone_defaut ? JSON.parse(u.zone_defaut) as string[] : []} profil={u.profil_defaut ?? "toutes"} departements={DEPARTEMENTS} tailles={Object.entries(TAILLES).map(([code, t]) => ({ code, nom: t.nom }))} /></section>
    <aside><h2>{passees.length ? "Vos recherches" : "Comment ça marche"}</h2>
      {passees.length ? <ul className="passees">{passees.map((r) => <li key={r.id}><Link href={`/recherche/${r.id}`}>{r.offre}</Link>
        <span>{nomZone(JSON.parse(r.departements) as string[])}, {dateFr(r.cree)}</span><b>{ETATS[r.etat] ?? `${r.n} entreprise${r.n > 1 ? "s" : ""}`}</b></li>)}</ul>
        : <ol className="mode"><li>Vous dites ce que vous vendez.</li><li>Flair propose qui viser, vous corrigez.</li><li>Il montre la liste avec la raison de contacter chaque entreprise. Le nom est caché.</li><li>Vous débloquez celles qui vous plaisent, 1 crédit chacune. {u.credits - u.utilises > 0 && `Il vous en reste ${u.credits - u.utilises}.`}</li></ol>}
    </aside></div></div>;
}
