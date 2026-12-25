/** Sans accents ni majuscules, pour comparer ce que les gens tapent. */
export const racine = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
