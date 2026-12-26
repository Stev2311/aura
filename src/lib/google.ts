import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { tx, maintenant, type Tx } from "./db";
import { creditsDeBienvenue } from "./lancement";

export type Profil = { sub: string; email: string };
const cles = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export async function verifierJetonGoogle(jeton: string, client: string, nonce: string, k: JWTVerifyGetKey = cles): Promise<Profil> {
  const { payload } = await jwtVerify(jeton, k, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: client, algorithms: ["RS256"] });
  if (payload.nonce !== nonce) throw new Error("Connexion Google expirée");
  if (typeof payload.sub !== "string" || typeof payload.email !== "string" || payload.email_verified !== true) throw new Error("Adresse Google non vérifiée");
  return { sub: payload.sub, email: payload.email.toLowerCase() };
}

async function relier(t: Tx, p: Profil): Promise<number> {
  const connu = await t.un<{ id: number }>("select id from utilisateurs where google=$1", [p.sub]);
  if (connu) return connu.id;
  const u = await t.un<{ id: number; verifie: boolean; google: string | null }>("select id,verifie,google from utilisateurs where email=$1", [p.email]);
  if (!u) { const b = await creditsDeBienvenue(t, p.email); return (await t.un<{ id: number }>("insert into utilisateurs(email,google,verifie,cree,credits,lancement) values($1,$2,true,$3,$4,$5) returning id", [p.email, p.sub, maintenant(), b.credits, b.lancement]))!.id; }
  if (u.google) throw new Error("Cette adresse est déjà reliée à un autre compte Google");
  // Compte créé avec cette adresse mais jamais confirmé : on lui retire l'accès avant de relier.
  if (!u.verifie) {
    await t.q("update utilisateurs set passe=null, admin=false where id=$1", [u.id]);
    await t.q("delete from sessions where utilisateur=$1", [u.id]);
    await t.q("delete from jetons where utilisateur=$1", [u.id]);
  }
  await t.q("update utilisateurs set google=$1, verifie=true where id=$2", [p.sub, u.id]);
  return u.id;
}
export const relierGoogle = (p: Profil) => tx((t) => relier(t, p));
