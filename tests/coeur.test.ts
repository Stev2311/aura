import { describe, expect, it } from "vitest";
import { convertir } from "@/lib/sources/recherche";
import { correspond, sirenDuRegistre, versSignal } from "@/lib/sources/bodacc";
import { debuts } from "@/lib/mots";
import { ciblageSimple, cibler, lireChoix } from "@/lib/ciblage";
import { noter } from "@/lib/score";
import { sirenValide, cellule } from "@/lib/fiches";
import { besoinDe, type Site } from "@/lib/besoin";
import { budgetDe } from "@/lib/budget";
import { adresses, chercherSite, constater, prive, reconnaitre, type Cible } from "@/lib/sources/site";
import { chiffrer, verifier } from "@/lib/passe";
import { ACTIVITES } from "@/lib/naf";
import type { Entreprise, Signal } from "@/lib/sources/types";

const REF = new Date("2026-12-24T10:00:00Z");
const brut = (x: object = {}) => ({ siren: "123456782", nom_complet: "LA TABLE", nom_raison_sociale: "LA TABLE", nature_juridique: "5710", etat_administratif: "A", activite_principale: "56.10A",
  statut_diffusion: "O", opposition_diffusion_commerciale: false, tranche_effectif_salarie: "01", date_creation: "2026-12-10",
  siege: { adresse: "1 RUE X 16100 COGNAC", code_postal: "16100", libelle_commune: "COGNAC", departement: "16" },
  dirigeants: [{ nom: "DUPONT", prenoms: "JEAN" }], complements: { est_entrepreneur_individuel: false } , ...x });
const ent = (siren: string, x: Partial<Entreprise> = {}): Entreprise => ({ siren, nom: "E" + siren, naf: "56.10A", naf25: null, adresse: "1 rue", codePostal: "16100", ville: "Cognac", departement: "16", effectif: "01", creation: "2020-01-01", enseigne: null, ca: null, caAnnee: null, ...x });

describe("exclusions", () => {
  it("garde une société, jette les dirigeants", () => {
    const e = convertir(brut())!; expect(e.nom).toBe("LA TABLE"); expect(JSON.stringify(e)).not.toMatch(/DUPONT|JEAN/);
  });
  it.each([
    ["entrepreneur individuel", { nature_juridique: "1000" }], ["asso", { nature_juridique: "9220" }], ["commune", { nature_juridique: "7210" }],
    ["fermée", { etat_administratif: "C" }], ["diffusion [ND]", { nom_raison_sociale: "[ND]" }], ["nature absente", { nature_juridique: null }],
    ["opposition", { opposition_diffusion_commerciale: true }], ["opposition inconnue", { opposition_diffusion_commerciale: undefined }], ["diffusion partielle", { statut_diffusion: "P" }],
  ])("refuse : %s", (_, x) => expect(convertir(brut(x))).toBeNull());
});
describe("bodacc", () => {
  it("numéro avec/sans espaces", () => { expect(sirenDuRegistre(["123 456 782"])).toBe("123456782"); expect(sirenDuRegistre(null)).toBeNull(); });
  it("aucun nom, source bodacc.fr", () => {
    const s = versSignal({ id: "A1", dateparution: "2026-12-20", registre: ["123456782"], commercant: "Jean Dupont", url_complete: "https://piege.example/x" }, "creation")!;
    expect(s.source).toMatch(/^https:\/\/www\.bodacc\.fr\//); expect(JSON.stringify(s)).not.toMatch(/Jean|Dupont/);
  });
  it("activité écrite autrement", () => { const v = debuts("restaurant restaurateur"); expect(correspond({ listeetablissements: '{"a":"Restauration traditionnelle"}' }, v)).toBe(true); expect(correspond({ listeetablissements: '{"a":"Location terrains"}' }, v)).toBe(false); });
});
describe("ciblage", () => {
  it("codes valides et uniques", () => { expect(new Set(ACTIVITES.map((a) => a.code)).size).toBe(ACTIVITES.length); for (const a of ACTIVITES) expect(a.code).toMatch(/^\d\d\.\d\d[A-Z]$/); });
  it("suit le client", () => expect(ciblageSimple("Création de sites internet", "restaurants")[0]).toBe("56.10A"));
  it("lit « pour les … »", () => expect(ciblageSimple("Je fais des sites pour les coiffeurs", "")).toEqual(["96.02A"]));
  it("n'invente rien", () => expect(ciblageSimple("xyz", "")).toEqual([]));
  it("retire les codes inventés par l'IA", () => { expect(lireChoix('x {"codes":["56.10A","99.99Z"]}')).toEqual(["56.10A"]); expect(lireChoix("non")).toEqual([]); });
  it("se passe de l'IA", async () => expect(await cibler("sites", "restaurants", async () => null)).toContain("56.10A"));
});
describe("score", () => {
  const s = (type: Signal["type"], date: string | null): Signal => ({ siren: "1", type, date, source: "" });
  it("création récente > installée", () => {
    const a = noter(ent("1"), s("creation", "2026-12-20"), ["56.10A"], "toutes", REF)!; const b = noter(ent("1"), s("aucun", null), ["56.10A"], "toutes", REF)!;
    expect(a.score).toBe(100); expect(b.score).toBe(60);
  });
  it("écarte autre activité / taille", () => { expect(noter(ent("1", { naf: "43.21A" }), s("creation", "2026-12-20"), ["56.10A"], "toutes", REF)).toBeNull(); expect(noter(ent("1", { effectif: "12" }), s("creation", "2026-12-20"), ["56.10A"], "petites", REF)).toBeNull(); });
});
describe("besoin et budget", () => {
  const s: Signal = { siren: "1", type: "creation", date: "2026-12-20", source: "" };
  const n = (site: Site | null, besoin: "site" | "seo", x: Partial<Entreprise> = {}, prix: number | null = 1500) => noter(ent("1", x), s, ["56.10A"], "toutes", REF, { besoin, prix }, site)!;
  const aucun: Site = { etat: "aucun", url: null, constats: [] }, neuf: Site = { etat: "trouve", url: "https://x.fr", constats: [] }, vieux: Site = { etat: "trouve", url: "https://x.fr", constats: ["ancien", "titre"] };
  it.each([["Je crée des sites internet", "site"], ["Seulement du SEO", "seo"], ["Référencement local pour les artisans", "seo"], ["Création de site et SEO", "site"], ["Nettoyage de locaux", null], ["Refonte de site web", "site"], ["Nettoyage sur site", null], ["Gardiennage de site industriel", null]])("%s", (o, b) => expect(besoinDe(o)).toBe(b));
  it("vendeur de sites : sans site d'abord, site récent en dernier", () => { expect(n(aucun, "site").score).toBeGreaterThan(n(vieux, "site").score); expect(n(vieux, "site").score).toBeGreaterThan(n(neuf, "site").score); });
  it("vendeur de SEO : il faut un site à améliorer", () => { expect(n(vieux, "seo").score).toBeGreaterThan(n(neuf, "seo").score); expect(n(neuf, "seo").score).toBeGreaterThan(n(aucun, "seo").score); });
  it("budget : publié avant estimé, rien pour une entreprise neuve", () => {
    expect(budgetDe(ent("1", { ca: 400000, caAnnee: 2025 }), REF)).toEqual({ ca: 400000, publie: true, annee: 2025 });
    expect(budgetDe(ent("1"), REF)?.publie).toBe(false); expect(budgetDe(ent("1", { creation: "2026-10-01" }), REF)).toBeNull();
    expect(budgetDe(ent("1", { ca: 400000, caAnnee: 2015, effectif: "NN" }), REF)).toBeNull();
  });
  it("prix trop lourd : moins bien classé, et le total suit les raisons", () => {
    expect(n(aucun, "site", {}, 1000).score).toBeGreaterThan(n(aucun, "site", {}, 30000).score);
    for (const x of [n(aucun, "site"), n(vieux, "seo"), n(null, "site")]) { expect(x.score).toBe(Math.min(100, x.raisons.reduce((t, r) => t + r.points, 0))); expect(x.score).toBeLessThanOrEqual(100); }
  });
  it("lit le chiffre d'affaires publié, ignore les zéros", () => {
    expect(convertir(brut({ finances: { "2023": { ca: 300000 }, "2024": { ca: 0, resultat_net: -5 } } }))).toMatchObject({ ca: 300000, caAnnee: 2023 });
    expect(convertir(brut({ finances: null }))).toMatchObject({ ca: null }); expect(convertir(brut({ finances: "x" }))).toMatchObject({ ca: null });
  });
});
describe("site internet", () => {
  const c: Cible = { siren: "123456782", nom: "SARL LA TABLE DU QUAI", enseigne: null, ville: "COGNAC", codePostal: "16100" };
  const page = (corps: string, tete = '<meta name="viewport" content="width=device-width"><title>La Table du Quai, Cognac</title><meta name="description" content="Restaurant au bord de la Charente à Cognac."><h1>x</h1>') => `<html><head>${tete}</head><body>${corps} ${"mot ".repeat(60)}</body></html>`;
  const outils = (pages: Record<string, string | null>) => ({ existe: async (h: string) => h in pages, ouvrir: async (u: string) => { const h = pages[new URL(u).hostname]; if (!h) throw new Error("coupé"); return { url: u, html: h }; } });
  it("devine les adresses, refuse les noms trop courts", () => { const a = adresses(c); expect(a).toContain("latableduquai.fr"); expect(a).toContain("la-table-du-quai.com"); expect(a).toContain("table-quai-cognac.fr"); expect(adresses({ ...c, nom: "SARL AB" })).toEqual([]); });
  it("reconnaît par SIREN ou par nom et ville", () => {
    expect(reconnaitre(c, page("RCS 123 456 782"))).toBe("oui"); expect(reconnaitre(c, page("La Table du Quai, Cognac"))).toBe("oui");
    expect(reconnaitre(c, page("La Table du Quai à Marseille", "<title>La Table du Quai</title>"))).toBe("peut-etre"); expect(reconnaitre(c, page("Ce domaine est à vendre, la table du quai, Cognac"))).toBe("non");
  });
  it("trouvé, possible, aucun, inconnu", async () => {
    expect((await chercherSite(c, outils({ "latableduquai.fr": page("Cognac La Table du Quai") }))).etat).toBe("trouve");
    expect((await chercherSite(c, outils({ "latableduquai.fr": page("La Table du Quai, Nice", "<title>x</title>") }))).etat).toBe("possible");
    expect((await chercherSite(c, outils({}))).etat).toBe("aucun"); expect((await chercherSite(c, outils({ "latableduquai.fr": null }))).etat).toBe("inconnu");
  });
  it("constats", () => { expect(constater({ url: "https://x.fr/", html: page("x") })).toEqual([]); expect(constater({ url: "http://x.fr/", html: "<html><title>x</title></html>" })).toEqual(["ancien", "http", "titre", "description", "h1"]); });
  it("jamais d'adresse interne", () => { for (const ip of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "172.20.0.1", "::1", "fd00::1"]) expect(prive(ip)).toBe(true); expect(prive("93.184.216.34")).toBe(false); });
});
describe("divers", () => {
  it("mot de passe", async () => { const g = await chiffrer("un long secret"); expect(await verifier("un long secret", g)).toBe(true); expect(await verifier("autre", g)).toBe(false); });
  it("SIREN", () => { expect(sirenValide("732829320")).toBe(true); expect(sirenValide("732829321")).toBe(false); });
  it("export sans formule", () => { expect(cellule("=1+1")).toBe('"\'=1+1"'); });
});
