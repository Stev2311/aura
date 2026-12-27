/** Tout ce qui se change facilement : nom, tarifs, durées. */
export const PRODUIT = {
  nom: "Flair", // nom définitif
  promesse: "Écrivez ce que vous vendez. Flair trouve les entreprises françaises qui ont une raison de l'acheter en ce moment, et comment les joindre.",
  editeur: "[nom de l'éditeur à compléter]", // affiché seulement dans les pages légales, la loi l'exige
};

export const OFFRES = {
  gratuit: { nom: "Découverte", prix: 0, fiches: 10, detail: "une seule fois, sans carte bancaire" },
  solo: { nom: "Solo", prix: 39, fiches: 100, detail: "par mois", pour: "Vous travaillez seul et vous voulez trouver quelques clients chaque mois." },
  pro: { nom: "Pro", prix: 79, fiches: 300, detail: "par mois", pour: "Vous prospectez toutes les semaines et il vous faut toujours du monde à appeler." },
  agence: { nom: "Agence", prix: 149, fiches: 800, detail: "par mois", pour: "Vous prospectez tous les jours, pour plusieurs offres ou dans plusieurs régions." },
} as const;
/** Les formules payantes, de la plus petite à la plus grande. Tout le reste du code part de cette liste. */
export type Payante = "solo" | "pro" | "agence";
export const PAYANTES: Payante[] = ["solo", "pro", "agence"];
export const estPayante = (v: unknown): v is Payante => PAYANTES.includes(v as Payante);

export const REGLAGES = {
  joursBodacc: 45,
  annoncesMax: 270,
  installeesMax: 300,
  joursSession: 30,
  joursConservation: 90,
  resultatsAffiches: 200,
  sitesVerifies: 110,
};

/** Offre de lancement : les premiers comptes reçoivent plus de crédits, en échange de leur avis. */
export const LANCEMENT = { places: 50, credits: 15 };
/** Remise des premiers comptes, gardée tant que l'abonnement dure. À saisir avant la fin du 3 janvier 2027, heure de Paris. */
export const FONDATEUR = { code: "FONDATEUR40", remise: 40, fin: "2027-01-03T22:59:59Z", finDite: "3 janvier" };

/** Ce qui protège les sources gratuites et garde la facture à zéro. */
export const LIMITES = {
  recherches: { gratuit: 5, solo: 20, pro: 50, agence: 80 }, // par compte et par jour
  recherchesAdmin: 50,
  recherchesTous: 300, // tous comptes confondus, par jour
  enMemeTemps: 4,
  avis: 10,
};

export const DEMO = process.env.DEMO === "1";
