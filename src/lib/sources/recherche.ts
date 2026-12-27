import { z } from "zod";
import { lireJson } from "./http";
import type { Entreprise } from "./types";
import { vaste, type Zone } from "../zone";
import { LABELS, nomForme, type Exercice } from "../identite";

const URL_API = "https://recherche-entreprises.api.gouv.fr/search";
const SOURCE = "L'annuaire officiel des entreprises";
const texte = z.string().nullish();

/** On ne décrit que les champs utiles : tout le reste, dirigeants compris, est jeté ici. */
const Resultat = z.object({
  siren: z.string().regex(/^\d{9}$/),
  nom_complet: texte,
  nom_raison_sociale: texte,
  nature_juridique: texte,
  etat_administratif: texte,
  activite_principale: texte,
  activite_principale_naf25: texte,
  tranche_effectif_salarie: texte,
  date_creation: texte,
  statut_diffusion: texte,
  // Absent ou illisible : on considère que l'entreprise s'oppose, par prudence
  opposition_diffusion_commerciale: z.boolean().nullish().catch(true),
  categorie_entreprise: texte,
  annee_tranche_effectif_salarie: texte,
  nombre_etablissements_ouverts: z.number().nullish().catch(null),
  siege: z.object({ siret: texte, date_debut_activite: texte, adresse: texte, code_postal: texte, libelle_commune: texte, departement: texte, latitude: z.coerce.number().nullish().catch(null), longitude: z.coerce.number().nullish().catch(null), nom_commercial: texte, liste_enseignes: z.array(z.string()).nullish().catch(null) }).nullish(),
  finances: z.record(z.string(), z.object({ ca: z.number().nullish().catch(null), resultat_net: z.number().nullish().catch(null) }).nullish().catch(null)).nullish().catch(null),
  complements: z.object({
    est_entrepreneur_individuel: z.boolean().nullish(),
    est_association: z.boolean().nullish(),
    est_administration: z.boolean().nullish(),
    est_service_public: z.boolean().nullish(),
    liste_idcc: z.array(z.string()).nullish().catch(null),
    ...Object.fromEntries(Object.keys(LABELS).map((k) => [k, z.boolean().nullish().catch(null)])) as Record<keyof typeof LABELS, z.ZodCatch<z.ZodOptional<z.ZodNullable<z.ZodBoolean>>>>,
  }).nullish(),
});
const Reponse = z.object({ results: z.array(z.unknown()), total_results: z.number().catch(0), total_pages: z.number().catch(1) });

/** Règle unique d'exclusion, appliquée à toutes les entreprises, d'où qu'elles viennent. */
export function convertir(brut: unknown): Entreprise | null {
  const lu = Resultat.safeParse(brut);
  if (!lu.success) return null;
  const r = lu.data;
  const nature = r.nature_juridique ?? "";
  const c = r.complements;
  if (r.etat_administratif && r.etat_administratif !== "A") return null;
  // L'entreprise a demandé à l'Insee de ne pas être démarchée, ou à ne pas être diffusée
  if (r.opposition_diffusion_commerciale !== false || r.statut_diffusion !== "O") return null;
  // 1xxx : personnes physiques, 4xxx et 7xxx : organismes publics, 9xxx : associations et fondations
  if (!nature || /^[1479]/.test(nature)) return null;
  if (c?.est_entrepreneur_individuel || c?.est_association || c?.est_administration || c?.est_service_public) return null;
  const nom = (r.nom_raison_sociale || r.nom_complet || "").trim();
  if (!nom || /\[ND\]|PROT[ÉE]G[ÉE]/i.test(nom)) return null; // diffusion refusée
  const cache = (v: string | null | undefined) => (v && !/\[ND\]/.test(v) ? v : null);
  // Un chiffre d'affaires à zéro veut presque toujours dire « non communiqué »
  const compte = Object.entries(r.finances ?? {}).filter(([a, f]) => /^\d{4}$/.test(a) && (f?.ca ?? 0) > 0).sort(([a], [b]) => b.localeCompare(a))[0];
  const comptes = Object.entries(r.finances ?? {}).filter(([a]) => /^\d{4}$/.test(a)).map(([a, f]): Exercice => ({ annee: Number(a), ca: (f?.ca ?? 0) > 0 ? f!.ca! : null, resultat: f?.resultat_net || null }))
    .filter((x) => x.ca !== null || x.resultat !== null).sort((x, y) => y.annee - x.annee).slice(0, 5);
  const cp = cache(r.siege?.code_postal);
  return {
    siren: r.siren,
    nom,
    naf: r.activite_principale ?? null,
    naf25: r.activite_principale_naf25 ?? null,
    adresse: cache(r.siege?.adresse),
    codePostal: cp,
    ville: cache(r.siege?.libelle_commune),
    departement: r.siege?.departement ?? (cp ? cp.slice(0, /^97|^98/.test(cp) ? 3 : 2) : null),
    effectif: r.tranche_effectif_salarie ?? null,
    creation: r.date_creation ?? null,
    enseigne: cache(r.siege?.liste_enseignes?.[0] ?? r.siege?.nom_commercial),
    ca: compte?.[1]?.ca ?? null,
    caAnnee: compte ? Number(compte[0]) : null,
    lat: r.siege?.latitude || null,
    lon: r.siege?.longitude || null,
    details: {
      siret: /^\d{14}$/.test(r.siege?.siret ?? "") ? r.siege!.siret! : null, forme: nomForme(nature), categorie: r.categorie_entreprise ?? null, etablissements: r.nombre_etablissements_ouverts ?? null, effectifAnnee: r.annee_tranche_effectif_salarie ?? null,
      installation: r.siege?.date_debut_activite ?? null, comptes, labels: (Object.keys(LABELS) as (keyof typeof LABELS)[]).filter((k) => c?.[k]).map((k) => LABELS[k]), conventions: (c?.liste_idcc ?? []).filter((x) => /^\d{1,4}$/.test(x) && !["9998", "9999"].includes(x)).slice(0, 2),
    },
  };
}

async function page(params: Record<string, string>) {
  const url = `${URL_API}?${new URLSearchParams(params)}`;
  return Reponse.parse(await lireJson(SOURCE, url));
}

export async function parSiren(siren: string): Promise<Entreprise | null> {
  const r = await page({ q: siren, per_page: "1" });
  const e = convertir(r.results[0]);
  return e?.siren === siren ? e : null;
}

/** Première entreprise de ce nom dans la zone. À l'appelant de vérifier que le nom est bien le même. */
export async function parNom(nom: string, zone: Zone): Promise<Entreprise | null> {
  const r = await page({ q: nom, ...(zone.length ? { departement: zone.join(",") } : {}), etat_administratif: "A", per_page: "1" });
  return convertir(r.results[0]);
}

/** « * » : toutes les activités privées de l'annuaire, le tri se fait ensuite sur notre liste. */
const SECTIONS = "C,F,G,H,I,J,M,N,P,Q,R,S";
/** L'annuaire met les grandes enseignes en tête, même quand leur siège est ailleurs. On lit donc taille par taille, et on ne compte que les sièges de la zone. */
const PALIERS = [["02"], ["03"], ["01"], ["11"], ["12"], ["00"], ["21", "22", "31"], ["NN"]];
export async function parActivite(codes: string[], zone: Zone, tranches: string[], max: number): Promise<Entreprise[]> {
  const sortie = new Map<string, Entreprise>();
  const paliers = PALIERS.map((p) => p.filter((t) => tranches.includes(t))).filter((p) => p.length);
  const lire = async (palier: string[], but: number) => {
    let n = 0;
    const lirePage = (p: number) => page({
      ...(codes.includes("*") ? { section_activite_principale: SECTIONS } : { activite_principale: codes.join(",") }), ...(zone.length ? { departement: zone.join(",") } : {}), etat_administratif: "A",
      est_entrepreneur_individuel: "false", est_association: "false", per_page: "25", page: String(p), tranche_effectif_salarie: palier.join(","),
    });
    const ajouter = (l: unknown[]) => { for (const b of l) { const e = convertir(b); if (e && (!zone.length || zone.includes(e.departement ?? "")) && !sortie.has(e.siren)) { sortie.set(e.siren, e); n++; } } };
    const premiere = await lirePage(1), total = Math.min(premiere.total_pages, 400);
    // Sur une grande zone, on pioche au hasard : sinon tout le monde verrait toujours les mêmes entreprises
    const hasard = vaste(zone) && total > 8;
    if (!hasard) ajouter(premiere.results);
    const suite = hasard ? [...new Set(Array.from({ length: 12 }, () => 1 + Math.floor(Math.random() * total)))].slice(0, 7) : Array.from({ length: Math.min(total, 8) - 1 }, (_, i) => i + 2);
    for (const p of suite) { if (n >= but) break; ajouter((await lirePage(p)).results); }
  };
  await Promise.all(paliers.map((p) => lire(p, Math.ceil(max / Math.min(paliers.length, 5)))));
  return [...sortie.values()].slice(0, Math.round(max * 1.5));
}

/** Cherche un métier que la liste officielle ne connaît pas : par les mots du nom ou de l'enseigne. À l'appelant de vérifier que l'entreprise le dit vraiment. */
export async function parMots(mots: string[], codes: string[], zone: Zone, tranches: string[], pages = 4): Promise<Entreprise[]> {
  const sortie = new Map<string, Entreprise>();
  await Promise.all(mots.slice(0, 4).map(async (q) => {
    for (let p = 1; p <= pages; p++) {
      const r = await page({ q, ...(codes.length ? { activite_principale: codes.join(",") } : {}), ...(zone.length ? { departement: zone.join(",") } : {}), etat_administratif: "A", est_entrepreneur_individuel: "false", est_association: "false", per_page: "25", page: String(p), tranche_effectif_salarie: tranches.join(",") });
      for (const b of r.results) { const e = convertir(b); if (e && (!zone.length || zone.includes(e.departement ?? ""))) sortie.set(e.siren, e); }
      if (p >= r.total_pages) break;
    }
  }));
  return [...sortie.values()];
}

/** Relève, pour un ancien code, les nouveaux codes que l'annuaire donne aux mêmes entreprises. */
export async function correspondance(code: string): Promise<{ total: number; vers: Record<string, number> }> {
  const r = await page({ activite_principale: code, etat_administratif: "A", per_page: "25" });
  const vers: Record<string, number> = {};
  for (const b of r.results) { const n = Resultat.safeParse(b); const c = n.success ? n.data.activite_principale_naf25 : null; if (c) vers[c] = (vers[c] ?? 0) + 1; }
  return { total: r.total_results, vers };
}
