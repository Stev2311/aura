import type { Sources } from "../moteur";
import { ilYA } from "../dates";
import { parleDe } from "../viser";
import type { Entreprise, Signal } from "./types";

/** Entreprises inventées, pour essayer l'écran sans Internet. Ne sert que si DEMO=1. */
const VILLES: Record<string, [string, string][]> = { "16": [["Cognac", "16100"], ["Angoulême", "16000"], ["Jarnac", "16200"]], "33": [["Bordeaux", "33000"], ["Libourne", "33500"], ["Arcachon", "33120"]] };
const NOMS: [string, string][] = [["La Table du Quai", "56.10A"], ["Atelier Mèche", "96.02A"], ["Le Fournil d'Alba", "10.71C"], ["Racines et Terrasses", "81.30Z"], ["Volt et Compagnie", "43.21A"], ["Chez Marcelline", "56.10A"], ["Aqua Service Ouest", "43.22A"], ["Studio Peau Douce", "96.02B"], ["Bistrot des Halles", "56.10A"], ["Gîte du Grand Chêne", "55.20Z"], ["Forme et Fonte", "93.13Z"], ["Pizzéria Lucia", "56.10C"], ["Toits de l'Atlantique", "43.91B"], ["Maison Clémence", "47.71Z"], ["Garage du Pont Neuf", "45.20A"], ["L'Assiette Verte", "56.10A"], ["Barbier Saint-Jacques", "96.02A"], ["Le Comptoir Bleu", "56.30Z"]];
const siren = (dep: string, i: number) => `${dep.replace(/\D/g, "0").padStart(3, "0")}${String(900000 + i)}`;
function fausse(dep: string, i: number): Entreprise {
  const [nom, naf] = NOMS[i % NOMS.length]!;
  const [ville, cp] = (VILLES[dep] ?? [["Ville-Exemple", `${dep}000`]])[i % (VILLES[dep]?.length ?? 1)]!;
  const age = i < 9 ? 6 + i * 4 : i < 14 ? 120 + i * 20 : 1400 + i * 90;
  return { siren: siren(dep, i), nom: `${nom} (exemple)`, naf, naf25: null, adresse: `${3 + i * 2} rue de l'Exemple, ${cp} ${ville}`, codePostal: cp, ville, departement: dep, effectif: i % 4 === 0 ? "NN" : i % 3 === 0 ? "02" : "01", creation: ilYA(age), enseigne: null, ca: i >= 14 && i % 2 === 0 ? 240000 + i * 9000 : null, caAnnee: i >= 14 && i % 2 === 0 ? new Date().getFullYear() - 1 : null, lat: null, lon: null,
    details: { siret: `${siren(dep, i)}00012`, forme: i % 3 ? "Société par actions simplifiée (SAS)" : "Société à responsabilité limitée (SARL)", categorie: "PME", etablissements: 1 + (i % 3), effectifAnnee: String(new Date().getFullYear() - 2), installation: ilYA(Math.min(age, 900)), conventions: i % 2 ? ["1979"] : [], labels: i % 7 === 3 ? ["RGE"] : i % 7 === 5 ? ["Bio"] : [],
      comptes: i >= 14 && i % 2 === 0 ? [1, 2, 3, 4].map((k) => ({ annee: new Date().getFullYear() - k, ca: 240000 + i * 9000 - k * 21000, resultat: k === 3 ? -8200 : 14500 - k * 1500 })) : [] } };
}
const pause = () => new Promise((r) => setTimeout(r, 250));
export const sourcesDemo: Sources = {
  async annonces(type, zone) {
    await pause();
    const dep = zone[0] ?? "33", [a, b] = type === "creation" ? [0, 7] : [7, 9];
    return Array.from({ length: b - a }, (_, k): Signal => ({ siren: siren(dep, a + k), type, date: ilYA(3 + (a + k) * 4), source: "https://www.bodacc.fr/" }));
  },
  async annoncesDe(p, type, zone) { return type === "creation" ? NOMS.flatMap(([nom], i) => (i < 9 && parleDe(nom, p) ? [{ s: { siren: siren(zone[0] ?? "33", i), type, date: ilYA(6 + i * 4), source: "https://www.bodacc.fr/" }, dit: nom }] : [])) : []; },
  async parMots(mots, codes, [dep = "33"]) { await pause(); return NOMS.map((_, i) => fausse(dep, i)); },
  async parSiren(s) { const i = Number(s.slice(3)) - 900000; const dep = s.slice(0, 3).replace(/^0/, ""); return i >= 0 && i < NOMS.length ? fausse(dep, i) : null; },
  async evenements(l) { return l.filter((s) => Number(s.slice(3)) - 900000 === 17).map((s) => ({ siren: s, difficulte: false, signal: { siren: s, type: "demenagement" as const, date: ilYA(12), source: "https://www.bodacc.fr/" } })); },
  async historique(s) { return [{ date: ilYA(12), texte: "Changement d'adresse", lien: "https://www.bodacc.fr/" }, { date: ilYA(200), texte: "Dépôt des comptes 2025", lien: "https://www.bodacc.fr/" }, { date: ilYA(1500 + Number(s.slice(-2))), texte: "Immatriculation", lien: "https://www.bodacc.fr/" }]; },
  async direction(s) { const i = Number(s.slice(3)) - 900000; return i % 5 === 4 ? { personnes: [], societes: [] } : { personnes: [{ nom: "Camille Exemple", role: "Présidente", via: i % 3 === 0 ? "Holding Exemple" : null }, { nom: "Sacha Démo", role: "Directeur général", via: null }], societes: i % 3 === 0 ? ["Holding Exemple"] : [] }; },
  async changements() { return []; }, async recruteurs() { return []; }, async preparerLieux() { return 0; },
  async marches([dep = "33"], m) { return m.length ? [{ id: `x-${dep}`, objet: "Marché inventé pour la démonstration", acheteur: "Commune (exemple)", limite: ilYA(-20), lien: "https://www.boamp.fr/" }] : []; },
  async site(c) { const i = Number(c.siren.slice(3)) - 900000; return i % 3 === 0 ? { etat: "aucun", url: null, constats: [] } : i % 3 === 1 ? { etat: "trouve", url: "https://exemple.fr/", constats: ["ancien", "description"], plus: { outils: ["WordPress", "Google Analytics"], reseaux: [{ nom: "Facebook", url: "https://www.facebook.com/exemple" }, { nom: "Instagram", url: "https://www.instagram.com/exemple" }], presentation: "Une entreprise inventée pour la démonstration, qui accueille ses clients toute l'année." }, email: "contact@exemple.fr", tel: "05 00 00 00 00" } : { etat: "trouve", url: "https://exemple.fr/", constats: [] }; },
  async parActivite(codes, [dep = "33"]) { await pause(); return NOMS.map((_, i) => fausse(dep, i)).filter((e) => codes.includes("*") || codes.includes(e.naf!)); },
};
