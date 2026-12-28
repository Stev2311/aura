import { beforeEach, describe, expect, it, vi } from "vitest";
import { maintenant, sql, un } from "@/lib/db";
import { charger, lire, lireFrais, regler } from "@/lib/reglages";
import { fermer, ouvrir } from "@/lib/coffre";
import { refusDeChercher, recherchesRestantes } from "@/lib/limites";
import { LIMITES } from "@/lib/config";
import { filtreZone, nomZone } from "@/lib/zone";
import { annonces } from "@/lib/sources/bodacc";
import { parActivite } from "@/lib/sources/recherche";
import { lancer, type Sources } from "@/lib/moteur";
import type { Entreprise } from "@/lib/sources/types";

beforeEach(async () => {
  await sql("truncate utilisateurs, recherches, entreprises, resultats, fiches, oppositions, sessions, jetons, reglages, factures, compteurs, lieux, lieux_maj, marches, ecartees, avis restart identity cascade");
  for (const [id, m] of [[1, "a@a.fr"], [2, "b@b.fr"]]) await sql("insert into utilisateurs(id,email,passe,cree,credits) values($1,$2,'x',$3,10)", [id, m, maintenant()]);
});
const u = (id = 1) => ({ id, offre: "gratuit", admin: false });
const recherche = async (utilisateur = 1, etat = "brouillon", deps = "[]") => (await un<{ id: number }>("insert into recherches(utilisateur,offre,departements,codes,taille,cree,etat,lancee) values($1,'Je crée des sites',$2,'[\"56.10A\"]','toutes',$3,$4,$3) returning id", [utilisateur, deps, maintenant(), etat]))!.id;

describe("coffre des clés", () => {
  it("n'écrit jamais une clé en clair, et la relit", async () => {
    await regler("stripe_cle", "sk_test_secret"); await charger(true);
    const l = (await un<{ valeur: string }>("select valeur from reglages where cle='stripe_cle'"))!.valeur;
    expect(l).not.toContain("secret"); expect(lire("stripe_cle")).toBe("sk_test_secret"); expect(await lireFrais("stripe_cle")).toBe("sk_test_secret");
  });
  it("protège une clé enregistrée avant, et refuse une valeur abîmée", async () => {
    await sql("insert into reglages values('smtp_passe','ancien')"); await charger(true);
    expect(lire("smtp_passe")).toBe("ancien"); expect((await un<{ valeur: string }>("select valeur from reglages"))!.valeur.startsWith("v1:")).toBe(true);
    const f = fermer("x"), b = Buffer.from(f.slice(3), "base64"); b[b.length - 1]! ^= 1;
    vi.spyOn(console, "error").mockImplementation(() => {}); expect(ouvrir("v1:" + b.toString("base64"))).toBe(""); expect(fermer("x")).not.toBe(f);
  });
});

describe("limites", () => {
  it("par compte et par jour, sans gêner le voisin", async () => {
    for (let i = 0; i < LIMITES.recherches.gratuit; i++) expect(await refusDeChercher(u(), 100 + i, false)).toBeNull();
    expect(await refusDeChercher(u(), 200, false)).toContain("recherches du jour"); expect(await recherchesRestantes(u())).toBe(0);
    expect(await refusDeChercher(u(2), 201, false)).toBeNull(); expect(await recherchesRestantes(u(2))).toBe(LIMITES.recherches.gratuit - 1);
  });
  it("une seule à la fois par compte, et un nombre limité en tout, sans décompter", async () => {
    await recherche(1, "en_cours"); expect(await refusDeChercher(u(), 99, false)).toContain("déjà une recherche en cours"); expect(await refusDeChercher(u(2), 99, false)).toBeNull();
    for (let i = 0; i < LIMITES.enMemeTemps; i++) await recherche(1, "en_cours");
    expect(await refusDeChercher(u(2), 99, false)).toContain("Beaucoup de monde"); expect(await recherchesRestantes(u(2))).toBe(LIMITES.recherches.gratuit - 1);
  });
  it("une panne ne coûte pas une recherche", async () => { expect(await refusDeChercher(u(), 7, true)).toBeNull(); expect(await recherchesRestantes(u())).toBe(LIMITES.recherches.gratuit); });
  it("plafond du jour, tous comptes confondus", async () => { await sql("insert into compteurs values('recherches:tous',$1,$2)", [LIMITES.recherchesTous, Date.now() + 1e7]); expect(await refusDeChercher(u(), 7, false)).toContain("limite de recherches pour aujourd'hui"); });
});

describe("toute la France", () => {
  const appels = (reponse: (u: URL) => unknown) => { const vus: URL[] = []; vi.stubGlobal("fetch", async (a: string) => { const x = new URL(a); vus.push(x); return new Response(JSON.stringify(reponse(x))); }); return vus; };
  it("se dit et se filtre simplement", () => {
    expect(nomZone([])).toBe("Toute la France"); expect(nomZone(["33"])).toBe("Gironde"); expect(nomZone(["33", "40", "47", "24", "64"])).toBe("Gironde, Landes, Lot-et-Garonne et 2 autres départements");
    expect(filtreZone("d", [])).toBe(""); expect(filtreZone("d", ["33", "2A"])).toBe('d in ("33","2A")');
  });
  it("interroge les annonces sans département, sur les activités visées", async () => {
    const vus = appels(() => ({ results: [] })); await annonces("reprise", [], "2026-11-11", 40, "restaurant bar"); vi.unstubAllGlobals();
    const w = vus[0]!.searchParams.get("where")!; expect(w).not.toContain("numerodepartement"); expect(w).toContain('search(listeetablissements,"resta")');
    await expect(annonces("reprise", ['33" or 1=1'], "2026-11-11", 40, "x")).rejects.toThrow();
  });
  it("pioche dans tout l'annuaire au lieu de prendre toujours les mêmes", async () => {
    const vus = appels(() => ({ results: [], total_results: 9999, total_pages: 400 })); await parActivite(["56.10A"], [], ["02"], 50); vi.unstubAllGlobals();
    expect(vus.length).toBeGreaterThan(5); expect(vus.every((x) => !x.searchParams.has("departement"))).toBe(true); expect(Math.max(...vus.map((x) => Number(x.searchParams.get("page"))))).toBeGreaterThan(8);
  });
  it("garde des entreprises de partout, en une seule lecture", async () => {
    const ent = (siren: string, departement: string): Entreprise => ({ siren, nom: "E", naf: "56.10A", naf25: null, adresse: "1 rue", codePostal: "33000", ville: "X", departement, effectif: "01", creation: "2020-01-01", enseigne: null, ca: null, caAnnee: null, lat: null, lon: null }); let n = 0;
    const s: Sources = { annoncesDe: async () => [], parMots: async () => [], direction: async () => ({ personnes: [], societes: [] }), annonces: async () => [], evenements: async () => [], changements: async () => [], marches: async () => [], recruteurs: async () => [], historique: async () => [], preparerLieux: async () => { throw new Error("inutile"); }, site: async () => ({ etat: "aucun", url: null, constats: [] }), parSiren: async () => null, parActivite: async () => { n++; return [ent("111111111", "33"), ent("222222222", "59")]; } };
    const r = await recherche(1, "en_cours"); await lancer(r, s); expect(await sql("select 1 from resultats where recherche=$1", [r])).toHaveLength(2); expect(n).toBe(1);
  });
});

describe("adresse du propriétaire", () => {
  it("libérée une seule fois, l'ancien compte garde ses données, le nouveau n'est jamais touché", async () => {
    process.env.ADMIN_EMAIL = "chef@essai.fr"; const g = globalThis as unknown as { prete?: Promise<void> };
    await sql("delete from travaux"); await sql("insert into utilisateurs(id,email,passe,cree,credits,utilises,admin) values(7,'chef@essai.fr','x','2026-12-25T00:00:00Z',10,1,true)"); await sql("insert into sessions values('s7',7,$1)", [Date.now() + 1e9]);
    g.prete = undefined; await sql("select 1");
    expect(await un("select email,admin,utilises from utilisateurs where id=7")).toEqual({ email: "ancien-7-chef@essai.fr", admin: false, utilises: 1 }); expect(await sql("select 1 from sessions")).toHaveLength(0);
    await sql("insert into utilisateurs(id,email,passe,cree,credits) values(8,'chef@essai.fr','x','2026-12-26T21:45:00Z',10)"); g.prete = undefined; await sql("select 1");
    expect((await un<{ email: string }>("select email from utilisateurs where id=8"))!.email).toBe("chef@essai.fr"); delete process.env.ADMIN_EMAIL;
  });
});

describe("offre de lancement", () => {
  it("15 crédits aux 50 premiers, 10 ensuite, et le propriétaire ne prend la place de personne", async () => {
    const { creditsDeBienvenue, placesRestantes } = await import("@/lib/lancement"), { tx } = await import("@/lib/db");
    await sql("truncate utilisateurs restart identity cascade"); await sql("insert into utilisateurs(email,passe,cree,credits,lancement) select 'p'||g||'@x.fr','x','2026',15,true from generate_series(1,49) g");
    expect(await placesRestantes()).toBe(1); expect(await tx((t) => creditsDeBienvenue(t, "n@x.fr"))).toEqual({ credits: 15, lancement: true });
    await sql("insert into utilisateurs(email,passe,cree,credits,lancement) values('n@x.fr','x','2026',15,true)"); expect(await placesRestantes()).toBe(0); expect(await tx((t) => creditsDeBienvenue(t, "z@x.fr"))).toEqual({ credits: 10, lancement: false });
    process.env.ADMIN_EMAIL = "chef@essai.fr"; expect(await tx((t) => creditsDeBienvenue(t, "chef@essai.fr"))).toEqual({ credits: 15, lancement: false }); delete process.env.ADMIN_EMAIL;
  });
});

describe("offre fondateur", () => {
  it("réservée aux premiers comptes, jusqu'au 3 janvier, et un prix réservé reste acquis", async () => {
    const { etatFondateur, memeCode, prixFr, reduit } = await import("@/lib/fondateur"), av = new Date("2027-01-03T22:00:00Z"), ap = new Date("2027-01-04T00:00:00Z"), c = { email: "a@a.fr", lancement: true, fondateur: null, fondateur_offre: null };
    expect(etatFondateur(c, av)).toMatchObject({ propose: true, remise: false }); expect(etatFondateur({ ...c, lancement: false, fondateur: "x" }, av)).toMatchObject({ propose: false, remise: false });
    expect(etatFondateur({ ...c, fondateur: "x" }, av).remise).toBe(true); expect(etatFondateur({ ...c, fondateur: "x" }, ap).remise).toBe(false); expect(etatFondateur({ ...c, fondateur: "x", fondateur_offre: "solo" }, ap).remise).toBe(true);
    expect(memeCode(" fondateur 40")).toBe(true); expect(memeCode("FONDATEUR50")).toBe(false); expect([prixFr(reduit(39)), prixFr(reduit(79)), prixFr(reduit(149)), prixFr(39)]).toEqual(["23,40\u00a0€", "47,40\u00a0€", "89,40\u00a0€", "39\u00a0€"]);
  });
});
