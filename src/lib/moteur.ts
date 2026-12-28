import { after } from "next/server";
import { sql, un, tx, maintenant } from "./db";
import { DEMO, REGLAGES } from "./config";
import { ilYA, joursDepuis } from "./dates";
import { activite, versNaf25, TAILLES, type Taille } from "./naf";
import { noter, VIFS, type Offre } from "./score";
import { metierDe, TOUTES } from "./metiers";
import { besoinDe, type Constat, type EtatSite, type PlusSite, type Site } from "./besoin";
import { lireDetails } from "./identite";
import { chercherSite, type Cible } from "./sources/site";
import { vaste } from "./zone";
import { convient, type Profil } from "./profil";
import { lireChoix, metierPrecis } from "./viser";
import { SourceIndisponible, type Entreprise, type Signal, type TypeSignal } from "./sources/types";
import * as annuaire from "./sources/recherche";
import * as bodacc from "./sources/bodacc";
import * as evts from "./sources/evenements";
import { marches as lireMarches } from "./sources/boamp";
import { recruteurs } from "./sources/emploi";
import { preparerLieux, trouverLieu } from "./sources/osm";
import { direction, type Direction } from "./sources/dirigeants";
import { completerContacts, contactsDe, graines, grainesParMots, type Contact } from "./sources/joignables";

export type Sources = { annonces: typeof bodacc.annonces; annoncesDe: typeof bodacc.annoncesDe; parMots: typeof annuaire.parMots; parSiren: typeof annuaire.parSiren; parActivite: typeof annuaire.parActivite; site: (c: Cible) => Promise<Site>;
  evenements: typeof evts.evenements; changements: typeof evts.changements; historique: typeof evts.historique; marches: typeof lireMarches; direction: (siren: string) => Promise<Direction>; recruteurs: typeof recruteurs; preparerLieux: (dep: string) => Promise<number> };
export type Recherche = { id: number; utilisateur: number; offre: string; departements: string; codes: string; taille: Taille; prix: number | null; profil: Profil; cree: string; etat: string; erreur: string | null };

const lienAnnuaire = (siren: string) => `https://annuaire-entreprises.data.gouv.fr/entreprise/${siren}`;
type L = { siren: string; nom: string; naf: string | null; naf25: string | null; adresse: string | null; code_postal: string | null; ville: string | null; departement: string | null; effectif: string | null; creation: string | null; enseigne: string | null; ca: string | number | null; ca_annee: number | null; lat: number | null; lon: number | null; details?: string | null };
export const depuisBase = (l: L): Entreprise => ({ siren: l.siren, nom: l.nom, naf: l.naf, naf25: l.naf25, adresse: l.adresse, codePostal: l.code_postal, ville: l.ville, departement: l.departement, effectif: l.effectif, creation: l.creation, enseigne: l.enseigne, ca: l.ca === null ? null : Number(l.ca), caAnnee: l.ca_annee, lat: l.lat, lon: l.lon, details: lireDetails(l.details) });
export type LigneSite = { site_etat: string | null; site_url: string | null; site_constats: string | null; site_plus?: string | null; email?: string | null; tel?: string | null };
export const siteDeLigne = (l: LigneSite): Site | null => l.site_etat ? { etat: l.site_etat as EtatSite, url: l.site_url, constats: JSON.parse(l.site_constats ?? "[]") as Constat[], email: l.email, tel: l.tel, plus: l.site_plus ? JSON.parse(l.site_plus) as PlusSite : null } : null;

export async function enregistrer(e: Entreprise) {
  await sql(`insert into entreprises(siren,nom,naf,naf25,adresse,code_postal,ville,departement,effectif,creation,enseigne,ca,ca_annee,lat,lon,details,maj) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
    on conflict(siren) do update set nom=excluded.nom,naf=excluded.naf,naf25=excluded.naf25,adresse=excluded.adresse,code_postal=excluded.code_postal,ville=excluded.ville,departement=excluded.departement,effectif=excluded.effectif,creation=excluded.creation,enseigne=excluded.enseigne,ca=excluded.ca,ca_annee=excluded.ca_annee,lat=excluded.lat,lon=excluded.lon,details=excluded.details,maj=excluded.maj`,
    [e.siren, e.nom, e.naf, e.naf25, e.adresse, e.codePostal, e.ville, e.departement, e.effectif, e.creation, e.enseigne, e.ca, e.caAnnee, e.lat, e.lon, e.details ? JSON.stringify(e.details) : null, maintenant()]);
}

/** Exécute les tâches par petits groupes. Le débit vers les API publiques est déjà limité dans http.ts. */
async function parGroupe<T>(liste: T[], n: number, f: (x: T) => Promise<void>) {
  const file = [...liste];
  await Promise.all(Array.from({ length: n }, async () => { for (let x = file.shift(); x !== undefined; x = file.shift()) await f(x); }));
}
/** Au-delà de deux millions d'euros ou de vingt salariés, un site introuvable porte sûrement un autre nom : on ne prétend pas qu'il manque. */
export const grande = (e: Entreprise) => (e.ca ?? 0) > 2_000_000 || ["12", "21", "22", "31"].includes(e.effectif ?? "");
/** Regarde le site et les coordonnées des meilleures entreprises. Le résultat est gardé 30 jours. */
async function verifierSites(liste: Entreprise[], sources: Sources, ref: Date, fin: number, contacts = new Map<string, Contact>()) {
  const sites = new Map<string, Site>();
  await parGroupe(liste, 8, async (e) => {
    if (Date.now() > fin) return;
    const garde = await un<LigneSite>("select site_etat,site_url,site_constats,site_plus,email,tel from entreprises where siren=$1 and site_maj > $2 and (site_etat <> 'trouve' or site_plus is not null)", [e.siren, ilYA(30, ref)]);
    const connu = garde && siteDeLigne(garde);
    if (connu && !(connu.etat === "aucun" && grande(e))) { sites.set(e.siren, connu); return; }
    const publie = contacts.get(e.siren), lieu = publie ?? await trouverLieu(e);
    const lu = await sources.site({ ...e, indice: lieu?.site }).catch((): Site => ({ etat: "inconnu", url: null, constats: [] }));
    const s: Site = lu.etat === "aucun" && grande(e) ? { ...lu, etat: "inconnu" } : lu;
    sites.set(e.siren, s);
    const email = s.email ?? lieu?.email ?? null, tel = s.tel ?? lieu?.tel ?? null;
    const origine = (s.email ?? s.tel) ? "site" : (email ?? tel) ? publie?.source ?? "osm" : null;
    if (s.etat !== "inconnu" || origine || connu) await sql("update entreprises set site_etat=$1,site_url=$2,site_constats=$3,site_maj=$4,email=$5,tel=$6,contact_source=$7,site_plus=$8 where siren=$9", [s.etat, s.url, JSON.stringify(s.constats), maintenant(), email, tel, origine, s.plus ? JSON.stringify(s.plus) : null, e.siren]);
  });
  return sites;
}

const DUREE_MAX = 265_000; // Vercel coupe à 300 secondes
export async function lancer(id: number, sources: Sources, ref = new Date()): Promise<void> {
  const debut = Date.now();
  const r = await un<Recherche>("select * from recherches where id=$1", [id]);
  if (!r) return;
  const vise = lireChoix(JSON.parse(r.codes) as string[]), codes = vise.codes, deps = JSON.parse(r.departements) as string[];
  // Jusqu'à trois départements, on lit chacun en détail. Au-delà, ou pour toute la France, une seule lecture de la zone entière
  const zones = vaste(deps) ? [deps] : deps.map((d) => [d]);
  const mots = codes.map((c) => activite(c)?.mots ?? "").join(" ");
  const offre: Offre = { besoin: besoinDe(r.offre), prix: r.prix, metier: metierDe(r.offre) };
  const large = codes.includes(TOUTES) || codes.length >= 10; // assez large pour lire les changements de tout un département
  const utiles = new Set((Object.entries(offre.metier.moments) as [TypeSignal, [number, string]][]).filter(([, [p]]) => p >= 14).map(([t]) => t));
  const refuses = new Set((await sql<{ siren: string }>("select siren from oppositions")).map((x) => x.siren));
  const enCache = (siren: string) => un<L>("select * from entreprises where siren=$1 and maj > $2 and details is not null", [siren, ilYA(30, ref)]);
  const candidats = new Map<string, { e: Entreprise; s: Signal }>();
  const pannes = new Set<string>();
  const garder = async (e: Entreprise, s: Signal) => { if (!candidats.has(e.siren) && !refuses.has(e.siren) && (!deps.length || !e.departement || deps.includes(e.departement))) { candidats.set(e.siren, { e, s }); await enregistrer(e); if (s.capital) await sql("update entreprises set capital=$1 where siren=$2", [s.capital, e.siren]); } };
  const essayer = async (f: () => Promise<void>) => { try { await f(); } catch (x) { if (x instanceof SourceIndisponible) pannes.add(x.source); else throw x; } };
  // Beaucoup de jeunes sociétés refusent d'être démarchées : on retient ce refus 30 jours pour ne pas redemander à l'annuaire
  const ecartees = new Set((await sql<{ siren: string }>("select siren from ecartees where maj > $1", [ilYA(30, ref)])).map((x) => x.siren));
  const suivre = (liste: Signal[]) => parGroupe(liste, 8, async (s) => {
    if (candidats.has(s.siren) || refuses.has(s.siren) || ecartees.has(s.siren)) return;
    const connue = await enCache(s.siren);
    const e = connue ? depuisBase(connue) : await sources.parSiren(s.siren);
    if (e) await garder(e, s);
    else { ecartees.add(s.siren); await sql("insert into ecartees(siren,maj) values($1,$2) on conflict(siren) do update set maj=excluded.maj", [s.siren, maintenant()]); }
  });

  // Ce que chaque entreprise a écrit dans son annonce : la preuve d'un métier que la liste officielle ne connaît pas
  const dits = new Map<string, string>();
  const parMetier = async () => {
    const part = Math.max(1, vise.precis.length), tranches = TAILLES[r.taille].codes;
    for (const p of vise.precis) {
      if (Date.now() > debut + 120_000) break;
      for (const type of ["creation", "reprise"] as const) if (!(r.profil === "naissantes" && type === "reprise")) await essayer(async () => {
        const l = await sources.annoncesDe(p, type, deps, ilYA(r.profil === "naissantes" ? 545 : 1095, ref), Math.round((type === "creation" ? 220 : 90) / part));
        for (const { s, dit } of l) dits.set(s.siren, `${dits.get(s.siren) ?? ""} . ${dit}`);
        // Une annonce ancienne prouve le métier, mais ce n'est plus une nouvelle
        await suivre(l.map(({ s }): Signal => { const j = joursDepuis(s.date, ref) ?? 9999; return j <= 180 ? s : { ...s, type: type === "creation" && j <= 545 ? "jeune" : "aucun", date: type === "creation" && j <= 545 ? s.date : null }; }));
      });
      const installee = async (e: Entreprise) => { if (!metierPrecis(e, vise)) return; const j = joursDepuis(e.creation, ref), jeune = j !== null && j <= 545; await garder(e, { siren: e.siren, type: jeune ? "jeune" : "aucun", date: jeune ? e.creation : null, source: lienAnnuaire(e.siren) }); };
      if (r.profil !== "naissantes") await essayer(async () => { const lire = (c: string[]) => sources.parMots(p.ensemble ? [p.mots.join(" ")] : p.mots, c, deps, tranches, Math.max(2, Math.round(5 / part))), neufs = versNaf25(p.codes);
        let l = await lire(p.codes).catch((x) => { if (!neufs.length) throw x; return []; }); if (!l.length && neufs.length) l = await lire(neufs);
        for (const e of l) await installee(e); });
      await essayer(async () => parGroupe(await grainesParMots(p.ensemble ? p.mots.slice(0, 1) : p.motifs.filter((m) => m.length > 3 && !m.endsWith("$")).map((m) => m.replace(/_/g, " ")), deps, Math.round(80 / part)), 8, async (siren) => {
        if (candidats.has(siren) || refuses.has(siren) || ecartees.has(siren)) return;
        const connue = await enCache(siren), e = connue ? depuisBase(connue) : await sources.parSiren(siren); if (e) await installee(e);
      }));
    }
  };

  try {
    await parMetier();
    const lieux = Promise.all((vaste(deps) ? [] : deps).map((d) => sources.preparerLieux(d).catch(() => 0)));
    if (codes.length) for (const zone of zones) {
      for (const type of ["creation", "reprise"] as const) if (!(r.profil === "naissantes" && type === "reprise") && !((r.profil === "installees" || r.profil === "changent") && type === "creation"))
        await essayer(async () => suivre(await sources.annonces(type, zone, ilYA(REGLAGES.joursBodacc, ref), vaste(deps) ? (type === "creation" ? (r.profil === "naissantes" ? 330 : 100) : r.profil === "changent" ? 330 : 180) : type === "creation" ? Math.round(REGLAGES.annoncesMax / zones.length) : 40, mots)));
      if (large || r.profil === "changent") await essayer(async () => suivre((await sources.changements(zone, ilYA(60, ref))).filter((s) => utiles.has(s.type)).slice(0, 100)));
      if (utiles.has("recrutement")) for (const { e, s } of await sources.recruteurs(codes, zone).catch(() => [])) await garder(e, s);
      await essayer(async () => {
        const tranches = TAILLES[r.taille].codes, nouveaux = versNaf25(codes);
        const lire = (c: string[]) => sources.parActivite(c, zone, tranches, Math.round(REGLAGES.installeesMax / zones.length));
        // Le 1er janvier 2027 l'annuaire passe aux nouveaux codes : si les anciens ne donnent rien, ou sont refusés, on prend les nouveaux
        let trouvees = await lire(codes).catch((x) => { if (!nouveaux.length) throw x; return []; });
        if (!trouvees.length && nouveaux.length) trouvees = await lire(nouveaux);
        for (const e of trouvees) {
          const j = joursDepuis(e.creation, ref), jeune = j !== null && j <= 545;
          await garder(e, { siren: e.siren, type: jeune ? "jeune" : "aucun", date: jeune ? e.creation : null, source: lienAnnuaire(e.siren) });
        }
      });
    }
    // Des entreprises dont le téléphone ou l'e-mail est public : une bonne raison d'appeler ne sert à rien sans numéro
    if (codes.length) await essayer(async () => parGroupe(await graines(codes, deps, r.profil === "naissantes" || r.profil === "changent" ? 70 : vaste(deps) ? 170 : 110, offre.besoin === "site"), 8, async (siren) => {
      if (candidats.has(siren) || refuses.has(siren) || ecartees.has(siren) || Date.now() > debut + 110_000) return;
      const connue = await enCache(siren), e = connue ? depuisBase(connue) : await sources.parSiren(siren);
      if (!e) { ecartees.add(siren); await sql("insert into ecartees(siren,maj) values($1,$2) on conflict(siren) do update set maj=excluded.maj", [siren, maintenant()]); return; }
      const j = joursDepuis(e.creation, ref), jeune = j !== null && j <= 545;
      await garder(e, { siren, type: jeune ? "jeune" : "aucun", date: jeune ? e.creation : null, source: lienAnnuaire(siren) });
    }));
    // Ce qui est arrivé à ces entreprises : on écarte celles en difficulté ou radiées, on remarque celles qui bougent
    await essayer(async () => {
      for (const ev of await sources.evenements([...candidats.keys()], ilYA(120, ref), ilYA(730, ref))) {
        if (ev.difficulte) { candidats.delete(ev.siren); continue; }
        const c = candidats.get(ev.siren);
        if (c && ev.signal && (!VIFS.includes(c.s.type) || (c.s.date ?? "") < (ev.signal.date ?? ""))) c.s = ev.signal;
      }
    });
    for (const zone of zones) await essayer(async () => {
      for (const m of await sources.marches(zone, offre.metier.marches, ilYA(0, ref)))
        await sql("insert into marches(recherche,id,objet,acheteur,limite,lien) values($1,$2,$3,$4,$5,$6) on conflict do nothing", [id, m.id, m.objet, m.acheteur, m.limite, m.lien]);
    });
    await lieux;
    const contacts = await contactsDe([...candidats.keys()]), joints = new Set(contacts.keys());
    // À besoin égal, une entreprise joignable passe devant
    const poids = (x: { e: Entreprise; n: { score: number } }) => x.n.score + (joints.has(x.e.siren) ? 18 : 0);
    const classer = (sites?: Map<string, Site>) => [...candidats.values()].filter(({ e, s }) => convient(r.profil, e, s.type, ref)).flatMap(({ e, s }) => { const p = vise.precis.length ? metierPrecis(e, vise, dits.get(e.siren))?.nom ?? null : null, n = noter(e, s, codes, r.taille, ref, offre, sites?.get(e.siren) ?? null, p); return n ? [{ e, s, n, p }] : []; })
      .sort((a, b) => poids(b) - poids(a) || a.e.siren.localeCompare(b.e.siren)).slice(0, 200);
    let notes = classer();
    const sites = await verifierSites(notes.slice(0, REGLAGES.sitesVerifies).map((x) => x.e), sources, ref, Math.min(Date.now() + 90_000, debut + DUREE_MAX - 20_000), contacts);
    await completerContacts([...candidats.keys()]);
    for (const { siren } of await sql<{ siren: string }>("select siren from entreprises where siren = any($1) and (tel is not null or email is not null)", [[...candidats.keys()]])) joints.add(siren);
    notes = classer(sites);
    const panne = [...pannes].map((p, i) => (i ? p.charAt(0).toLowerCase() + p.slice(1) : p)).join(" et ");
    const verbe = pannes.size > 1 ? "ne répondent" : "ne répond";
    await tx(async (t) => {
      await t.q("delete from resultats where recherche=$1", [id]);
      for (const [i, { e, s, n, p }] of notes.entries())
        await t.q("insert into resultats(recherche,siren,score,raisons,signal,signal_date,source,rang,precis) values($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, e.siren, n.score, JSON.stringify(n.raisons), s.type, s.date, s.source, i + 1, p]);
      const etat = !notes.length && panne ? "echec" : "prete";
      const erreur = panne ? (notes.length ? `Résultats incomplets. ${panne} ${verbe} pas en ce moment.` : `${panne} ${verbe} pas en ce moment. Réessayez dans quelques minutes.`) : null;
      await t.q("update recherches set etat=$1, erreur=$2 where id=$3", [etat, erreur, id]);
    });
    console.log(`Recherche ${id} : ${candidats.size} candidats, ${notes.length} gardés, ${Math.round((Date.now() - debut) / 1000)} s`);
  } catch (x) {
    console.error("Recherche", id, x);
    await sql("update recherches set etat='echec', erreur='La recherche a échoué. Relancez-la dans quelques minutes.' where id=$1", [id]);
  }
}

export async function sourcesActives(): Promise<Sources> {
  if (DEMO) return (await import("./sources/demo")).sourcesDemo;
  return { annonces: bodacc.annonces, annoncesDe: bodacc.annoncesDe, parMots: annuaire.parMots, parSiren: annuaire.parSiren, parActivite: annuaire.parActivite, site: chercherSite,
    evenements: evts.evenements, changements: evts.changements, historique: evts.historique, marches: lireMarches, direction: (s) => direction(s), recruteurs, preparerLieux: (d) => preparerLieux(d) };
}
/** Lance la recherche après la réponse. `after` garde la fonction Vercel en vie jusqu'au bout. */
export function mettreEnFile(id: number) {
  after(async () => { try { await lancer(id, await sourcesActives()); } catch (e) { console.error("File", e); } });
}
const auPlus = <T>(p: Promise<T>, ms: number) => Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);
/** Au moment d'ouvrir une fiche : on relit l'annuaire si les détails manquent, et le site s'il n'a jamais été regardé. */
export async function completer(siren: string, avecSite = true) {
  const l = await un<L & LigneSite & { site_maj: string | null }>("select * from entreprises where siren=$1", [siren]);
  if (!l) return;
  const sources = await sourcesActives();
  let e = depuisBase(l);
  if (!e.details) { const neuf = await auPlus(sources.parSiren(siren), 8_000); if (neuf) { await enregistrer(neuf); e = neuf; } }
  if (avecSite && (!l.site_maj || (l.site_etat === "trouve" && !l.site_plus))) await auPlus(verifierSites([e], sources, new Date(), Date.now() + 15_000, await contactsDe([siren])), 18_000);
  await completerContacts([siren]);
}
export type Etape = { date: string; texte: string; lien: string };
/** Ce que les annonces officielles racontent d'une entreprise. Gardé sept jours. null si le BODACC ne répond pas. */
/** Qui dirige cette société. Relu à chaque ouverture, jamais enregistré : ce sont des noms de personnes. */
export async function dirigeants(siren: string): Promise<Direction | null> { return auPlus((await sourcesActives()).direction(siren).catch(() => null), 9_000); }
export async function historique(siren: string): Promise<Etape[] | null> {
  const garde = await un<{ historique: string }>("select historique from entreprises where siren=$1 and historique_maj > $2 and historique is not null", [siren, ilYA(7)]);
  if (garde) return JSON.parse(garde.historique) as Etape[];
  const lu = await auPlus((await sourcesActives()).historique(siren), 8_000);
  if (lu) await sql("update entreprises set historique=$1, historique_maj=$2 where siren=$3", [JSON.stringify(lu), maintenant(), siren]);
  return lu;
}
/** Efface ce qui n'a jamais été débloqué après 90 jours. */
export async function menage(ref = new Date()) {
  const limite = ilYA(REGLAGES.joursConservation, ref);
  await tx(async (t) => {
    await t.q("delete from resultats where recherche in (select id from recherches where cree < $1)", [limite]);
    await t.q("delete from entreprises where maj < $1 and siren not in (select siren from fiches) and siren not in (select siren from resultats)", [limite]);
    await t.q("delete from ecartees where maj < $1", [ilYA(30, ref)]);
    await t.q("delete from sessions where expire < $1", [Date.now()]);
  });
}
