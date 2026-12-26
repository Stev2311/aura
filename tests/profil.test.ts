import { describe, expect, it } from "vitest";
import { convient, infosConnues } from "@/lib/profil";
import { capitalDe, versSignal } from "@/lib/sources/bodacc";
import { direAnnonce } from "@/lib/sources/evenements";
const R = new Date("2026-12-26"), p = (m: string, d = "EUR") => JSON.stringify({ personne: { typePersonne: "pm", capital: { montantCapital: m, devise: d }, administration: "Gérant Jean DUPONT" } });
describe("type d'entreprise et informations", () => {
  it("trie par âge et par changement", () => {
    expect(convient("naissantes", { creation: "2026-06-01" }, "aucun", R)).toBe(true); expect(convient("naissantes", { creation: "2020-06-01" }, "reprise", R)).toBe(false); expect(convient("naissantes", { creation: null }, "aucun", R)).toBe(false);
    expect(convient("installees", { creation: "2010-01-01" }, "aucun", R)).toBe(true); expect(convient("installees", { creation: "2023-01-01" }, "aucun", R)).toBe(false); expect(convient("changent", { creation: "2010-01-01" }, "reprise", R)).toBe(true); expect(convient("changent", { creation: "2026-12-01" }, "creation", R)).toBe(false);
  });
  it("lit le capital, sans rien garder des personnes", () => {
    expect(capitalDe(p("1000.00"))).toBe(1000); expect(capitalDe(p("100.00", "USD"))).toBeNull(); expect(capitalDe(null)).toBeNull();
    const a = { id: "A1", dateparution: "2026-12-20", registre: ["123 456 782"], listepersonnes: p("5000.00"), familleavis: "creation" };
    expect(versSignal(a, "creation")).toMatchObject({ capital: 5000 }); expect(JSON.stringify([versSignal(a, "creation"), direAnnonce(a)])).not.toContain("DUPONT"); expect(direAnnonce(a)!.texte.replace(/\s/g, " ")).toBe("Immatriculation, capital de départ 5 000 €");
  });
  it("compte ce qu'on sait", () => { expect(infosConnues({ tel: "05", email: null, site: "aucun", ca: 100, effectif: "NN" })).toEqual(["Téléphone", "Site internet", "Ventes"]); });
});

import { approcher, direOffre } from "@/lib/approche";
import { metierDe } from "@/lib/metiers";
describe("comment l'aborder", () => {
  const x = { nom: "La Clara", date: "2026-12-05", besoin: "site" as const, metier: metierDe("Je crée des sites internet"), offre: "Je crée des sites internet", prenom: "Stèv", societe: "e-Thunder", source: "osm" };
  it("part d'un fait relevé et laisse toujours refuser", () => {
    const a = approcher({ ...x, signal: "reprise", site: { etat: "aucun", url: null, constats: [] } }, R);
    expect(a.pourquoi).toHaveLength(2); expect(a.pourquoi[0]).toContain("il y a 3 semaines"); expect(a.pourquoi[1]).toContain("À vérifier"); expect(a.appel).toBe("Bonjour, Stèv de e-Thunder. J'ai vu au bulletin officiel que votre entreprise a changé de propriétaire. Je crée des sites internet. Qui s'occupe de ce sujet chez vous ?");
    expect(a.message).toContain("je ne vous écrirai plus"); expect(a.message).toContain("sur OpenStreetMap");
  });
  it("n'invente rien quand il ne s'est rien passé", () => { const a = approcher({ ...x, signal: "aucun", site: null }, R); expect(a.pourquoi[0]).toContain("Rien de récent"); expect(a.appel).toContain("annuaire officiel"); });
  it("dit l'offre simplement", () => { expect(direOffre("des sites internet.")).toBe("Je propose des sites internet."); expect(direOffre("j'installe des alarmes")).toBe("J'installe des alarmes."); });
});
