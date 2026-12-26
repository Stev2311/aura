import { anciennete, joursDepuis } from "./dates";
import { CONSTATS, type Besoin, type Site } from "./besoin";
import type { Metier } from "./metiers";
import type { TypeSignal } from "./sources/types";

const MINUSCULE = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const VU: Partial<Record<TypeSignal, [dit: string, vu: string]>> = {
  reprise: ["Elle vient de changer de propriétaire", "J'ai vu au bulletin officiel que votre entreprise a changé de propriétaire"], creation: ["Elle vient d'être créée", "J'ai vu au bulletin officiel que votre entreprise vient d'être créée"],
  demenagement: ["Elle vient de changer d'adresse", "J'ai vu au bulletin officiel que votre entreprise a changé d'adresse"], direction: ["Elle vient de changer de direction", "J'ai vu au bulletin officiel que votre entreprise a changé de direction"],
  capital: ["Elle vient de modifier son capital", "J'ai vu au bulletin officiel que votre entreprise a modifié son capital"], recrutement: ["Elle recrute en ce moment", "J'ai vu que vous recrutez en ce moment"],
};
export type Approche = { pourquoi: string[]; appel: string; sujet: string; message: string };
type Entree = { nom: string; signal: TypeSignal; date: string | null; site: Site | null; besoin: Besoin; metier: Metier; offre: string; prenom: string | null; societe: string | null; source: string | null };

/** « Je crée des sites » reste tel quel, « des sites internet » devient « Je propose des sites internet ». */
export function direOffre(offre: string): string {
  const t = offre.trim().replace(/[.\s]+$/, ""), o = /^(je|j'|j’|nous|on)\b/i.test(t) || /^j['’]/i.test(t) ? t.charAt(0).toUpperCase() + t.slice(1) : `Je propose ${MINUSCULE(t)}`;
  return `${o}.`;
}
/** Pourquoi elle a besoin de ce service maintenant, et comment commencer. Uniquement des faits relevés, et jamais une certitude qu'on n'a pas. */
export function approcher(x: Entree, ref = new Date()): Approche {
  const j = joursDepuis(x.date, ref), evenement = VU[x.signal], raison = x.metier.moments[x.signal]?.[1], pourquoi: string[] = [];
  if (evenement) pourquoi.push(`${evenement[0]}${j !== null ? `, ${anciennete(j)}` : ""}.${raison ? ` ${raison}.` : ""}`);
  const constat = x.site?.etat === "trouve" && x.besoin ? x.site.constats[0] : undefined, sansSite = x.besoin && x.site?.etat === "aucun";
  if (sansSite) pourquoi.push("Aucun site n'a été trouvé à son nom. À vérifier avec elle, il peut en exister un sous un autre nom.");
  if (constat) pourquoi.push(`${CONSTATS[constat]}.${(x.site!.constats.length > 1) ? ` ${CONSTATS[x.site!.constats[1]!]}.` : ""}`);
  if (!pourquoi.length) pourquoi.push(raison ? `${raison}.` : "Rien de récent chez elle. Son activité correspond à votre offre, le besoin reste à lui demander.");
  const motif = evenement?.[1] ?? (sansSite ? "J'ai cherché votre site internet et je ne l'ai pas trouvé" : constat ? `J'ai regardé votre site. ${CONSTATS[constat]}` : "J'ai trouvé votre entreprise dans l'annuaire officiel");
  const moi = [x.prenom, x.societe].filter(Boolean).join(", "), offre = direOffre(x.offre), origine = x.source === "site" ? "sur votre site" : x.source === "osm" ? "sur OpenStreetMap" : x.source === "rge" ? "dans la liste des professionnels RGE" : null;
  return { pourquoi, appel: `Bonjour${x.prenom ? `, ${x.prenom}${x.societe ? ` de ${x.societe}` : ""}` : ""}. ${motif}. ${offre} Qui s'occupe de ce sujet chez vous ?`, sujet: `${x.nom}, une question`,
    message: `Bonjour,\n\n${motif}. ${offre}\n\nEst-ce un sujet pour vous en ce moment ? Si ce n'est pas le cas, dites-le-moi et je ne vous écrirai plus.${origine ? `\n\nJ'ai trouvé votre adresse ${origine}.` : ""}\n\n${moi || "Bonne journée"}` };
}
