import { parActivite } from "@/lib/sources/recherche";
import { historique } from "@/lib/sources/evenements";
import { chercherSite } from "@/lib/sources/site";
import { TAILLES } from "@/lib/naf";
import { rentable, villeLisible } from "@/lib/identite";
export const maxDuration = 120; export const dynamic = "force-dynamic";
export async function GET() {
  const l = await parActivite(["43.22A", "56.10A"], "33", TAILLES.toutes.codes, 80);
  const n = (f: (e: (typeof l)[number]) => unknown) => l.filter((e) => Boolean(f(e))).length;
  const gros = l.filter((e) => e.details?.comptes.length).slice(0, 8);
  const vus = await Promise.all(gros.map(async (e) => { const s = await chercherSite(e).catch(() => null), h = await historique(e.siren).catch((x) => String(x)); return { nom: e.nom, ville: villeLisible(e.ville), d: e.details, site: s && { etat: s.etat, plus: s.plus, tel: !!s.tel, email: !!s.email }, h: Array.isArray(h) ? h.map((x) => `${x.date} ${x.texte}`) : h }; }));
  return Response.json({ total: l.length, comptes: n((e) => e.details?.comptes.length), rentableConnu: n((e) => rentable(e.details ?? null) !== null), forme: n((e) => e.details?.forme), siret: n((e) => e.details?.siret), etabs: n((e) => (e.details?.etablissements ?? 0) > 1), labels: n((e) => e.details?.labels.length), conventions: n((e) => e.details?.conventions.length), vus });
}
