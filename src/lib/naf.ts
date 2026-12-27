import naf25 from "./naf25.json";
import inverse from "./naf25inverse.json";
import officielles from "./officielles.json";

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
  A("47.59A", "Magasins de meubles", "meuble canape decoration commerce"),
  A("47.64Z", "Magasins de sport", "magasin sport commerce"),
  A("47.75Z", "Parfumeries et cosmétiques", "parfumerie parapharmacie cosmetique commerce"),
  A("47.77Z", "Bijouteries", "bijouterie bijoutier bijoux horloger horlogerie commerce"),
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
  A("49.41A", "Transporteurs routiers", "transporteur transport routier camion logistique"),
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
  A("10.71D", "Pâtisseries", "patisserie patissier commerce"),
  A("47.11B", "Épiceries", "epicerie alimentation commerce"),
  A("47.11D", "Supermarchés", "supermarche superette commerce"),
  A("47.21Z", "Primeurs", "primeur fruit legume commerce"),
  A("47.23Z", "Poissonneries", "poissonnerie poissonnier commerce"),
  A("47.25Z", "Cavistes", "caviste vin cave commerce"),
  A("47.29Z", "Commerces alimentaires spécialisés", "fromagerie epicerie fine torrefacteur commerce"),
  A("47.41Z", "Magasins d'informatique", "ordinateur commerce"),
  A("47.52B", "Magasins de bricolage", "bricolage quincaillerie commerce"),
  A("47.61Z", "Librairies", "librairie libraire livre commerce"),
  A("47.65Z", "Magasins de jouets", "jouet jeu commerce"),
  A("47.72A", "Magasins de chaussures", "chaussure commerce"),
  A("47.73Z", "Pharmacies", "pharmacie pharmacien sante commerce"),
  A("47.74Z", "Matériel médical", "orthopedie medical sante commerce"),
  A("47.78C", "Autres boutiques spécialisées", "cigarette souvenir boutique commerce"),
  A("47.79Z", "Brocantes et occasion", "brocante antiquaire occasion friperie commerce"),
  A("47.91A", "Vente en ligne généraliste", "ecommerce ligne internet"),
  A("56.29A", "Restauration collective", "cantine collective"),
  A("45.31Z", "Grossistes en pièces auto", "piece automobile"),
  A("45.32Z", "Magasins de pièces auto", "piece automobile pneu commerce"),
  A("45.40Z", "Motos", "moto scooter"),
  A("77.11A", "Location de voitures", "location voiture automobile"),
  A("41.20B", "Constructeurs de bâtiments", "constructeur construction batiment btp"),
  A("43.12A", "Terrassement", "terrassement terrassier btp"),
  A("43.32C", "Agenceurs de magasins", "agenceur agencement btp"),
  A("43.39Z", "Travaux de finition", "finition batiment btp"),
  A("43.11Z", "Démolition", "demolition btp"),
  A("42.11Z", "Travaux publics et routes", "route voirie public btp"),
  A("10.13A", "Fabricants de charcuterie", "charcuterie industrie agroalimentaire"),
  A("10.89Z", "Fabricants alimentaires", "agroalimentaire industrie usine"),
  A("11.05Z", "Brasseries artisanales", "biere brasseur"),
  A("13.92Z", "Fabricants textiles", "textile industrie"),
  A("16.23Z", "Fabricants de menuiseries", "charpente bois industrie"),
  A("18.12Z", "Imprimeries", "imprimerie imprimeur"),
  A("20.42Z", "Fabricants de cosmétiques", "cosmetique parfum industrie"),
  A("22.29A", "Plasturgie", "plastique industrie"),
  A("25.11Z", "Structures métalliques", "metal charpente industrie"),
  A("25.62B", "Mécanique industrielle", "mecanique usinage industrie"),
  A("31.09B", "Fabricants de meubles", "meuble ebeniste industrie"),
  A("33.12Z", "Maintenance industrielle", "maintenance industrie"),
  A("46.34Z", "Grossistes en boissons", "grossiste boisson vin biere"),
  A("46.39B", "Grossistes alimentaires", "grossiste alimentaire"),
  A("46.42Z", "Grossistes en vêtements", "grossiste habillement"),
  A("46.51Z", "Grossistes en informatique", "grossiste"),
  A("46.69B", "Fournitures pour l'industrie", "grossiste industrie equipement"),
  A("46.73A", "Négoce de matériaux", "materiau negoce bois btp"),
  A("49.41B", "Transporteurs de proximité", "transporteur transport livraison logistique"),
  A("49.42Z", "Déménageurs", "demenageur demenagement"),
  A("52.10B", "Entrepôts", "entrepot stockage logistique"),
  A("52.29B", "Affréteurs et transitaires", "affreteur transitaire logistique"),
  A("53.20Z", "Coursiers et livreurs", "coursier livreur livraison"),
  A("58.29C", "Éditeurs de logiciels", "editeur logiciel saas startup"),
  A("59.11B", "Producteurs de films", "film audiovisuel production"),
  A("62.03Z", "Infogérance", "infogerance informatique"),
  A("63.11Z", "Hébergement et données", "hebergeur donnee"),
  A("66.22Z", "Courtiers et agents d'assurance", "assurance assureur courtier bureau"),
  A("68.32A", "Syndics et gestion d'immeubles", "syndic copropriete gestion immobilier bureau"),
  A("70.21Z", "Relations publiques", "relation presse agence bureau"),
  A("71.20B", "Contrôle et diagnostics techniques", "diagnostic controle technique"),
  A("73.12Z", "Régies publicitaires", "regie publicite"),
  A("74.30Z", "Traducteurs", "traduction traducteur"),
  A("77.32Z", "Location de matériel de chantier", "location engin chantier btp"),
  A("78.10Z", "Cabinets de recrutement", "recrutement recruteur cabinet"),
  A("78.20Z", "Agences d'intérim", "interim agence"),
  A("80.10Z", "Sécurité privée", "securite gardiennage"),
  A("81.22Z", "Nettoyage industriel", "nettoyage industriel"),
  A("82.11Z", "Services administratifs", "secretariat administratif bureau"),
  A("82.30Z", "Salons et congrès", "salon congres evenementiel"),
  A("85.20Z", "Écoles", "ecole enseignement"),
  A("85.51Z", "Cours de sport", "sport cours yoga equitation"),
  A("85.52Z", "Cours artistiques", "musique danse theatre cours"),
  A("86.21Z", "Médecins généralistes", "medecin docteur sante cabinet"),
  A("86.22C", "Médecins spécialistes", "medecin specialiste sante cabinet"),
  A("86.90A", "Ambulances", "ambulance ambulancier sante"),
  A("86.90B", "Laboratoires d'analyses", "laboratoire analyse sante"),
  A("86.90E", "Kinésithérapeutes et rééducation", "kine kinesitherapeute osteopathe sante cabinet"),
  A("87.10A", "Maisons de retraite", "ehpad retraite senior sante"),
  A("90.01Z", "Spectacle vivant", "spectacle artiste theatre"),
  A("93.21Z", "Parcs de loisirs", "parc attraction loisir"),
  A("95.11Z", "Réparation informatique", "reparation ordinateur telephone"),
  A("96.01B", "Pressings et laveries", "pressing laverie blanchisserie"),
  A("96.03Z", "Pompes funèbres", "funeraire obseque"),
  A("11.02B", "Producteurs de vin", "vin vigneron viticulteur"),
];
/** Le reste de la liste officielle, avec des noms simples (voir donnees/fabriquer.py). Les sociétés sans activité propre, comme les holdings, n'y sont pas. */
export const OFFICIELLES: Activite[] = (officielles as [string, string, string][]).map(([code, nom, mots]) => ({ code, nom, mots }));
export const CATALOGUE: Activite[] = [...ACTIVITES, ...OFFICIELLES];
/** Rarement des entreprises à qui vendre quelque chose : à viser exprès, jamais avec « toutes ». */
const HORS_TOUTES = /^(0|6[45]|66\.19|66\.30|68\.[12]|77\.4)/;
const PAR_CODE = new Map(CATALOGUE.map((a) => [a.code, a]));
export const activite = (code: string | null) => (code ? PAR_CODE.get(code) : undefined);
/** Le code vaut-il pour cette recherche ? « * » accepte toute la liste, sauf ce qui ne se démarche pas. */
export const codeVise = (code: string | null, codes: string[]) => Boolean(code && ((codes.includes("*") && !HORS_TOUTES.test(code)) || codes.includes(code)));

/**
 * Au 1er janvier 2027, l'Insee remplace tous les codes par ceux de la NAF 2025.
 * Tables relevées le 25 décembre 2026 dans l'annuaire officiel, qui donnait encore les deux codes de chaque entreprise.
 * La vente en ligne (47.91B) n'a plus de code à elle : ces entreprises rejoignent les boutiques de leur rayon.
 */
export type Table = Record<string, string[]>;
export const versNaf25 = (codes: string[]) => [...new Set(codes.flatMap((c) => (naf25 as Table)[c] ?? []))];

/** Activité connue d'une entreprise, quelle que soit la version du code reçue. */
export function codeConnu(naf: string | null, naf25: string | null): string | null {
  // Les deux codes identiques : l'annuaire est passé à la nouvelle version, on relit donc avec la table
  if (naf && naf !== naf25 && PAR_CODE.has(naf)) return naf;
  for (const c of [naf25, naf]) { const ancien = c ? (inverse as Record<string, string>)[c] : undefined; if (ancien) return ancien; }
  return naf && PAR_CODE.has(naf) ? naf : null;
}

/** Cette entreprise exerce-t-elle l'une de ces activités ? Vaut avant et après le 1er janvier 2027. */
export function exerce(e: { naf: string | null; naf25: string | null }, codes: string[]): boolean {
  if (codeVise(codeConnu(e.naf, e.naf25), codes)) return true;
  // Des activités ont fusionné : on compare aussi avec les nouveaux codes, mais seulement si l'ancien n'est plus donné
  const neuf = e.naf && /[G-Y]$/.test(e.naf) ? e.naf : e.naf ? null : e.naf25;
  return Boolean(neuf && versNaf25(codes).includes(neuf));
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
