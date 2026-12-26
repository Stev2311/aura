/** Tout ce qui se change facilement : nom, tarifs, durées. */
export const PRODUIT = {
  nom: "Flair", // nom définitif
  promesse: "Écrivez ce que vous vendez. Flair trouve les entreprises françaises qui ont une raison de l'acheter en ce moment, et comment les joindre.",
  editeur: "[nom de l'éditeur à compléter]", // affiché seulement dans les pages légales, la loi l'exige
};

export const OFFRES = {
  gratuit: { nom: "Découverte", prix: 0, fiches: 10, detail: "une seule fois, sans carte bancaire" },
  solo: { nom: "Solo", prix: 19, fiches: 100, detail: "par mois" },
  pro: { nom: "Pro", prix: 39, fiches: 300, detail: "par mois" },
} as const;

export const REGLAGES = {
  joursBodacc: 45,
  annoncesMax: 270,
  installeesMax: 300,
  departementsMax: 3,
  recherchesParJour: 10,
  joursSession: 30,
  joursConservation: 90,
  resultatsAffiches: 200,
  sitesVerifies: 80,
};

export const DEMO = process.env.DEMO === "1";
