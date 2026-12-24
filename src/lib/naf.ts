import naf25 from "./naf25.json";

/** Activités proposées : code NAF rév. 2, nom simple, mots qui y mènent. */
export type Activite = { code: string; nom: string; mots: string };
const A = (code: string, nom: string, mots: string): Activite => ({ code, nom, mots });

export const ACTIVITES: Activite[] = [
  A("56.10A", "Restaurants", "restaurant restaurateur brasserie bistrot"),
  A("56.10C", "Restauration rapide", "restaurant fastfood snack pizzeria burger kebab"),
  A("56.21Z", "Traiteurs", "traiteur evenementiel"),
  A("56.30Z", "Bars et cafés", "bar cafe pub"),
  A("10.71C", "Boulangeries", "boulangerie boulanger patisserie commerce"),
  A("47.24Z", "Commerces de pain et confiserie", "chocolaterie confiserie commerce"),
  A("47.22Z", "Boucheries", "boucherie charcuterie boucher commerce"),
  A("47.76Z", "Fleuristes et animaleries", "fleuriste fleur animalerie commerce"),
  A("47.71Z", "Boutiques de vêtements", "vetement mode boutique commerce pret"),
  A("47.59A", "Magasins de meubles", "meuble decoration commerce"),
  A("47.64Z", "Magasins de sport", "magasin sport commerce"),
  A("47.75Z", "Parfumeries et cosmétiques", "parfumerie cosmetique commerce"),
  A("47.77Z", "Bijouteries", "bijouterie bijoux horlogerie commerce"),
  A("47.78A", "Opticiens", "opticien optique lunettes commerce"),
  A("47.91B", "Vente en ligne spécialisée", "ecommerce vente ligne internet"),
  A("96.02A", "Salons de coiffure", "coiffeur coiffure salon barbier beaute"),
  A("96.02B", "Instituts de beauté", "beaute institut esthetique ongle estheticienne"),
  A("96.04Z", "Spas et bien-être", "spa massage bienetre"),
  A("93.13Z", "Salles de sport", "salle sport fitness musculation coach"),
  A("55.10Z", "Hôtels", "hotel hotellerie tourisme"),
  A("55.20Z", "Locations de vacances et gîtes", "gite location vacances saisonniere tourisme airbnb"),
  A("55.30Z", "Campings", "camping tourisme"),
  A("79.11Z", "Agences de voyage", "voyage tourisme agence"),
  A("43.21A", "Électriciens", "electricien electricite artisan batiment btp"),
  A("43.22A", "Plombiers", "plombier plomberie artisan batiment btp"),
  A("43.22B", "Chauffagistes et climatisation", "chauffagiste chauffage climatisation artisan batiment btp"),
  A("43.29A", "Isolation", "isolation artisan batiment btp"),
  A("43.31Z", "Plâtriers", "platrier platrerie artisan batiment btp"),
  A("43.32A", "Menuisiers bois et PVC", "menuisier menuiserie artisan batiment btp"),
  A("43.32B", "Menuisiers métal et serruriers", "serrurier serrurerie metallerie artisan batiment btp"),
  A("43.33Z", "Carreleurs et poseurs de sols", "carreleur carrelage sol artisan batiment btp"),
  A("43.34Z", "Peintres en bâtiment", "peintre peinture artisan batiment btp"),
  A("43.91A", "Charpentiers", "charpentier charpente artisan batiment btp"),
  A("43.91B", "Couvreurs", "couvreur toiture artisan batiment btp"),
  A("43.99C", "Maçons", "macon maconnerie artisan batiment btp"),
  A("41.20A", "Constructeurs de maisons", "constructeur maison batiment btp"),
  A("81.30Z", "Paysagistes", "paysagiste jardin jardinage artisan"),
  A("81.21Z", "Entreprises de nettoyage", "nettoyage menage proprete"),
  A("45.20A", "Garages automobiles", "garage garagiste automobile mecanique carrosserie voiture"),
  A("45.11Z", "Concessions et vente de voitures", "concession voiture automobile"),
  A("49.32Z", "Taxis et VTC", "taxi vtc chauffeur"),
  A("49.41A", "Transporteurs routiers", "transporteur transport routier logistique"),
  A("85.53Z", "Auto-écoles", "autoecole conduite permis"),
  A("85.59A", "Organismes de formation", "formation formateur organisme"),
  A("85.59B", "Autres enseignements", "cours soutien enseignement ecole"),
  A("68.31Z", "Agences immobilières", "immobilier agence agent"),
  A("69.10Z", "Avocats et notaires", "avocat notaire juridique cabinet bureau"),
  A("69.20Z", "Experts-comptables", "comptable expert cabinet bureau"),
  A("70.22Z", "Conseil aux entreprises", "conseil consultant bureau"),
  A("71.11Z", "Architectes", "architecte architecture bureau"),
  A("71.12B", "Bureaux d'études", "ingenierie etude bureau"),
  A("62.01Z", "Développeurs et éditeurs", "developpeur logiciel informatique startup saas bureau"),
  A("62.02A", "Conseil informatique", "informatique conseil bureau"),
  A("73.11Z", "Agences de communication", "communication publicite marketing agence bureau"),
  A("74.10Z", "Designers", "design designer graphiste"),
  A("74.20Z", "Photographes", "photographe photo"),
  A("86.23Z", "Dentistes", "dentiste dentaire sante cabinet"),
  A("75.00Z", "Vétérinaires", "veterinaire animal sante cabinet"),
  A("88.10A", "Aide à domicile", "aide domicile personne senior"),
  A("88.91A", "Crèches", "creche enfant garde"),
  A("93.29Z", "Loisirs", "loisir escape parc activite"),
];
const PAR_CODE = new Map(ACTIVITES.map((a) => [a.code, a]));
export const activite = (code: string | null) => (code ? PAR_CODE.get(code) : undefined);

/**
 * Au 1er janvier 2027, l'Insee remplace tous les codes par ceux de la NAF 2025.
 * La commande « ./outils naf » lit l'équivalence dans l'annuaire officiel et remplit ce fichier.
 */
export type Table = Record<string, string[]>;
/** Au 1er janvier 2027, l'Insee remplace les codes par la NAF 2025. Cette table (livrée avec le code) fait le pont. */
export const equivalences = (): Table => naf25 as Table;
export const versNaf25 = (codes: string[]) => [...new Set(codes.flatMap((c) => (naf25 as Table)[c] ?? []))];

/** Activité connue d'une entreprise, quelle que soit la version du code reçue. */
export function codeConnu(naf: string | null, naf25: string | null): string | null {
  if (naf && PAR_CODE.has(naf)) return naf;
  for (const c of [naf25, naf]) {
    if (!c) continue;
    const trouve = Object.entries(equivalences()).find(([, v]) => v.includes(c));
    if (trouve) return trouve[0];
  }
  return null;
}

export const EFFECTIFS: Record<string, string> = {
  "00": "0 salarié", "01": "1 ou 2 salariés", "02": "3 à 5 salariés", "03": "6 à 9 salariés",
  "11": "10 à 19 salariés", "12": "20 à 49 salariés", "21": "50 à 99 salariés", "22": "100 à 199 salariés",
  "31": "200 à 249 salariés", "32": "250 à 499 salariés", "41": "500 à 999 salariés", "42": "1 000 à 1 999 salariés", "51": "2 000 à 4 999 salariés", "52": "5 000 à 9 999 salariés", "53": "10 000 salariés et plus",
};
export const nomEffectif = (c: string | null) => (c && EFFECTIFS[c]) || "Effectif non connu";
export const TAILLES = {
  // Au-delà de 250 salariés, l'annuaire met de grands groupes en tête, peu utiles ici
  toutes: { nom: "Toutes, jusqu'à 250 salariés", codes: ["NN", "00", "01", "02", "03", "11", "12", "21", "22", "31"] },
  petites: { nom: "Moins de 10 salariés", codes: ["00", "01", "02", "03"] },
  moyennes: { nom: "10 salariés et plus", codes: ["11", "12", "21", "22", "31"] },
};
export type Taille = keyof typeof TAILLES;
