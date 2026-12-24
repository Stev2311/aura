export const simplifier = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const racines = (t: string) => simplifier(t).replace(/auto[- ]ecole/g, "autoecole").replace(/e-commerce/g, "ecommerce")
  .split(/[^a-z]+/).filter((m) => m.length > 2).map((m) => m.replace(/(s|x)$/, ""));
const GENERIQUES = new Set(["artisan", "commerce", "bureau", "agence", "cabinet", "magasin", "boutique", "service", "vente"]);
/** Débuts de mots, pour que « restauration » retrouve « restaurant ». */
export const debuts = (t: string) => new Set(racines(t).filter((m) => m.length > 3 && !GENERIQUES.has(m)).map((m) => m.slice(0, 5)));
