import "server-only";
import nodemailer from "nodemailer";
import { PRODUIT } from "./config";
import { adresseSite, emailActif, lire } from "./reglages";
import { creerJeton } from "./jetons";
import { tx } from "./db";

function transport() {
  const port = Number(lire("smtp_port")) || 465;
  return nodemailer.createTransport({ host: lire("smtp_hote"), port, secure: port === 465, auth: { user: lire("smtp_utilisateur"), pass: lire("smtp_passe") }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
}
export async function verifierSmtp() { await transport().verify(); }
export async function envoyer(a: string, sujet: string, texte: string): Promise<boolean> {
  if (!emailActif()) return false;
  try { await transport().sendMail({ from: { name: lire("smtp_nom") || PRODUIT.nom, address: lire("smtp_utilisateur") }, to: a, subject: sujet, text: texte }); return true; }
  catch (e) { console.error("Envoi e-mail", e instanceof Error ? e.message : ""); return false; }
}
export async function envoyerVerification(id: number, email: string) {
  const j = await tx((t) => creerJeton(t, "verif", id));
  return envoyer(email, `Confirmez votre adresse pour ${PRODUIT.nom}`, `Bonjour,\n\nPour découvrir vos 10 premières entreprises offertes, confirmez votre adresse ici :\n${adresseSite()}/verifier?jeton=${j}\n\nCe lien marche pendant 48 heures. Si vous n'avez pas créé de compte, ignorez ce message.\n\n${PRODUIT.nom}`);
}
export async function envoyerOubli(id: number, email: string) {
  const j = await tx((t) => creerJeton(t, "oubli", id));
  return envoyer(email, "Choisir un nouveau mot de passe", `Bonjour,\n\nVous pouvez choisir un nouveau mot de passe ici :\n${adresseSite()}/nouveau-mot-de-passe?jeton=${j}\n\nCe lien marche pendant une heure. Si vous n'avez rien demandé, ignorez ce message.\n\n${PRODUIT.nom}`);
}
