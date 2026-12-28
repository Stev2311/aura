import { autorise, sql } from "@/lib/db";
import { direction } from "@/lib/sources/dirigeants";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Sur 40 entreprises au hasard, combien ont un dirigeant connu. Des nombres seulement, aucun nom. */
export async function GET() {
  if (!await autorise("mesure:dirigeants", 6, 86_400_000)) return Response.json({ etat: "déjà mesuré aujourd'hui" });
  const l = await sql<{ siren: string }>("select siren from entreprises order by random() limit 40"), r = { lues: 0, avec_personne: 0, par_une_holding: 0, holding_sans_nom: 0, aucun_nom: 0, en_panne: 0, personnes: 0 };
  await Promise.all(Array.from({ length: 5 }, async () => { for (let x = l.pop(); x; x = l.pop()) try { const d = await direction(x.siren); r.lues++; r.personnes += d.personnes.length; if (d.personnes.length) { r.avec_personne++; if (d.personnes.every((p) => p.via)) r.par_une_holding++; } else if (d.societes.length) r.holding_sans_nom++; else r.aucun_nom++; } catch { r.en_panne++; } }));
  return Response.json(r);
}
