import { describe, expect, it } from "vitest";
import { convertir } from "@/lib/sources/recherche";
import { correspond, sirenDuRegistre, versSignal } from "@/lib/sources/bodacc";
import { debuts } from "@/lib/mots";
import { ciblageSimple, cibler, lireChoix } from "@/lib/ciblage";
import { noter } from "@/lib/score";
import { sirenValide, cellule } from "@/lib/fiches";
import { messageSimple, preparer } from "@/lib/message";
import { chiffrer, verifier } from "@/lib/passe";
import { ACTIVITES } from "@/lib/naf";
import type { Entreprise, Signal } from "@/lib/sources/types";

const REF = new Date("2026-12-24T10:00:00Z");
const brut = (x: object = {}) => ({ siren: "123456782", nom_complet: "LA TABLE", nom_raison_sociale: "LA TABLE", nature_juridique: "5710", etat_administratif: "A", activite_principale: "56.10A",
  statut_diffusion: "O", opposition_diffusion_commerciale: false, tranche_effectif_salarie: "01", date_creation: "2026-12-10",
  siege: { adresse: "1 RUE X 16100 COGNAC", code_postal: "16100", libelle_commune: "COGNAC", departement: "16" },
  dirigeants: [{ nom: "DUPONT", prenoms: "JEAN" }], complements: { est_entrepreneur_individuel: false } , ...x });
const ent = (siren: string, x: Partial<Entreprise> = {}): Entreprise => ({ siren, nom: "E" + siren, naf: "56.10A", naf25: null, adresse: "1 rue", codePostal: "16100", ville: "Cognac", departement: "16", effectif: "01", creation: "2020-01-01", ...x });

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
    expect(a.score).toBe(100); expect(b.score).toBe(55);
  });
  it("écarte autre activité / taille", () => { expect(noter(ent("1", { naf: "43.21A" }), s("creation", "2026-12-20"), ["56.10A"], "toutes", REF)).toBeNull(); expect(noter(ent("1", { effectif: "12" }), s("creation", "2026-12-20"), ["56.10A"], "petites", REF)).toBeNull(); });
});
describe("divers", () => {
  it("message vrai + refus", async () => {
    const c = { nom: "LA TABLE", ville: "Cognac", activite: "Restaurants", signal: "creation" as const, date: "2026-12-20", offre: "je crée des sites internet." };
    const m = messageSimple(c); expect(m).toContain("Je crée des sites internet. Est-ce"); expect(m).toContain("dites-le-moi"); expect(m).not.toMatch(/pas de site/);
    expect(await preparer(c, async () => null)).toBe(m);
  });
  it("mot de passe", async () => { const g = await chiffrer("un long secret"); expect(await verifier("un long secret", g)).toBe(true); expect(await verifier("autre", g)).toBe(false); });
  it("SIREN", () => { expect(sirenValide("732829320")).toBe(true); expect(sirenValide("732829321")).toBe(false); });
  it("export sans formule", () => { expect(cellule("=1+1")).toBe('"\'=1+1"'); });
});
