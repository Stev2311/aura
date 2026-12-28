import { describe, expect, it } from "vitest";
import { formeCourte, nomForme, numeroTva, rentable, villeLisible, type Details } from "@/lib/identite";
import { plusDePage } from "@/lib/sources/outils";
import { direAnnonce } from "@/lib/sources/evenements";
import { reconnaitre } from "@/lib/sources/site";
import { convertir } from "@/lib/sources/recherche";
import { autresResponsables, direction, direRole, enTitre, nomCourant, rueSeule, surLinkedin } from "@/lib/sources/dirigeants";

describe("identité", () => {
  it("numéro de TVA connu", () => { expect(numeroTva("732829320")).toBe("FR44732829320"); expect(numeroTva("404833048")).toBe("FR83404833048"); });
  it("formes et villes lisibles", () => {
    expect(nomForme("5710")).toContain("SAS"); expect(nomForme("5599")).toBe("Société anonyme (SA)"); expect(nomForme("9999")).toBeNull(); expect(formeCourte("Société anonyme (SA)")).toBe("SA");
    expect(villeLisible("SAINT-JEAN-D'ILLAC")).toBe("Saint-Jean-d'Illac"); expect(villeLisible("LA TESTE-DE-BUCH")).toBe("La Teste-de-Buch"); expect(villeLisible("L'ISLE-D'ESPAGNAC")).toBe("L'Isle-d'Espagnac"); expect(villeLisible(null)).toBe("Ville non connue");
  });
  it("rentable : dernier résultat récent seulement", () => {
    const d = (annee: number, resultat: number | null): Details => ({ siret: null, forme: null, categorie: null, etablissements: null, effectifAnnee: null, installation: null, labels: [], conventions: [], comptes: [{ annee, ca: 1, resultat }] });
    const ref = new Date("2026-12-26"); expect(rentable(d(2025, 5), ref)).toBe(true); expect(rentable(d(2025, -5), ref)).toBe(false); expect(rentable(d(2018, 5), ref)).toBeNull(); expect(rentable(d(2025, null), ref)).toBeNull(); expect(rentable(null)).toBeNull();
  });
  it("lit les comptes, labels et établissements de l'annuaire, sans dirigeant", () => {
    const e = convertir({ siren: "111111111", nom_complet: "TEST", nature_juridique: "5710", etat_administratif: "A", statut_diffusion: "O", opposition_diffusion_commerciale: false, categorie_entreprise: "PME", nombre_etablissements_ouverts: 3, dirigeants: [{ nom: "SECRET" }],
      finances: { "2023": { ca: 100, resultat_net: 5 }, "2024": { ca: 0, resultat_net: -8 } }, complements: { est_rge: true, liste_idcc: ["1597", "9999"] }, siege: { siret: "11111111100012", date_debut_activite: "2020-01-01" } })!;
    expect(e.details).toEqual({ siret: "11111111100012", forme: "Société par actions simplifiée (SAS)", categorie: "PME", etablissements: 3, effectifAnnee: null, installation: "2020-01-01", labels: ["RGE"], conventions: ["1597"], comptes: [{ annee: 2024, ca: null, resultat: -8 }, { annee: 2023, ca: 100, resultat: 5 }] });
    expect(JSON.stringify(e)).not.toContain("SECRET");
  });
});
describe("site et annonces", () => {
  it("outils et réseaux d'entreprise, jamais les profils de personnes ni les partages", () => {
    const p = plusDePage(`<meta name="description" content="Plomberie &amp; chauffage à Cognac, appelez le 05 45 00 00 00 ou a@b.fr dès aujourd&#39;hui"><link href="/wp-content/x.css"><a href="https://www.facebook.com/sharer/sharer.php?u=x">x</a><a href="https://www.facebook.com/monentreprise/">f</a><a href="https://www.linkedin.com/in/une-personne">l</a><a href="https://www.instagram.com/p/abc">i</a>`);
    expect(p.outils).toEqual(["WordPress"]); expect(p.reseaux).toEqual([{ nom: "Facebook", url: "https://www.facebook.com/monentreprise" }]);
    expect(p.presentation).toContain("Plomberie & chauffage à Cognac"); expect(p.presentation).not.toMatch(/05 45|@/);
  });
  it("un nom d'un seul mot demande le code postal", () => {
    const c = { siren: "753158195", nom: "SARL CLIMATS", enseigne: null, ville: "BORDEAUX", codePostal: "33000" }, long = "Explorez la carte des climats et comparez deux stations en France, à Lille, à Nantes ou à Bordeaux, sur toute l'année et pour chaque saison du calendrier.";
    expect(reconnaitre(c, `<p>${long}</p>`)).toBe("peut-etre"); expect(reconnaitre(c, `<p>${long} 5 cours Climats, 33000 Bordeaux</p>`)).toBe("oui"); expect(reconnaitre({ ...c, nom: "Climats Confort" }, `<p>${long} Confort</p>`)).toBe("oui");
  });
  it("une annonce dite simplement, sans le texte", () => {
    const base = { id: "A1", dateparution: "2026-07-01", registre: ["111 111 111", "111111111"] };
    expect(direAnnonce({ ...base, familleavis: "dpc", depot: "{\"dateCloture\": \"2025-12-31\", \"typeDepot\": \"Comptes annuels et rapports\"}" })!.texte).toBe("Dépôt des comptes 2025");
    expect(direAnnonce({ ...base, familleavis: "modification", modificationsgenerales: "{\"descriptif\": \"Modification de l'administration. Gérant : SECRET\"}" })!.texte).toBe("Changement de direction");
    expect(direAnnonce({ ...base, familleavis: "autre" })).toBeNull();
  });
});

describe("à qui parler", () => {
  const f = (siren: string, dirigeants: object[], x: object = {}) => ({ siren, statut_diffusion: "O", opposition_diffusion_commerciale: false, dirigeants, ...x });
  const pp = (nom: string, prenoms: string, qualite: string | null) => ({ type_dirigeant: "personne physique", nom, prenoms, qualite, date_de_naissance: "1980-03" }), pm = (siren: string, denomination: string, qualite = "Président de SAS") => ({ type_dirigeant: "personne morale", siren, denomination, qualite });
  it("remonte d'une holding jusqu'à la personne, sans date de naissance", async () => {
    const b: Record<string, object> = { "111111111": f("111111111", [pm("222222222", "N.V. HOLDING"), pm("333333333", "CABINET X", "Commissaire aux comptes titulaire")]), "222222222": f("222222222", [pp("VENTO", "NICOLAS JEAN-BENITO", "Gérant")]), "333333333": f("333333333", [pp("INTRUS", "PAUL", "Gérant")]) };
    const d = await direction("111111111", async (s) => b[s]); expect(d).toEqual({ personnes: [{ nom: "Nicolas Vento", role: "Gérant", via: "N.V. Holding" }], societes: ["N.V. Holding"] });
  });
  it("met le dirigeant principal en tête, sans doublon, et ne tourne pas en rond", async () => {
    const d = await direction("111111111", async (s) => f(s, [pp("B", "LÉA", "Directeur Général"), pp("A", "JEAN PAUL", "Président de SAS"), pp("A", "JEAN PAL", "Administrateur"), pm("111111111", "ELLE-MÊME"), pp("C", "ZOE", null)]));
    expect(d.personnes.map((p) => `${p.nom} ${p.role}`)).toEqual(["Jean A Président", "Léa B Directeur général", "Zoe C Responsable déclaré"]);
  });
  it("respecte le refus d'être démarché, et une panne au-dessus ne cache pas le reste", async () => {
    expect((await direction("111111111", async (s) => f(s, [pp("A", "B", null)], { opposition_diffusion_commerciale: true }))).personnes).toEqual([]);
    const d = await direction("111111111", async (s) => { if (s === "222222222") throw new Error(); return f(s, [pm("222222222", "H"), pp("A", "JEAN", "Directeur général")]); }); expect(d.personnes).toHaveLength(1);
  });
  it("liens et adresse propres", () => {
    expect(rueSeule("ZI LE CARREOU LOT. N 8 54 CHEMIN DU CARREOU 83480 PUGET-SUR-ARGENS")).toBe("54 CHEMIN DU CARREOU 83480 PUGET-SUR-ARGENS"); expect(rueSeule("12 BIS RUE DE LA PAIX 75002 PARIS")).toBe("12 BIS RUE DE LA PAIX 75002 PARIS"); expect(rueSeule("LE BOURG 16100 COGNAC")).toBe("LE BOURG 16100 COGNAC");
    expect(nomCourant("SARL SIRIUS CONCEPT")).toBe("Sirius Concept"); expect(enTitre("DUPONT DE LA TOUR")).toBe("Dupont de la Tour"); expect(direRole("Président du conseil d'administration")).toBe("Président");
    expect(decodeURIComponent(surLinkedin("Nicolas Vento", "SIRIUS CONCEPT"))).toContain("people/?keywords=Nicolas Vento Sirius Concept"); expect(decodeURIComponent(autresResponsables("SIRIUS CONCEPT"))).toContain('"Sirius Concept" AND (');
  });
});
