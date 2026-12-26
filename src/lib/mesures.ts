import "server-only";
import { maintenant, sql, un } from "./db";

/** Part des entreprises dont on connaît chaque information. Une photo par jour, pour voir l'évolution dans le temps. */
export type Mesure = { jour: string; entreprises: number; telephone: number; email: number; site: number; ventes: number; salaries: number; toutes: number; joignables: number };
const COMPTES = `count(*)::int entreprises,count(*) filter (where e.tel is not null)::int telephone,count(*) filter (where e.email is not null)::int email,count(*) filter (where e.site_etat in ('trouve','aucun'))::int site,
  count(*) filter (where e.ca is not null)::int ventes,count(*) filter (where e.effectif is not null and e.effectif<>'NN')::int salaries,
  count(*) filter (where e.tel is not null and e.email is not null and e.site_etat in ('trouve','aucun') and e.ca is not null and e.effectif is not null and e.effectif<>'NN')::int toutes`;
export async function mesurer() {
  const m = await un(`select ${COMPTES},(select count(*)::int from joignables) joignables from entreprises e where e.site_etat is not null`);
  await sql("insert into mesures(jour,valeur) values($1,$2) on conflict(jour) do update set valeur=excluded.valeur", [maintenant().slice(0, 10), JSON.stringify(m)]);
}
export const mesures = async (): Promise<Mesure[]> => (await sql<{ jour: string; valeur: string }>("select jour,valeur from mesures order by jour desc limit 12")).map((l) => ({ jour: l.jour, ...JSON.parse(l.valeur) }));
