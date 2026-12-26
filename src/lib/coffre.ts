import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Les clés confiées dans Réglages (Stripe, e-mail, Google) sont chiffrées avant d'être écrites dans la base.
 * Le secret de chiffrement reste chez l'hébergeur : une copie de la base seule ne permet pas de les lire.
 */
const MARQUE = "v1:";
let garde: { de: string; cle: Buffer } | undefined;
function cle(): Buffer {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  let passe = ""; try { passe = new URL(url).password; } catch { /* adresse illisible */ }
  const de = process.env.CLE_SECRETE || passe || url;
  if (!de) throw new Error("Aucun secret pour chiffrer les réglages");
  if (garde?.de !== de) garde = { de, cle: Buffer.from(hkdfSync("sha256", de, "flair", "reglages", 32)) };
  return garde.cle;
}
export const fermee = (v: string) => v.startsWith(MARQUE);
export function fermer(clair: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", cle(), iv), corps = Buffer.concat([c.update(clair, "utf8"), c.final()]);
  return MARQUE + Buffer.concat([iv, c.getAuthTag(), corps]).toString("base64");
}
/** Vide si la valeur a été abîmée ou chiffrée avec un autre secret : le réglage redevient « à relier ». */
export function ouvrir(v: string): string {
  if (!fermee(v)) return v;
  try {
    const b = Buffer.from(v.slice(MARQUE.length), "base64"), d = createDecipheriv("aes-256-gcm", cle(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch { console.error("Un réglage chiffré est illisible"); return ""; }
}
