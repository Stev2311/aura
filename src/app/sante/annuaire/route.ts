import { after } from "next/server";
import { un } from "@/lib/db";
import { avancerAnnuaire, etatAnnuaire } from "@/lib/sources/joignables";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
/** Appelée chaque nuit : relit l'annuaire des entreprises joignables quand il a plus d'un mois. Ne montre que des nombres. */
export async function GET() {
  after(() => avancerAnnuaire().catch((e) => console.error("Annuaire", e)));
  const n = await un("select count(*)::int joignables,count(*) filter (where source='rge')::int artisans,count(*) filter (where site is null)::int sans_site,count(*) filter (where tel is not null)::int telephone,count(*) filter (where departement is null)::int sans_departement from joignables"), a = await etatAnnuaire();
  return Response.json({ ...n, carreau: a?.carreau ?? 0, artisans_lus: a?.rge === "fini", fini: a?.fini ?? null, ratees: a?.ratees.length ? a.ratees : undefined });
}
