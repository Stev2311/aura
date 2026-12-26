import { simplifier } from "./mots";

/** Ce que l'offre permet de vérifier chez un client. « null » : rien à vérifier, on ne prétend rien. */
export type Besoin = "site" | "seo" | null;
export function besoinDe(offre: string): Besoin {
  const t = simplifier(offre).replace(/\bsur (le |votre |vos )?sites?\b|\bsites? (industriels?|de production|classes?)\b/g, " ");
  if (/\bseo\b|referencement|premiere page|visibilite (sur|en ligne|google)/.test(t) && !/\b(creation|creer|cree|realise|refonte)\b.*\bsites?\b/.test(t)) return "seo";
  if (/\bsites?\b|\bsite web\b|\bweb\b|webdesign|vitrine en ligne|boutique en ligne|e-?commerce|refonte/.test(t)) return "site";
  return null;
}

export type Constat = "ancien" | "http" | "titre" | "description" | "h1";
export const CONSTATS: Record<Constat, string> = {
  ancien: "Le site n'est pas adapté au téléphone",
  http: "Le site n'est pas sécurisé",
  titre: "Le titre lu par Google est absent ou trop court",
  description: "La description lue par Google est absente",
  h1: "La page d'accueil n'a pas de titre principal",
};
/** trouve : le site cite l'entreprise. possible : le nom correspond, sans preuve. aucun : rien à ce nom. inconnu : pas pu vérifier. */
export type EtatSite = "trouve" | "possible" | "aucun" | "inconnu";
export type Reseau = { nom: string; url: string };
export type PlusSite = { outils: string[]; reseaux: Reseau[]; presentation: string | null };
export type Site = { etat: EtatSite; url: string | null; constats: Constat[]; email?: string | null; tel?: string | null; plus?: PlusSite | null };

export function phraseSite(s: Site, besoin: Besoin): string | null {
  if (!besoin) return null;
  if (s.etat === "aucun") return "Aucun site trouvé";
  if (s.etat !== "trouve") return null;
  if (besoin === "seo") return s.constats.length ? "Site à améliorer pour Google" : null;
  return s.constats.some((c) => c === "ancien" || c === "http") ? "Site à refaire" : null;
}
