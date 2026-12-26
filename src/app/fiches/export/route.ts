import { sql } from "@/lib/db";
import { utilisateur } from "@/lib/session";
import { cellule, STATUTS, type Statut } from "@/lib/fiches";
import { activite, codeConnu, nomEffectif } from "@/lib/naf";
import { budgetDe, phraseBudget } from "@/lib/budget";
import { depuisBase } from "@/lib/moteur";
import { phraseSignal } from "@/lib/score";
import { lireDetails, numeroTva } from "@/lib/identite";
import type { PlusSite } from "@/lib/besoin";
import type { TypeSignal } from "@/lib/sources/types";
export async function GET() {
  const u = await utilisateur();
  if (!u) return new Response("Connectez-vous pour télécharger vos entreprises.", { status: 401 });
  const l = await sql<Record<string, string | null>>("select f.*,e.nom,e.naf,e.naf25,e.adresse,e.code_postal,e.departement,e.ville,e.effectif,e.creation,e.enseigne,e.ca,e.ca_annee,e.site_etat,e.site_url,e.tel,e.email,e.lat,e.lon,e.details,e.site_plus,e.site_constats from fiches f join entreprises e using(siren) where f.utilisateur=$1 order by f.debloquee desc", [u.id]);
  const lignes = [["Entreprise", "SIREN", "Activité", "Adresse", "Ville", "Taille", "Ventes", "Site internet", "Téléphone", "E-mail", "Création", "Forme", "SIRET", "TVA", "Résultat net", "Adresses ouvertes", "Labels", "Outils du site", "Réseaux sociaux", "Raison", "Date", "Statut", "Remarques", "Source"],
    ...l.map((f) => { const d = lireDetails(f.details), plus = f.site_plus ? JSON.parse(f.site_plus) as PlusSite : null, c = d?.comptes.find((x) => x.resultat !== null); return [f.nom, f.siren, activite(codeConnu(f.naf ?? null, f.naf25 ?? null))?.nom ?? "", f.adresse, f.ville, nomEffectif(f.effectif ?? null), phraseBudget(budgetDe(depuisBase(f as never))), f.site_etat === "aucun" ? "Aucun trouvé à son nom" : f.site_url ?? "", f.tel ?? "", f.email ?? "", f.creation, d?.forme ?? "", d?.siret?.replace(/(\d{3})(\d{3})(\d{3})(\d{5})/, "$1 $2 $3 $4") ?? "", numeroTva(f.siren!), c ? `${c.resultat} en ${c.annee}` : "", d?.etablissements ?? "", d?.labels.join(", ") ?? "", plus?.outils.join(", ") ?? "", plus?.reseaux.map((r) => r.url).join(" ") ?? "", phraseSignal(f.signal as TypeSignal), f.signal_date, STATUTS[f.statut as Statut], f.note, f.source]; })];
  return new Response("\ufeff" + lignes.map((x) => x.map((v) => cellule(v ?? "")).join(";")).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="mes-entreprises.csv"', "Cache-Control": "no-store" } });
}
