import { sql } from "@/lib/db";
import { utilisateur } from "@/lib/session";
import { cellule, STATUTS, type Statut } from "@/lib/fiches";
import { activite, codeConnu, nomEffectif } from "@/lib/naf";
import { budgetDe, phraseBudget } from "@/lib/budget";
import { depuisBase } from "@/lib/moteur";
import { phraseSignal } from "@/lib/score";
import type { TypeSignal } from "@/lib/sources/types";
export async function GET() {
  const u = await utilisateur();
  if (!u) return new Response("Connectez-vous pour télécharger vos clients.", { status: 401 });
  const l = await sql<Record<string, string | null>>("select f.*,e.nom,e.naf,e.naf25,e.adresse,e.code_postal,e.departement,e.ville,e.effectif,e.creation,e.enseigne,e.ca,e.ca_annee,e.site_etat,e.site_url,e.tel,e.email,e.lat,e.lon from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]);
  const lignes = [["Entreprise", "SIREN", "Activité", "Adresse", "Ville", "Taille", "Ventes", "Site internet", "Téléphone", "E-mail", "Création", "Raison", "Date", "Score", "Statut", "Note", "Source"],
    ...l.map((f) => [f.nom, f.siren, activite(codeConnu(f.naf ?? null, f.naf25 ?? null))?.nom ?? "", f.adresse, f.ville, nomEffectif(f.effectif ?? null), phraseBudget(budgetDe(depuisBase(f as never))), f.site_etat === "aucun" ? "Aucun trouvé à son nom" : f.site_url ?? "", f.tel ?? "", f.email ?? "", f.creation, phraseSignal(f.signal as TypeSignal), f.signal_date, f.score, STATUTS[f.statut as Statut], f.note, f.source])];
  return new Response("\ufeff" + lignes.map((x) => x.map((v) => cellule(v ?? "")).join(";")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="mes-fiches.csv"', "Cache-Control": "no-store" } });
}
