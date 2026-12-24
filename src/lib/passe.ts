import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
const calculer = (p: string, sel: Buffer) => new Promise<Buffer>((ok, ko) => scrypt(p.normalize("NFKC"), sel, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? ko(e) : ok(k))));
export async function chiffrer(p: string) { const sel = randomBytes(16); return `${sel.toString("hex")}:${(await calculer(p, sel)).toString("hex")}`; }
export async function verifier(p: string, garde: string) {
  const [sel, cle] = garde.split(":");
  if (!sel || !cle) return false;
  const attendu = Buffer.from(cle, "hex");
  const recu = await calculer(p, Buffer.from(sel, "hex"));
  return attendu.length === recu.length && timingSafeEqual(attendu, recu);
}
export const nouveauJeton = () => randomBytes(32).toString("base64url");
export const empreinte = (j: string) => createHash("sha256").update(j).digest("hex");
