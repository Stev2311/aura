import type { Tx } from "./db";
import { empreinte, nouveauJeton } from "./passe";

export type TypeJeton = "verif" | "oubli" | "admin";
const DUREE: Record<TypeJeton, number> = { verif: 48 * 3_600_000, oubli: 3_600_000, admin: 24 * 3_600_000 };

/** Liens à usage unique. On n'enregistre que l'empreinte. À utiliser dans une transaction. */
export async function creerJeton(t: Tx, type: TypeJeton, utilisateur: number | null): Promise<string> {
  const j = nouveauJeton();
  await t.q("delete from jetons where expire < $1 or (type=$2 and utilisateur is not distinct from $3)", [Date.now(), type, utilisateur]);
  await t.q("insert into jetons(jeton,type,utilisateur,expire) values($1,$2,$3,$4)", [empreinte(j), type, utilisateur, Date.now() + DUREE[type]]);
  return j;
}
export const jetonValable = (t: Tx, type: TypeJeton, jeton: string) =>
  t.un<{ utilisateur: number | null }>("select utilisateur from jetons where jeton=$1 and type=$2 and expire>$3", [empreinte(jeton), type, Date.now()]);
export const utiliserJeton = (t: Tx, type: TypeJeton, jeton: string) =>
  t.un<{ utilisateur: number | null }>("delete from jetons where jeton=$1 and type=$2 and expire>$3 returning utilisateur", [empreinte(jeton), type, Date.now()]);
