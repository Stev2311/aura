import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateKeyPair, SignJWT } from "jose";
import type Stripe from "stripe";
import { sql, un, tx, autorise, maintenant } from "@/lib/db";
import { lancer, menage, enregistrer, type Sources, depuisBase, siteDeLigne, type LigneSite } from "@/lib/moteur";
import { preparerLieux, trouverLieu } from "@/lib/sources/osm";
import { debloquer, retirer } from "@/lib/fiches";
import { relierGoogle, verifierJetonGoogle } from "@/lib/google";
import { creerJeton, jetonValable, utiliserJeton } from "@/lib/jetons";
import { appliquer, clientStripe } from "@/lib/paiement";
import { regler, charger } from "@/lib/reglages";
import type { Entreprise, Signal } from "@/lib/sources/types";

const REF = new Date("2026-12-24T10:00:00Z");
const ent = (siren: string, x: Partial<Entreprise> = {}): Entreprise => ({ siren, nom: "E" + siren, naf: "56.10A", naf25: null, adresse: "1 rue", codePostal: "16100", ville: "Cognac", departement: "16", effectif: "01", creation: "2020-01-01", enseigne: null, ca: null, caAnnee: null, lat: null, lon: null, ...x });

beforeEach(async () => {
  await sql("truncate utilisateurs, recherches, entreprises, resultats, fiches, oppositions, sessions, jetons, reglages, factures, compteurs, lieux, lieux_maj, marches, ecartees restart identity cascade");
});
const u1 = async (credits = 10, utilises = 4) => (await un<{ id: number }>("insert into utilisateurs(id,email,passe,cree,credits,utilises) values(1,'a@a.fr','x',$1,$2,$3) returning id", [maintenant(), credits, utilises]))!.id;
const user = (id = 1) => un<Record<string, unknown>>("select * from utilisateurs where id=$1", [id]);

const src = (x: Partial<Sources> = {}): Sources => ({
  annoncesDe: async () => [], parMots: async () => [], direction: async () => ({ personnes: [], societes: [] }),
  annonces: async (t) => (t === "creation" ? [{ siren: "111111111", type: "creation", date: "2026-12-20", source: "https://www.bodacc.fr/a" } as Signal] : []),
  evenements: async () => [], changements: async () => [], marches: async () => [], recruteurs: async () => [], historique: async () => [], preparerLieux: async () => 0, site: async () => ({ etat: "aucun", url: null, constats: [] }), parSiren: async (n) => ent(n), parActivite: async () => ["222222222", "333333333", "111111111"].map((n) => ent(n)), ...x,
});
async function recherche(codes = '["56.10A"]') {
  return (await un<{ id: number }>("insert into recherches(utilisateur,offre,departements,codes,taille,cree,etat) values(1,'Sites','[\"16\"]',$2,'toutes',$1,'en_cours') returning id", [maintenant(), codes]))!.id;
}

describe("moteur Postgres", () => {
  it("cherche, classe, ne double pas", async () => {
    await u1(); const r = await recherche(); await lancer(r, src(), REF);
    const rows = await sql<{ siren: string; signal: string }>("select siren,signal from resultats where recherche=$1 order by score desc", [r]);
    expect(rows).toHaveLength(3); expect(rows[0]).toEqual({ siren: "111111111", signal: "creation" });
  });
  it("vérifie les sites une seule fois et garde le résultat", async () => {
    await u1(); let n = 0; const site = async () => { n++; return { etat: "aucun" as const, url: null, constats: [] }; };
    const r = await recherche(); await lancer(r, src({ site }), REF); await lancer(await recherche(), src({ site }), REF); expect(n).toBe(3);
    expect((await un<{ raisons: string }>("select raisons from resultats where recherche=$1 limit 1", [r]))!.raisons).toContain("Aucun site trouvé");
  });
  it("écarte les entreprises en difficulté, remarque celles qui bougent, garde les marchés", async () => {
    await u1(); const r = await recherche();
    await lancer(r, src({ evenements: async () => [{ siren: "222222222", difficulte: true, signal: null }, { siren: "333333333", difficulte: false, signal: { siren: "333333333", type: "demenagement", date: "2026-12-10", source: "https://www.bodacc.fr/b" } }],
      marches: async () => [{ id: "26-1", objet: "Site internet", acheteur: "Ville", limite: "2027-01-20", lien: "https://www.boamp.fr/x" }] }), REF);
    const l = await sql<{ siren: string; signal: string }>("select siren,signal from resultats where recherche=$1 order by siren", [r]);
    expect(l).toEqual([{ siren: "111111111", signal: "creation" }, { siren: "333333333", signal: "demenagement" }]);
    expect(await sql("select 1 from marches where recherche=$1", [r])).toHaveLength(1);
  });
  it("ne dit pas « aucun site » pour une grande entreprise", async () => {
    await u1(); const r = await recherche(); await lancer(r, src({ parActivite: async () => [ent("222222222", { ca: 5_000_000, caAnnee: 2025 }), ent("333333333")] }), REF);
    const l = await sql<{ siren: string; raisons: string }>("select siren,raisons from resultats where recherche=$1", [r]); const de = (s: string) => l.find((x) => x.siren === s)!.raisons;
    expect(de("222222222")).toContain("non vérifié"); expect(de("333333333")).toContain("Aucun site trouvé");
  });
  it("OpenStreetMap : lu une fois, rapproché par nom et par distance", async () => {
    let n = 0; const faux = (async () => { n++; return new Response(JSON.stringify({ elements: [{ lat: 45.69, lon: -0.33, tags: { name: "La Table du Quai", phone: "+33 5 45 00 00 00", website: "latable.fr" } }] })); }) as unknown as typeof fetch;
    expect(await preparerLieux("16", faux)).toBe(1); expect(await preparerLieux("16", faux)).toBe(1); expect(n).toBe(1);
    const e = { nom: "SARL LA TABLE DU QUAI", enseigne: null, departement: "16", lat: 45.6901, lon: -0.3301 };
    expect(await trouverLieu(e)).toEqual({ site: "https://latable.fr/", tel: "05 45 00 00 00", email: null }); expect(await trouverLieu({ ...e, lat: 45.8 })).toBeNull();
  });
  it("continue si une source tombe, le dit si tout tombe", async () => {
    await u1(); const r = await recherche();
    const ko = async () => { const { SourceIndisponible } = await import("@/lib/sources/types"); throw new SourceIndisponible("Le BODACC", "503"); };
    await lancer(r, src({ annonces: ko }), REF);
    expect((await un<{ etat: string; erreur: string }>("select etat,erreur from recherches where id=$1", [r]))!.erreur).toContain("BODACC");
    const r2 = await recherche(); await lancer(r2, src({ annonces: ko, parActivite: ko }), REF);
    expect((await un<{ etat: string }>("select etat from recherches where id=$1", [r2]))!.etat).toBe("echec");
  });
  it("quota : une seule fois par fiche, pas de dépassement", async () => {
    await u1(6, 4); const r = await recherche(); await lancer(r, src(), REF);
    expect(await debloquer(1, r, 1)).toEqual({ etat: "ok", siren: "111111111" }); expect(await debloquer(1, r, 1)).toMatchObject({ etat: "ok" });
    expect(await debloquer(1, r, 2)).toMatchObject({ etat: "ok" }); expect(await debloquer(1, r, 3)).toEqual({ etat: "quota" }); expect(await debloquer(1, r, 99)).toEqual({ etat: "introuvable" });
    expect((await user())!.utilises).toBe(6);
  });
  it("interdit de débloquer la recherche d'un autre", async () => {
    await u1(); await un("insert into utilisateurs(id,email,passe,cree,credits) values(2,'b@b.fr','x',$1,10) returning id", [maintenant()]);
    const r = await recherche(); await lancer(r, src(), REF);
    expect(await debloquer(2, r, 1)).toEqual({ etat: "introuvable" }); expect((await user(2))!.utilises).toBe(0);
  });
  it("retrait : partout et pour toujours", async () => {
    await u1(); const r = await recherche(); await lancer(r, src(), REF); await debloquer(1, r, 1);
    await retirer("111111111", ""); expect((await sql("select 1 from fiches"))).toHaveLength(0);
    await lancer(r, src(), REF); expect(await un("select 1 from resultats where siren='111111111'")).toBeUndefined();
  });
  it("ménage sans toucher aux fiches débloquées", async () => {
    await u1(); const r = await recherche(); await lancer(r, src(), REF); await debloquer(1, r, 1);
    await menage(new Date(Date.now() + 200 * 86400000));
    expect(await sql("select siren from entreprises")).toEqual([{ siren: "111111111" }]);
  });
  it("garde les détails de l'entreprise et le site jusqu'à la fiche", async () => {
    await u1(); const r = await recherche(); const details = { siret: "22222222200012", forme: "Société par actions simplifiée (SAS)", categorie: "PME", etablissements: 2, effectifAnnee: "2024", installation: null, comptes: [{ annee: 2025, ca: 300000, resultat: -500 }], labels: ["RGE"], conventions: [] };
    const plus = { outils: ["Wix"], reseaux: [], presentation: null };
    await lancer(r, src({ parActivite: async () => [ent("222222222", { details })], site: async () => ({ etat: "trouve", url: "https://x.fr/", constats: [], plus }) }), REF);
    const l = (await un<Parameters<typeof depuisBase>[0] & LigneSite>("select * from entreprises where siren='222222222'"))!;
    expect(depuisBase(l).details).toEqual(details); expect(siteDeLigne(l)!.plus).toEqual(plus);
    expect((await sql<{ rang: number }>("select rang from resultats where recherche=$1 order by rang", [r])).map((x) => x.rang)).toEqual([1, 2]);
  });
  it("limite les essais", async () => { expect([await autorise("k", 2, 60000), await autorise("k", 2, 60000), await autorise("k", 2, 60000)]).toEqual([true, true, false]); });
});

describe("Google", () => {
  it("vérifie signature, aud, nonce, email", async () => {
    const { publicKey, privateKey } = await generateKeyPair("RS256"); const autre = await generateKeyPair("RS256");
    const jeton = (x: object = {}, k = privateKey, aud = "client") => new SignJWT({ email: "A@A.fr", email_verified: true, nonce: "n", ...x }).setProtectedHeader({ alg: "RS256" }).setSubject("g1").setIssuer("https://accounts.google.com").setAudience(aud).setExpirationTime("5m").sign(k);
    const lire = async () => publicKey;
    expect(await verifierJetonGoogle(await jeton(), "client", "n", lire)).toEqual({ sub: "g1", email: "a@a.fr" });
    await expect(verifierJetonGoogle(await jeton({}, autre.privateKey), "client", "n", lire)).rejects.toThrow();
    await expect(verifierJetonGoogle(await jeton({}, privateKey, "x"), "client", "n", lire)).rejects.toThrow();
    await expect(verifierJetonGoogle(await jeton({ nonce: "z" }), "client", "n", lire)).rejects.toThrow();
    await expect(verifierJetonGoogle(await jeton({ email_verified: false }), "client", "n", lire)).rejects.toThrow();
  });
  it("crée (15 crédits de lancement), retrouve, et retire l'accès de l'imposteur", async () => {
    const id = await relierGoogle({ sub: "g2", email: "b@b.fr" });
    expect(await user(id)).toMatchObject({ credits: 15, lancement: true, verifie: true, passe: null });
    expect(await relierGoogle({ sub: "g2", email: "z@z.fr" })).toBe(id);
    await sql("insert into utilisateurs(id,email,passe,cree,credits,verifie) values(5,'c@c.fr','x',$1,10,false)", [maintenant()]);
    await sql("insert into sessions values('s',5,$1)", [Date.now() + 1e10]);
    await relierGoogle({ sub: "g9", email: "c@c.fr" });
    expect(await user(5)).toMatchObject({ passe: null, verifie: true, google: "g9" });
    expect(await sql("select 1 from sessions where utilisateur=5")).toHaveLength(0);
  });
});

describe("jetons", () => {
  it("usage unique, un nouveau annule l'ancien, et l'empreinte seule est stockée", async () => {
    await u1();
    const a = await tx((t) => creerJeton(t, "oubli", 1)); const b = await tx((t) => creerJeton(t, "oubli", 1));
    expect(await tx((t) => jetonValable(t, "oubli", a))).toBeUndefined();
    expect(await tx((t) => jetonValable(t, "oubli", b))).toMatchObject({ utilisateur: 1 });
    expect(JSON.stringify(await sql("select * from jetons"))).not.toContain(b);
    expect(await tx((t) => utiliserJeton(t, "oubli", b))).toMatchObject({ utilisateur: 1 });
    expect(await tx((t) => utiliserJeton(t, "oubli", b))).toBeUndefined();
  });
});

describe("Stripe", () => {
  beforeEach(async () => { await regler("stripe_prix_solo", "p_solo"); await regler("stripe_prix_pro", "p_pro"); await regler("stripe_prix_agence", "p_agence"); await charger(true); });
  const facture = (id: string, raison = "subscription_cycle") => ({ type: "invoice.paid", data: { object: { id, billing_reason: raison, parent: { subscription_details: { subscription: "sub_1" } } } } }) as unknown as Stripe.Event;
  const maj = (type = "customer.subscription.updated") => ({ type, data: { object: { id: "sub_1" } } }) as unknown as Stripe.Event;
  const abo = (x: object = {}) => async () => ({ id: "sub_1", status: "active" as const, metadata: { utilisateur: "1", offre: "solo" }, customer: "cus_1", cancel_at: null, prix: "p_solo", ...x });
  it("ouvre 100 fiches une seule fois, sans report", async () => {
    await u1();
    await appliquer(facture("in_1", "subscription_create"), abo()); await appliquer(facture("in_1", "subscription_create"), abo());
    expect(await user()).toMatchObject({ offre: "solo", credits: 104, utilises: 4, abonnement: "sub_1", client_stripe: "cus_1" });
    await appliquer(facture("in_2"), abo()); expect((await user())!.credits).toBe(104);
  });
  it("ignore non actif / facture sans rapport", async () => {
    await u1(); await appliquer(facture("in_1"), abo({ status: "past_due" })); await appliquer(facture("in_3", "manual"), abo());
    expect((await user())!.credits).toBe(10);
  });
  it("la formule Agence donne ses 800 crédits", async () => {
    await u1(); await appliquer(facture("in_1"), abo({ prix: "p_agence" })); expect(await user()).toMatchObject({ offre: "agence", credits: 804 });
  });
  it("le client Stripe porte les mentions de facture, et se refait si le compte a changé", async () => {
    await u1(); const crees: { invoice_settings?: { footer?: string } }[] = []; vi.stubEnv("EDITEUR_TVA", "TVA non applicable, article 293 B du CGI");
    const s = { customers: { retrieve: async (id: string) => { if (id === "cus_ancien") throw Object.assign(new Error(), { code: "resource_missing" }); return { id }; }, create: async (x: object) => { crees.push(x); return { id: "cus_neuf" }; } } } as unknown as Stripe;
    const c = { id: 1, email: "a@a.fr", societe: null };
    expect(await clientStripe({ ...c, client_stripe: "cus_ancien" }, s)).toBe("cus_neuf"); expect(crees[0]!.invoice_settings!.footer).toContain("293 B"); expect((await user())!.client_stripe).toBe("cus_neuf");
    expect(await clientStripe({ ...c, client_stripe: "cus_neuf" }, s)).toBe("cus_neuf"); expect(crees).toHaveLength(1); vi.unstubAllEnvs();
  });
  it("suit la résiliation puis ferme", async () => {
    await u1(); await appliquer(facture("in_1"), abo({ prix: "p_pro" })); expect((await user())!.credits).toBe(304);
    await appliquer(maj(), abo({ cancel_at: 1800000000 })); expect(await user()).toMatchObject({ abonnement_fin: "2027-01-15T08:00:00.000Z" });
    await appliquer(maj("customer.subscription.deleted"), abo({ status: "canceled" })); expect(await user()).toMatchObject({ offre: "gratuit", credits: 4, abonnement: null });
  });
});

describe("viser un métier précis", () => {
  it("ne garde que celles qui le disent, dans leur nom ou leur annonce", async () => {
    await u1(); const id = await recherche('["=tatoueurs"]'), t = (n: string, nom: string, naf = "96.09Z") => ent(n, { nom, naf });
    let general = 0;
    await lancer(id, src({ annonces: async () => { general++; return []; }, parActivite: async () => { general++; return []; },
      annoncesDe: async (_, type) => (type === "creation" ? [{ s: { siren: "444444444", type, date: "2026-12-20", source: "https://www.bodacc.fr/a" }, dit: "Tatouage et piercing" }, { s: { siren: "555555555", type, date: "2025-01-02", source: "https://www.bodacc.fr/b" }, dit: "studio de tatouage" }] : []),
      parSiren: async (n) => t(n, "MAISON NOIRE"), parMots: async () => [t("666666666", "BLACK TATTOO"), t("777777777", "TOILETTAGE DU PORT"), t("888888888", "TATOU TRANSPORTS", "49.41A")] }), new Date("2026-12-24T10:00:00Z"));
    const l = await sql<{ siren: string; precis: string; signal: string }>("select siren,precis,signal from resultats where recherche=$1 order by siren", [id]);
    expect(l.map((x) => x.siren)).toEqual(["444444444", "555555555", "666666666"]); expect(new Set(l.map((x) => x.precis))).toEqual(new Set(["Tatoueurs"])); expect(general).toBe(0);
    expect(l[0]!.signal).toBe("creation"); expect(l[1]!.signal).not.toBe("creation"); // une annonce de 2025 n'est plus une nouvelle
  });
  it("accepte des mots inconnus de toute liste", async () => {
    await u1(); const id = await recherche('["~aquaponie"]');
    await lancer(id, src({ parMots: async () => [ent("666666666", { nom: "AQUAPONIE DU SUD", naf: "03.22Z" }), ent("777777777", { nom: "AQUA SERVICE" })] }));
    expect((await sql<{ siren: string }>("select siren from resultats where recherche=$1", [id])).map((x) => x.siren)).toEqual(["666666666"]);
  });
});
