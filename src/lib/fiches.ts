import { tx, sql, un, maintenant } from "./db";

export const STATUTS = { a_contacter: "À contacter", contacte: "Contacté", repondu: "A répondu", client: "Client", refus: "Pas intéressé" } as const;
export type Statut = keyof typeof STATUTS;

/** Débloque une fiche dans une transaction : pas de double décompte, pas de dépassement. */
export async function debloquer(utilisateur: number, recherche: number, rang: number): Promise<{ etat: "ok"; siren: string } | { etat: "quota" | "introuvable" }> {
  return tx(async (t) => {
    const res = await t.un<{ siren: string; score: number; raisons: string; signal: string; signal_date: string | null; source: string; offre: string }>(
      `select x.siren,x.score,x.raisons,x.signal,x.signal_date,x.source,r.offre from resultats x join recherches r on r.id=x.recherche
       where x.recherche=$1 and x.rang=$2 and r.utilisateur=$3 and not exists(select 1 from oppositions o where o.siren=x.siren)`, [recherche, rang, utilisateur]);
    if (!res) return { etat: "introuvable" };
    const siren = res.siren;
    if (await t.un("select 1 from fiches where utilisateur=$1 and siren=$2", [utilisateur, siren])) return { etat: "ok", siren };
    const maj = await t.un<{ id: number }>("update utilisateurs set utilises=utilises+1 where id=$1 and utilises < credits returning id", [utilisateur]);
    if (!maj) return { etat: "quota" };
    await t.q("insert into fiches(utilisateur,siren,recherche,offre,raisons,score,signal,signal_date,source,debloquee) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [utilisateur, siren, recherche, res.offre, res.raisons, res.score, res.signal, res.signal_date, res.source, maintenant()]);
    return { etat: "ok", siren };
  });
}
export async function retirer(siren: string, email: string) {
  await tx(async (t) => {
    await t.q("insert into oppositions(siren,email,cree) values($1,$2,$3) on conflict(siren) do nothing", [siren, email || null, maintenant()]);
    await t.q("delete from entreprises where siren=$1", [siren]);
  });
}
export { sql, un };
/** Clé de contrôle d'un SIREN (Luhn). */
export function sirenValide(s: string) {
  if (!/^\d{9}$/.test(s)) return false;
  const total = [...s].reduce((t, c, i) => { let n = Number(c) * (i % 2 ? 2 : 1); if (n > 9) n -= 9; return t + n; }, 0);
  return total % 10 === 0;
}
/** Une cellule qui commence par = + - @ pourrait être lue comme une formule par Excel. */
export const cellule = (v: string | number | null) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
