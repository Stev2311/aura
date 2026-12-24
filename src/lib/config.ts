/** Tout ce qui se change facilement : nom, tarifs, durées. */
export const PRODUIT = {
  nom: "Éclaireur", // nom provisoire, à vérifier avant l'ouverture
  promesse: "Les entreprises à contacter cette semaine, et la raison de le faire.",
  editeur: "[nom de l'éditeur à compléter]", // affiché seulement dans les pages légales, la loi l'exige
};

export const OFFRES = {
  gratuit: { nom: "Gratuit", prix: 0, fiches: 10, detail: "une seule fois, sans carte bancaire" },
  solo: { nom: "Solo", prix: 19, fiches: 100, detail: "par mois" },
  pro: { nom: "Pro", prix: 39, fiches: 300, detail: "par mois" },
} as const;

export const REGLAGES = {
  joursBodacc: 45,
  annoncesMaxParDepartement: 60,
  entreprisesInstalleesMax: 75,
  departementsMax: 3,
  recherchesParJour: 10,
  messagesParJour: 40,
  joursSession: 30,
  joursConservation: 90,
  resultatsAffiches: 40,
};

export const DEMO = process.env.DEMO === "1";
