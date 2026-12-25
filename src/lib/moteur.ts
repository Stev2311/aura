import { after } from "next/server";
import { sql, un, tx, maintenant } from "./db";
import { DEMO, REGLAGES } from "./config";
import { ilYA, joursDepuis } from "./dates";
import { activite, versNaf25, TAILLES, type Taille } from "./naf";
import { noter, type Offre } from "./score";
import { besoinDe, type Constat, type EtatSite, type Site } from "./besoin";
import { chercherSite, type Cible } from "./sources/site";
import { SourceIndisponible, type Entreprise, type Signal } from "./sources/types";
import * as annuaire from "./sources/recherche";
import * as bodacc from "./sources/bodacc";

export type Sources = { annonces: typeof bodacc.annonces; parSiren: typeof annuaire.parSiren; parActivite: typeof annuaire.parActivite; site: (c: Cible) => Promise<Site> };
export type Recherche = { id: number; utilisateur: number; offre: string; departements: string; codes: string; taille: Taille; prix: number | null; cree: string; etat: string; erreur: string | null };

const lienAnnuaire = (siren: string) => `https://annuaire-entreprises.data.gouv.fr/entreprise/${siren}`;
type L = { siren: string; nom: string; naf: string | null; naf25: string | null; adresse: string | null; code_postal: string | null; ville: string | null; departement: string | null; effectif: string | null; creation: string | null; enseigne: string | null; ca: string | number | null; ca_annee: number | null };
export const depuisBase = (l: L): Entreprise => ({ siren: l.siren, nom: l.nom, naf: l.naf, naf25: l.naf25, adresse: l.adresse, codePostal: l.code_postal, ville: l.ville, departement: l.departement, effectif: l.effectif, creation: l.creation, enseigne: l.enseigne, ca: l.ca === null ? null : Number(l.ca), caAnnee: l.ca_annee });
export type LigneSite = { site_etat: string | null; site_url: string | null; site_constats: string | null };
export const siteDeLigne = (l: LigneSite): Site | null => l.site_etat ? { etat: l.site_etat as EtatSite, url: l.site_url, constats: JSON.parse(l.site_constats ?? "[]") as Constat[] } : null;

export async function enregistrer(e: Entreprise) {
  await sql(`insert into entreprises(siren,nom,naf,naf25,adresse,code_postal,ville,departement,effectif,creation,enseigne,ca,ca_annee,maj) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
    on conflict(siren) do update set nom=excluded.nom,naf=excluded.naf,naf25=excluded.naf25,adresse=excluded.adresse,code_postal=excluded.code_postal,ville=excluded.ville,departement=excluded.departement,effectif=excluded.effectif,creation=excluded.creation,enseigne=excluded.enseigne,ca=excluded.ca,ca_annee=excluded.ca_annee,maj=excluded.maj`,
    [e.siren, e.nom, e.naf, e.naf25, e.adresse, e.codePostal, e.ville, e.departement, e.effectif, e.creation, e.enseigne, e.ca, e.caAnnee, maintenant()]);
}

/** Vérifie le site des meilleures entreprises, huit à la fois, sans dépasser le temps donné. Le résultat est gardé 30 jours. */
async function verifierSites(liste: Entreprise[], sources: Sources, ref: Date, delaiMs = 90_000) {
  const sites = new Map<string, Site>(), file = [...liste], fin = Date.now() + delaiMs;
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let e = file.shift(); e && Date.now() < fin; e = file.shift()) {
      const garde = await un<LigneSite>("select site_etat,site_url,site_constats from entreprises where siren=$1 and site_maj > $2", [e.siren, ilYA(30, ref)]);
      const connu = garde && siteDeLigne(garde);
      if (connu) { sites.set(e.siren, connu); continue; }
      const s = await sources.site(e).catch((): Site => ({ etat: "inconnu", url: null, constats: [] }));
      sites.set(e.siren, s);
      if (s.etat !== "inconnu") await sql("update entreprises set site_etat=$1,site_url=$2,site_constats=$3,site_maj=$4 where siren=$5", [s.etat, s.url, JSON.stringify(s.constats), maintenant(), e.siren]);
    }
  }));
  return sites;
}

export async function lancer(id: number, sources: Sources, ref = new Date()): Promise<void> {
  const r = await un<Recherche>("select * from recherches where id=$1", [id]);
  if (!r) return;
  const codes = JSON.parse(r.codes) as string[];
  const deps = JSON.parse(r.departements) as string[];
  const mots = codes.map((c) => activite(c)?.mots ?? "").join(" ");
  const oppose = async (siren: string) => Boolean(await un("select 1 from oppositions where siren=$1", [siren]));
  const enCache = (siren: string) => un<L>("select * from entreprises where siren=$1 and maj > $2", [siren, ilYA(30, ref)]);
  const candidats = new Map<string, { e: Entreprise; s: Signal }>();
  const pannes = new Set<string>();
  const garder = async (e: Entreprise, s: Signal) => { if (!candidats.has(e.siren)) { await enregistrer(e); candidats.set(e.siren, { e, s }); } };
  const essayer = async (f: () => Promise<void>) => { try { await f(); } catch (x) { if (x instanceof SourceIndisponible) pannes.add(x.source); else throw x; } };

  try {
    for (const dep of deps) {
      for (const type of ["creation", "reprise"] as const) {
        await essayer(async () => {
          const liste = await sources.annonces(type, dep, ilYA(REGLAGES.joursBodacc, ref), type === "creation" ? REGLAGES.annoncesMaxParDepartement : 30, mots);
          for (const s of liste) {
            if (candidats.has(s.siren) || (await oppose(s.siren))) continue;
            const connue = await enCache(s.siren);
            const e = connue ? depuisBase(connue) : await sources.parSiren(s.siren);
            if (e) await garder(e, s);
          }
        });
      }
      await essayer(async () => {
        const tranches = TAILLES[r.taille].codes;
        let trouvees = await sources.parActivite(codes, dep, tranches, REGLAGES.entreprisesInstalleesMax);
        const nouveaux = versNaf25(codes);
        if (!trouvees.length && nouveaux.length) trouvees = await sources.parActivite(nouveaux, dep, tranches, REGLAGES.entreprisesInstalleesMax);
        for (const e of trouvees) {
          if (await oppose(e.siren)) continue;
          const j = joursDepuis(e.creation, ref);
          const jeune = j !== null && j <= 545;
          await garder(e, { siren: e.siren, type: jeune ? "jeune" : "aucun", date: jeune ? e.creation : null, source: lienAnnuaire(e.siren) });
        }
      });
    }
    const offre: Offre = { besoin: besoinDe(r.offre), prix: r.prix };
    const classer = (sites?: Map<string, Site>) => [...candidats.values()].flatMap(({ e, s }) => { const n = noter(e, s, codes, r.taille, ref, offre, sites?.get(e.siren) ?? null); return n ? [{ e, s, n }] : []; })
      .sort((a, b) => b.n.score - a.n.score || a.e.siren.localeCompare(b.e.siren)).slice(0, 200);
    let notes = classer();
    if (offre.besoin) notes = classer(await verifierSites(notes.slice(0, REGLAGES.sitesVerifies).map((x) => x.e), sources, ref));
    const panne = [...pannes].map((p, i) => (i ? p.charAt(0).toLowerCase() + p.slice(1) : p)).join(" et ");
    const verbe = pannes.size > 1 ? "ne répondent" : "ne répond";
    await tx(async (t) => {
      await t.q("delete from resultats where recherche=$1", [id]);
      for (const { e, s, n } of notes)
        await t.q("insert into resultats(recherche,siren,score,raisons,signal,signal_date,source) values($1,$2,$3,$4,$5,$6,$7)", [id, e.siren, n.score, JSON.stringify(n.raisons), s.type, s.date, s.source]);
      const etat = !notes.length && panne ? "echec" : "prete";
      const erreur = panne ? (notes.length ? `Résultats incomplets : ${panne} ${verbe} pas en ce moment.` : `${panne} ${verbe} pas en ce moment. Réessayez dans quelques minutes.`) : null;
      await t.q("update recherches set etat=$1, erreur=$2 where id=$3", [etat, erreur, id]);
    });
  } catch (x) {
    console.error("Recherche", id, x);
    await sql("update recherches set etat='echec', erreur='La recherche a échoué. Relancez-la dans quelques minutes.' where id=$1", [id]);
  }
}

export async function sourcesActives(): Promise<Sources> {
  if (DEMO) return (await import("./sources/demo")).sourcesDemo;
  return { annonces: bodacc.annonces, parSiren: annuaire.parSiren, parActivite: annuaire.parActivite, site: chercherSite };
}
/** Lance la recherche après la réponse. `after` garde la fonction Vercel en vie jusqu'au bout. */
export function mettreEnFile(id: number) {
  after(async () => { try { await lancer(id, await sourcesActives()); } catch (e) { console.error("File", e); } });
}
/** Efface ce qui n'a jamais été débloqué après 90 jours. */
export async function menage(ref = new Date()) {
  const limite = ilYA(REGLAGES.joursConservation, ref);
  await tx(async (t) => {
    await t.q("delete from resultats where recherche in (select id from recherches where cree < $1)", [limite]);
    await t.q("delete from entreprises where maj < $1 and siren not in (select siren from fiches) and siren not in (select siren from resultats)", [limite]);
    await t.q("delete from sessions where expire < $1", [Date.now()]);
  });
}
