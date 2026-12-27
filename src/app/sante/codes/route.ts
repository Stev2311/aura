import { after } from "next/server";
import { autorise, maintenant, sql, un } from "@/lib/db";
import { OFFICIELLES } from "@/lib/naf";
import { correspondance } from "@/lib/sources/recherche";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
type Releve = Record<string, Record<string, number>>;
/** Relève les codes du 1er janvier 2027 pour toute la liste officielle, tant que l'annuaire donne encore les deux. Reprend où il s'est arrêté. Rien de confidentiel ici. */
async function relever() {
  const fin = Date.now() + 240_000, l = await un<{ valeur: string }>("select valeur from travaux where cle='codes2025'"), r: Releve = l ? JSON.parse(l.valeur) : {};
  const garder = () => sql("insert into travaux(cle,valeur,maj) values('codes2025',$1,$2) on conflict(cle) do update set valeur=excluded.valeur, maj=excluded.maj", [JSON.stringify(r), maintenant()]);
  const file = OFFICIELLES.map((a) => a.code).filter((c) => !r[c]); let n = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { for (let c = file.shift(); c && Date.now() < fin; c = file.shift()) { try { r[c] = (await correspondance(c)).vers; } catch { /* repassera */ } if (++n % 40 === 0) await garder(); } }));
  await garder();
}
export async function GET() {
  const l = await un<{ valeur: string }>("select valeur from travaux where cle='codes2025'"), r: Releve = l ? JSON.parse(l.valeur) : {}, reste = OFFICIELLES.filter((a) => !r[a.code]).length;
  const lance = reste > 0 && await autorise("codes2025", 4, 3_600_000);
  if (lance) after(() => relever().catch((e) => console.error("Codes", e)));
  return Response.json({ reste, releve: r });
}
