import type { Sources } from "../moteur";
import { ilYA } from "../dates";
import type { Entreprise, Signal } from "./types";

/** Entreprises inventées, pour essayer l'écran sans Internet. Ne sert que si DEMO=1. */
const VILLES: Record<string, [string, string][]> = { "16": [["Cognac", "16100"], ["Angoulême", "16000"], ["Jarnac", "16200"]], "33": [["Bordeaux", "33000"], ["Libourne", "33500"], ["Arcachon", "33120"]] };
const NOMS: [string, string][] = [["La Table du Quai", "56.10A"], ["Atelier Mèche", "96.02A"], ["Le Fournil d'Alba", "10.71C"], ["Racines et Terrasses", "81.30Z"], ["Volt et Compagnie", "43.21A"], ["Chez Marcelline", "56.10A"], ["Aqua Service Ouest", "43.22A"], ["Studio Peau Douce", "96.02B"], ["Bistrot des Halles", "56.10A"], ["Gîte du Grand Chêne", "55.20Z"], ["Forme et Fonte", "93.13Z"], ["Pizzéria Lucia", "56.10C"], ["Toits de l'Atlantique", "43.91B"], ["Maison Clémence", "47.71Z"], ["Garage du Pont Neuf", "45.20A"], ["L'Assiette Verte", "56.10A"], ["Barbier Saint-Jacques", "96.02A"], ["Le Comptoir Bleu", "56.30Z"]];
const siren = (dep: string, i: number) => `${dep.replace(/\D/g, "0").padStart(3, "0")}${String(900000 + i)}`;
function fausse(dep: string, i: number): Entreprise {
  const [nom, naf] = NOMS[i % NOMS.length]!;
  const [ville, cp] = (VILLES[dep] ?? [["Ville-Exemple", `${dep}000`]])[i % (VILLES[dep]?.length ?? 1)]!;
  const age = i < 9 ? 6 + i * 4 : i < 14 ? 120 + i * 20 : 1400 + i * 90;
  return { siren: siren(dep, i), nom: `${nom} (exemple)`, naf, naf25: null, adresse: `${3 + i * 2} rue de l'Exemple, ${cp} ${ville}`, codePostal: cp, ville, departement: dep, effectif: i % 4 === 0 ? "NN" : i % 3 === 0 ? "02" : "01", creation: ilYA(age), enseigne: null, ca: i >= 14 && i % 2 === 0 ? 240000 + i * 9000 : null, caAnnee: i >= 14 && i % 2 === 0 ? new Date().getFullYear() - 1 : null, lat: null, lon: null };
}
const pause = () => new Promise((r) => setTimeout(r, 250));
export const sourcesDemo: Sources = {
  async annonces(type, dep) {
    await pause();
    const [a, b] = type === "creation" ? [0, 7] : [7, 9];
    return Array.from({ length: b - a }, (_, k): Signal => ({ siren: siren(dep, a + k), type, date: ilYA(3 + (a + k) * 4), source: "https://www.bodacc.fr/" }));
  },
  async parSiren(s) { const i = Number(s.slice(3)) - 900000; const dep = s.slice(0, 3).replace(/^0/, ""); return i >= 0 && i < NOMS.length ? fausse(dep, i) : null; },
  async evenements(l) { return l.filter((s) => Number(s.slice(3)) - 900000 === 17).map((s) => ({ siren: s, difficulte: false, signal: { siren: s, type: "demenagement" as const, date: ilYA(12), source: "https://www.bodacc.fr/" } })); },
  async changements() { return []; }, async recruteurs() { return []; }, async preparerLieux() { return 0; },
  async marches(dep, m) { return m.length ? [{ id: `x-${dep}`, objet: "Marché inventé pour la démonstration", acheteur: "Commune (exemple)", limite: ilYA(-20), lien: "https://www.boamp.fr/" }] : []; },
  async site(c) { const i = Number(c.siren.slice(3)) - 900000; return i % 3 === 0 ? { etat: "aucun", url: null, constats: [] } : i % 3 === 1 ? { etat: "trouve", url: "https://exemple.fr/", constats: ["ancien", "description"], email: "contact@exemple.fr", tel: "05 00 00 00 00" } : { etat: "trouve", url: "https://exemple.fr/", constats: [] }; },
  async parActivite(codes, dep) { await pause(); return NOMS.map((_, i) => fausse(dep, i)).filter((e) => codes.includes("*") || codes.includes(e.naf!)); },
};
