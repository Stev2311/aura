import "server-only";
/** Qui édite le site. La loi demande de l'afficher. Ces valeurs vivent chez l'hébergeur (EDITEUR_NOM, etc.), jamais dans le code, qui est public. */
export function editeur() {
  const v = (c: string) => process.env[`EDITEUR_${c}`]?.trim() ?? "", siret = v("SIRET").replace(/\s/g, "");
  const e = { nom: v("NOM"), forme: v("FORME"), adresse: v("ADRESSE"), email: v("EMAIL"), tel: v("TEL"), siret: siret.replace(/(\d{3})(\d{3})(\d{3})(\d{5})/, "$1 $2 $3 $4"), siren: siret.slice(0, 9).replace(/(\d{3})(?=\d)/g, "$1 ").trim(), tva: v("TVA") };
  return { ...e, complet: Boolean(e.nom && e.forme && e.adresse && e.email && siret.length === 14) };
}
