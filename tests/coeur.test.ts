import { describe, expect, it } from "vitest";
import { convertir } from "@/lib/sources/recherche";
import { correspond, horsSujet, sirenDuRegistre, versSignal } from "@/lib/sources/bodacc";
import { debuts } from "@/lib/mots";
import { ciblageSimple, cibler, lireChoix } from "@/lib/ciblage";
import { noter } from "@/lib/score";
import { sirenValide, cellule } from "@/lib/fiches";
import { besoinDe, type Site } from "@/lib/besoin";
import { METIERS, metierDe, reconnu } from "@/lib/metiers";
import { lireAvis } from "@/lib/sources/boamp";
import { contactDePage, emailGeneral, ligneFixe } from "@/lib/sources/contact";
import { lireEvenement, natureModification } from "@/lib/sources/evenements";
import { budgetDe } from "@/lib/budget";
import { adresses, Bloque, chercherSite, constater, prive, reconnaitre, type Cible } from "@/lib/sources/site";
import { chiffrer, verifier } from "@/lib/passe";
import { ACTIVITES, codeConnu, exerce, OFFICIELLES, versNaf25 } from "@/lib/naf";
import { choixValable, comprendre, ENTREES, familleDe, libre, parleDe, precis, trouver } from "@/lib/viser";
import { activiteDite } from "@/lib/sources/bodacc";
import type { Entreprise, Signal } from "@/lib/sources/types";

const REF = new Date("2026-12-24T10:00:00Z");
const brut = (x: object = {}) => ({ siren: "123456782", nom_complet: "LA TABLE", nom_raison_sociale: "LA TABLE", nature_juridique: "5710", etat_administratif: "A", activite_principale: "56.10A",
  statut_diffusion: "O", opposition_diffusion_commerciale: false, tranche_effectif_salarie: "01", date_creation: "2026-12-10",
  siege: { adresse: "1 RUE X 16100 COGNAC", code_postal: "16100", libelle_commune: "COGNAC", departement: "16" },
  dirigeants: [{ nom: "DUPONT", prenoms: "JEAN" }], complements: { est_entrepreneur_individuel: false } , ...x });
const ent = (siren: string, x: Partial<Entreprise> = {}): Entreprise => ({ siren, nom: "E" + siren, naf: "56.10A", naf25: null, adresse: "1 rue", codePostal: "16100", ville: "Cognac", departement: "16", effectif: "01", creation: "2020-01-01", enseigne: null, ca: null, caAnnee: null, lat: null, lon: null, ...x });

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
  it("écarte tôt les personnes physiques et les SCI", () => { expect(horsSujet({ listepersonnes: '{"personne":{"typePersonne":"pp","nom":"X"}}' })).toBe(true); expect(horsSujet({ listepersonnes: { personne: { typePersonne: "pm", formeJuridique: "Société civile immobilière" } } })).toBe(true); expect(horsSujet({ listepersonnes: { personne: { typePersonne: "pm", formeJuridique: "SARL" } } })).toBe(false); });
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
    expect(a.score).toBeGreaterThan(90); expect(b.score).toBe(45);
  });
  it("écarte autre activité / taille", () => { expect(noter(ent("1", { naf: "43.21A" }), s("creation", "2026-12-20"), ["56.10A"], "toutes", REF)).toBeNull(); expect(noter(ent("1", { effectif: "12" }), s("creation", "2026-12-20"), ["56.10A"], "petites", REF)).toBeNull(); });
});
describe("besoin et budget", () => {
  const s: Signal = { siren: "1", type: "creation", date: "2026-12-20", source: "" };
  const n = (site: Site | null, besoin: "site" | "seo", x: Partial<Entreprise> = {}, prix: number | null = 1500) => noter(ent("1", x), s, ["56.10A"], "toutes", REF, { besoin, prix, metier: metierDe("site") }, site)!;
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
  const outils = (pages: Record<string, string | null>) => ({ existe: async (h: string) => h in pages, ouvrir: async (u: string) => { const h = pages[new URL(u).hostname]; if (!h) throw new Bloque(); return { url: u, html: h }; } });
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
  it("départage les homonymes avec les mentions légales", async () => {
    const accueil = page('La Table du Quai <a href="/mentions-legales">Mentions légales</a>', "<title>La Table du Quai</title>");
    const o = (mentions: string) => ({ existe: async (h: string) => h === "latableduquai.fr", ouvrir: async (u: string) => ({ url: u, html: u.includes("mentions") ? page(mentions, "<title>x</title>") : accueil }) });
    expect(await chercherSite(c, o('RCS Angoulême 123 456 782 <a href="tel:0545000000">Appeler</a>'))).toMatchObject({ etat: "trouve", tel: "05 45 00 00 00" });
    expect((await chercherSite(c, o("RCS Nice 999 999 999, Nice"))).etat).toBe("aucun");
  });
  it("constats", () => { expect(constater({ url: "https://x.fr/", html: page("x") })).toEqual([]); expect(constater({ url: "http://x.fr/", html: "<html><title>x</title></html>" })).toEqual(["ancien", "http", "titre", "description", "h1"]); });
  it("jamais d'adresse interne", () => { for (const ip of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "172.20.0.1", "::1", "fd00::1"]) expect(prive(ip)).toBe(true); expect(prive("93.184.216.34")).toBe(false); });
});
describe("toutes les niches", () => {
  it.each([["Je fais du nettoyage de bureaux", "nettoyage"], ["Expertise comptable", "comptabilite"], ["Assurance professionnelle", "assurance"], ["Enseignes lumineuses", "enseigne"], ["Logiciel de caisse", "caisse"], ["Je vends un CRM", "logiciel"], ["Création de sites", "web"], ["SEO local", "web"],
    ["Alarmes et vidéosurveillance", "securite"], ["Sécurité informatique", "informatique"], ["Community manager réseaux sociaux", "communication"], ["Grossiste en café", "fournisseur"], ["Mobilier de bureau", "mobilier"], ["Rénovation de boutiques", "travaux"], ["Panneaux photovoltaïques", "energie"], ["Entretien d'espaces verts", "espaces verts"],
    ["Cabinet de recrutement", "recrutement"], ["Formation en management", "formation"], ["Flotte de véhicules", "vehicules"], ["Vêtements de travail brodés", "impression"], ["Fibre et téléphonie", "telephonie"], ["Traiteur pour entreprises", "evenement"], ["Conseil en stratégie", "conseil"], ["Photographe corporate", "photo"], ["Dératisation", "nuisibles"], ["Rédaction de contrats commerciaux", "juridique"], ["Du nettoyage pour les cabinets d'avocats", "nettoyage"], ["Des licornes", "general"]])("%s", (o, m) => expect(metierDe(o).nom).toBe(m));
  it("codes connus, raisons sans tirets ni deux points", () => { const c = new Set(ACTIVITES.map((a) => a.code)); for (const m of METIERS) { for (const x of m.clients) expect(x === "*" || c.has(x), `${m.nom} ${x}`).toBe(true); for (const [p, t] of Object.values(m.moments)) { expect(p).toBeLessThanOrEqual(30); expect(t).not.toMatch(/[:—–]/); } } });
  it("cible large", () => { expect(ciblageSimple("Expertise comptable", "")).toEqual(["*"]); expect(ciblageSimple("Nettoyage", "toutes les entreprises")).toEqual(["*"]); expect(ciblageSimple("Expertise comptable", "restaurants")[0]).toBe("56.10A"); expect(ciblageSimple("Enseignes", "").length).toBeGreaterThan(5); expect(reconnu("xyz")).toBe(false); expect(lireChoix('{"codes":["*","56.10A"]}')).toEqual(["*"]); });
  it("« toutes » accepte la liste, pas les holdings", () => { const s: Signal = { siren: "1", type: "creation", date: "2026-12-20", source: "" }; expect(noter(ent("1"), s, ["*"], "toutes", REF)).not.toBeNull(); expect(noter(ent("1", { naf: "64.20Z" }), s, ["*"], "toutes", REF)).toBeNull(); });
  it("l'événement compte selon le métier vendu", () => { const n = (o: string, type: Signal["type"]) => noter(ent("1"), { siren: "1", type, date: "2026-12-20", source: "" }, ["*"], "toutes", REF, { besoin: null, prix: null, metier: metierDe(o) })!.score; expect(n("mobilier de bureau", "demenagement")).toBeGreaterThan(n("mobilier de bureau", "capital")); expect(n("cabinet de recrutement", "recrutement")).toBeGreaterThan(n("cabinet de recrutement", "creation")); });
});
describe("nouveaux codes du 1er janvier", () => {
  it("chaque activité garde un nom avec les nouveaux codes", () => { for (const a of ACTIVITES) { const n = versNaf25([a.code]); if (a.code === "47.91B") continue; expect(n.length, a.code).toBeGreaterThan(0); expect(codeConnu(null, n[0]!), a.code).not.toBeNull(); expect(codeConnu(n[0]!, null), a.code).not.toBeNull(); } expect(codeConnu("56.11G", null)).toBe("56.10A"); });
});
describe("nouvelles sources", () => {
  it("nature d'une modification, sans rien garder du texte", () => {
    expect(natureModification('{"descriptif":"Transfert du siège social"}')).toBe("demenagement"); expect(natureModification({ descriptif: "Modification du capital" })).toBe("capital"); expect(natureModification("modification survenue sur l'administration")).toBe("direction"); expect(natureModification(null)).toBeNull();
    const e = lireEvenement({ id: "B1", dateparution: "2026-12-10", familleavis: "modification", registre: ["123 456 782"], modificationsgenerales: "administration. Gérant Jean Dupont" })!; expect(e.signal?.type).toBe("direction"); expect(JSON.stringify(e)).not.toMatch(/Dupont/);
    expect(lireEvenement({ id: "C1", dateparution: "2026-12-10", familleavis: "collective", registre: "123456782" })?.difficulte).toBe(true);
  });
  it("marché public", () => { expect(lireAvis({ idweb: "26-1", objet: "Nettoyage", nomacheteur: "Ville", datelimitereponse: "2027-01-10T12:00:00+00:00", url_avis: "https://piege.example" })).toEqual({ id: "26-1", objet: "Nettoyage", acheteur: "Ville", limite: "2027-01-10", lien: "https://www.boamp.fr/pages/avis/?q=idweb:26-1" }); expect(lireAvis({ idweb: "26-1", objet: "x", datelimitereponse: null })).toBeNull(); });
  it("coordonnées de l'entreprise, jamais d'une personne", () => {
    expect(emailGeneral("Contact@Table.fr", "www.table.fr")).toBe("contact@table.fr"); expect(emailGeneral("jean.dupont@table.fr")).toBeNull(); expect(emailGeneral("contact@agence-web.com", "table.fr")).toBeNull();
    expect(ligneFixe("+33 (0)5 45 12 34 56")).toBe("05 45 12 34 56"); expect(ligneFixe("06 12 34 56 78")).toBeNull(); expect(ligneFixe("+33612345678")).toBeNull();
    expect(contactDePage('<a href="mailto:jean@x.fr">a</a><a href="mailto:info@x.fr?subject=a">b</a><a href="tel:0545123456">c</a>', "https://x.fr/")).toEqual({ email: "info@x.fr", tel: "05 45 12 34 56" });
    expect(contactDePage("<p>Appelez le 05.45.12.34.56 ou le 06 11 22 33 44, contact@x.fr</p>", "https://www.x.fr/")).toEqual({ email: "contact@x.fr", tel: "05 45 12 34 56" });
  });
});
describe("divers", () => {
  it("mot de passe", async () => { const g = await chiffrer("un long secret"); expect(await verifier("un long secret", g)).toBe(true); expect(await verifier("autre", g)).toBe(false); });
  it("SIREN", () => { expect(sirenValide("732829320")).toBe(true); expect(sirenValide("732829321")).toBe(false); });
  it("export sans formule", () => { expect(cellule("=1+1")).toBe('"\'=1+1"'); });
});

describe("après le 1er janvier 2027", () => {
  it("chaque activité officielle se retrouve avec son seul nouveau code", () => { for (const a of OFFICIELLES) { const n = versNaf25([a.code]); expect(n.length, a.code).toBeGreaterThan(0); for (const x of n) { expect(x, a.code).toMatch(/^\d\d\.\d\d[G-L Y]$/); expect(exerce({ naf: x, naf25: null }, [a.code]), a.code).toBe(true); expect(codeConnu(x, x), x).not.toBeNull(); } } });
  it("l'ancien code fait foi tant qu'il est donné", () => { expect(exerce({ naf: "47.41Z", naf25: "47.40Y" }, ["47.42Z"])).toBe(false); expect(exerce({ naf: "47.40Y", naf25: "47.40Y" }, ["47.42Z"])).toBe(true); });
});
describe("n'importe quelle activité", () => {
  it.each([["coiffeur", "96.02A"], ["restaurant", "56.10A"], ["tatoueur", "=tatoueurs"], ["tatoo", "=tatoueurs"], ["Pizzéria", "=pizzerias"], ["magasin de vélos", "=magasins-de-velos"], ["garage", "45.20A"], ["carossier", "=carrossiers-automobiles"], ["agence immobilière", "68.31Z"], ["cordonnier", "95.23Z"], ["architecte d'intérieur", "=architectes-d-interieur"], ["loueur de voitures", "77.11A"], ["notaire", "69.10Z"], ["école de danse", "=ecoles-de-danse"], ["station de lavage", "=nettoyage-de-voitures"], ["bureau de tabac", "47.26Z"]])("%s", (q, c) => expect(comprendre(q)[0]).toBe(c));
  it("garde les mots inconnus tels quels", () => { expect(comprendre("aquaponie")).toEqual(["~aquaponie"]); expect(choixValable("~aquaponie")).toBe("~aquaponie"); expect(choixValable("=inventé")).toBeNull(); expect(choixValable("99.99Z")).toBeNull(); expect(libre("de la")).toBeNull(); expect(libre('<b>"x"</b>')?.nom ?? "").not.toMatch(/[<>"]/); });
  it("lit l'activité de l'annonce, pas l'adresse", () => {
    const p = precis("=tatoueurs")!, a = (x: object) => activiteDite({ listeetablissements: JSON.stringify({ etablissement: x }) });
    expect(parleDe(a({ activite: "Salon de Tatouage" }), p)).toBe(true); expect(parleDe(a({ activite: "Transport", adresse: { nomVoie: "rue du Tatouage" } }), p)).toBe(false); expect(parleDe("DRINKS", p)).toBe(false);
  });
  it("chaque entrée est unique, rangée, bien nommée, et se retrouve par son nom", () => {
    expect(new Set(ENTREES.map((e) => e.cle)).size).toBe(ENTREES.length);
    const perdues: string[] = [];
    for (const e of ENTREES) { expect(familleDe(e.cle), e.nom).toBeTruthy(); expect(e.nom).not.toMatch(/[:;—–]|n\.c\.a/); expect(choixValable(e.cle), e.nom).toBe(e.cle); if (!trouver(e.nom, ENTREES, 12).some((x) => x.e.nom === e.nom)) perdues.push(e.nom); }
    expect(perdues).toEqual([]);
  });
  it("comprend les clients demandés et ceux de l'offre", () => { expect(ciblageSimple("Création de sites", "tatoueurs, fromageries et aquaponie")).toEqual(["=tatoueurs", "=fromageries", "~aquaponie"]); expect(ciblageSimple("Je fais des sites pour les ostéopathes", "")).toEqual(["=osteopathes"]); });
});
