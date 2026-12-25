"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { autorise, sql, un, tx, maintenant } from "@/lib/db";
import { chiffrer, verifier } from "@/lib/passe";
import { adresse, exiger, exigerAdmin, fermerSession, ouvrirSession } from "@/lib/session";
import { OFFRES, REGLAGES } from "@/lib/config";
import { activite, codeConnu, TAILLES } from "@/lib/naf";
import { DEPARTEMENTS } from "@/lib/departements";
import { cibler } from "@/lib/ciblage";
import { demander, iaActive } from "@/lib/claude";
import { menage, mettreEnFile } from "@/lib/moteur";
import { debloquer, retirer, sirenValide, STATUTS } from "@/lib/fiches";
import { preparer } from "@/lib/message";
import { envoyerOubli, envoyerVerification, verifierSmtp } from "@/lib/email";
import { creerJeton, jetonValable, utiliserJeton } from "@/lib/jetons";
import { PAYANTES, preparerStripe, stripe, type Payante } from "@/lib/paiement";
import { adresseSite, charger, emailActif, lire, lireFrais, paiementActif, regler } from "@/lib/reglages";
import { relierGoogle } from "@/lib/google";
import type { TypeSignal } from "@/lib/sources/types";

export type Etat = { erreur?: string; ok?: string; valeurs?: Record<string, string> };
const HEURE = 3_600_000;
const Compte = z.object({ email: z.string().trim().toLowerCase().max(200).pipe(z.email()), passe: z.string().min(10).max(200) });
const champ = (f: FormData, n: string) => { const v = f.get(n); return typeof v === "string" ? v : ""; };

export async function inscrire(_: Etat, f: FormData): Promise<Etat> {
  const valeurs = { email: champ(f, "email"), offre: champ(f, "offre").slice(0, 300) };
  const lu = Compte.safeParse({ email: valeurs.email, passe: champ(f, "passe") });
  if (!lu.success) return { valeurs, erreur: lu.error.issues[0]?.path[0] === "email" ? "Cette adresse e-mail n'est pas complète." : "Choisissez un mot de passe d'au moins 10 caractères." };
  await charger();
  if (!(await autorise(`inscription:${await adresse()}`, 10, 24 * HEURE))) return { valeurs, erreur: "Trop de comptes créés depuis cette connexion aujourd'hui. Réessayez demain." };
  const passe = await chiffrer(lu.data.passe);
  const r = await un<{ id: number }>("insert into utilisateurs(email,passe,cree,credits) values($1,$2,$3,$4) on conflict(email) do nothing returning id", [lu.data.email, passe, maintenant(), OFFRES.gratuit.fiches]);
  if (!r) return { valeurs, erreur: "Un compte existe déjà avec cette adresse. Connectez-vous." };
  await envoyerVerification(r.id, lu.data.email);
  await ouvrirSession(r.id);
  redirect(valeurs.offre ? `/recherche?offre=${encodeURIComponent(valeurs.offre)}` : "/recherche");
}

const LEURRE = "00000000000000000000000000000000:" + "00".repeat(64);
export async function connecter(_: Etat, f: FormData): Promise<Etat> {
  const email = champ(f, "email").trim().toLowerCase().slice(0, 200);
  await charger();
  const ip = await adresse();
  if (!(await autorise(`connexion:${ip}`, 20, HEURE)) || !(await autorise(`connexion:${email}`, 10, HEURE))) return { valeurs: { email }, erreur: "Trop d'essais. Attendez une heure avant de recommencer." };
  const u = await un<{ id: number; passe: string | null; verifie: boolean }>("select id,passe,verifie from utilisateurs where email=$1", [email]);
  const bon = await verifier(champ(f, "passe").slice(0, 200), u?.passe ?? LEURRE);
  if (!u || !u.passe || !bon) return { valeurs: { email }, erreur: "L'adresse ou le mot de passe ne correspond pas." };
  // Le propriétaire devient administrateur en se connectant, jamais à l'inscription : personne ne peut prendre sa place.
  if (process.env.ADMIN_EMAIL && email === process.env.ADMIN_EMAIL.trim().toLowerCase()) await sql("update utilisateurs set admin=true, verifie=true where id=$1", [u.id]);
  await ouvrirSession(u.id);
  redirect("/recherche");
}
export async function deconnecter() { await fermerSession(); revalidatePath("/", "layout"); redirect("/"); }

export async function supprimerCompte(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  await charger();
  if (!(await autorise(`suppression:${u.id}`, 10, HEURE))) return { erreur: "Trop d'essais. Attendez une heure." };
  const row = await un<{ passe: string | null }>("select passe from utilisateurs where id=$1", [u.id]);
  const confirme = row?.passe ? await verifier(champ(f, "passe").slice(0, 200), row.passe) : champ(f, "email").trim().toLowerCase() === u.email;
  if (!confirme) return { erreur: `${row?.passe ? "Le mot de passe" : "L'adresse"} ne correspond pas. Rien n'a été supprimé.` };
  if (u.abonnement) { try { await stripe().subscriptions.cancel(u.abonnement); } catch { return { erreur: "Votre abonnement n'a pas pu être arrêté. Résiliez-le d'abord avec « Gérer mon abonnement », puis recommencez." }; } }
  await fermerSession();
  await sql("delete from utilisateurs where id=$1", [u.id]);
  redirect("/");
}

const DEPS = new Set(DEPARTEMENTS.map((d) => d.code));
export async function proposer(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const valeurs = { offre: champ(f, "offre").trim().slice(0, 300), clients: champ(f, "clients").trim().slice(0, 200), taille: champ(f, "taille") };
  if (valeurs.offre.length < 5) return { valeurs, erreur: "Décrivez ce que vous vendez en quelques mots." };
  const deps = [...new Set(f.getAll("departement").map(String))].filter((d) => DEPS.has(d));
  if (!deps.length) return { valeurs, erreur: "Choisissez au moins un département." };
  await charger(); await menage();
  if (!(await autorise(`ciblage:${u.id}`, 30, 24 * HEURE))) return { valeurs, erreur: "Vous avez préparé beaucoup de recherches aujourd'hui. Revenez demain." };
  const codes = await cibler(valeurs.offre, valeurs.clients, iaActive() ? demander : undefined);
  const r = await un<{ id: number }>("insert into recherches(utilisateur,offre,departements,codes,taille,cree,etat) values($1,$2,$3,$4,$5,$6,'brouillon') returning id",
    [u.id, valeurs.offre, JSON.stringify(deps.slice(0, REGLAGES.departementsMax)), JSON.stringify(codes), valeurs.taille in TAILLES ? valeurs.taille : "toutes", maintenant()]);
  redirect(`/recherche/${r!.id}`);
}

export async function lancerRecherche(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  if (!u.verifie && emailActif()) return { erreur: "Confirmez d'abord votre adresse, avec le lien reçu par e-mail. Vous pouvez en demander un autre dans votre page Compte." };
  const id = Number(champ(f, "id"));
  const codes = [...new Set(f.getAll("code").map(String))].filter((c) => activite(c)).slice(0, 20);
  if (!codes.length) return { erreur: "Cochez au moins une activité." };
  const r = await un("select id from recherches where id=$1 and utilisateur=$2 and etat in ('brouillon','echec')", [id, u.id]);
  if (!r) return { erreur: "Cette recherche est déjà lancée." };
  if (!DEMO() && !(await autorise(`recherche:${u.id}`, REGLAGES.recherchesParJour, 24 * HEURE))) return { erreur: `La limite est de ${REGLAGES.recherchesParJour} recherches par jour. Revenez demain.` };
  await sql("update recherches set codes=$1, etat='en_cours', erreur=null where id=$2", [JSON.stringify(codes), id]);
  mettreEnFile(id);
  revalidatePath(`/recherche/${id}`);
  return {};
}
function DEMO() { return process.env.DEMO === "1"; }

export async function debloquerFiche(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const siren = champ(f, "siren");
  const r = await debloquer(u.id, Number(champ(f, "recherche")), siren);
  if (r === "quota") return { erreur: "Vous avez utilisé tous vos clients offerts." };
  if (r === "introuvable") return { erreur: "Cette fiche n'est plus disponible." };
  redirect(`/fiches/${siren}`);
}

export async function suivre(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const statut = champ(f, "statut");
  if (!(statut in STATUTS)) return { erreur: "Ce statut n'existe pas." };
  await sql("update fiches set statut=$1, note=$2 where utilisateur=$3 and siren=$4", [statut, champ(f, "note").slice(0, 2000), u.id, champ(f, "siren")]);
  revalidatePath("/fiches", "layout");
  return { ok: "Suivi enregistré." };
}

export async function preparerMessage(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const siren = champ(f, "siren");
  const x = await un<{ offre: string; signal: TypeSignal; signal_date: string | null; nom: string; ville: string | null; naf: string | null; naf25: string | null }>(
    "select f.offre,f.signal,f.signal_date,e.nom,e.ville,e.naf,e.naf25 from fiches f join entreprises e using(siren) where f.utilisateur=$1 and f.siren=$2", [u.id, siren]);
  if (!x) return { erreur: "Cette fiche n'est plus disponible." };
  await charger();
  const ia = iaActive() && (await autorise(`message:${u.id}`, REGLAGES.messagesParJour, 24 * HEURE));
  const texte = await preparer({ nom: x.nom, ville: x.ville, activite: activite(codeConnu(x.naf, x.naf25))?.nom ?? "", signal: x.signal, date: x.signal_date, offre: x.offre }, ia ? demander : undefined);
  await sql("update fiches set message=$1 where utilisateur=$2 and siren=$3", [texte, u.id, siren]);
  revalidatePath(`/fiches/${siren}`);
  return { ok: "Message préparé. Relisez-le avant de l'envoyer." };
}

export async function demanderRetrait(_: Etat, f: FormData): Promise<Etat> {
  const siren = champ(f, "siren").replace(/\s/g, "");
  const email = champ(f, "email").trim().slice(0, 200);
  const valeurs = { siren, email };
  if (!sirenValide(siren)) return { valeurs, erreur: "Ce numéro SIREN n'est pas valide. Il compte 9 chiffres." };
  if (email && !z.email().safeParse(email).success) return { valeurs, erreur: "Cette adresse e-mail n'est pas complète." };
  if (!(await autorise(`retrait:${await adresse()}`, 10, 24 * HEURE))) return { valeurs, erreur: "Trop de demandes depuis cette connexion aujourd'hui. Écrivez-nous pour les autres." };
  await retirer(siren, email);
  return { ok: "C'est fait. Cette entreprise n'apparaît plus ici et n'y reviendra pas." };
}

export async function renvoyerVerification(): Promise<Etat> {
  const u = await exiger();
  if (u.verifie) return { ok: "Votre adresse est déjà confirmée." };
  await charger();
  if (!(await autorise(`verif:${u.id}`, 5, 24 * HEURE))) return { erreur: "Vous avez déjà demandé plusieurs liens aujourd'hui. Regardez dans vos indésirables." };
  return (await envoyerVerification(u.id, u.email)) ? { ok: `Un lien vient de partir vers ${u.email}.` } : { erreur: "L'e-mail n'a pas pu partir. Réessayez dans quelques minutes." };
}
export async function confirmerAdresse(_: Etat, f: FormData): Promise<Etat> {
  const j = await tx((t) => utiliserJeton(t, "verif", champ(f, "jeton")));
  if (!j?.utilisateur) return { erreur: "Ce lien a expiré ou a déjà servi. Demandez-en un autre dans votre page Compte." };
  await sql("update utilisateurs set verifie=true where id=$1", [j.utilisateur]);
  revalidatePath("/", "layout");
  redirect("/recherche");
}
export async function demanderNouveauPasse(_: Etat, f: FormData): Promise<Etat> {
  const email = champ(f, "email").trim().toLowerCase().slice(0, 200);
  if (!z.email().safeParse(email).success) return { valeurs: { email }, erreur: "Cette adresse e-mail n'est pas complète." };
  await charger();
  if (!(await autorise(`oubli:${await adresse()}`, 10, HEURE))) return { valeurs: { email }, erreur: "Trop de demandes. Attendez une heure." };
  const u = await un<{ id: number }>("select id from utilisateurs where email=$1", [email]);
  if (u && (await autorise(`oubli:${email}`, 3, HEURE))) void envoyerOubli(u.id, email);
  return { ok: "Si un compte existe avec cette adresse, un lien vient de partir. Il marche pendant une heure." };
}
export async function choisirPasse(_: Etat, f: FormData): Promise<Etat> {
  const passe = champ(f, "passe");
  if (passe.length < 10 || passe.length > 200) return { erreur: "Choisissez un mot de passe d'au moins 10 caractères." };
  const garde = await chiffrer(passe);
  const j = await tx((t) => utiliserJeton(t, "oubli", champ(f, "jeton")));
  if (!j?.utilisateur) return { erreur: "Ce lien a expiré ou a déjà servi. Demandez-en un autre." };
  await sql("update utilisateurs set passe=$1, verifie=true where id=$2", [garde, j.utilisateur]);
  await sql("delete from sessions where utilisateur=$1", [j.utilisateur]);
  await ouvrirSession(j.utilisateur);
  revalidatePath("/", "layout");
  redirect("/recherche");
}

export async function abonner(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  await charger();
  const offre = champ(f, "offre") as Payante;
  if (!PAYANTES.includes(offre) || !paiementActif()) return { erreur: "Cette formule n'est pas disponible." };
  if (!u.verifie && emailActif()) return { erreur: "Confirmez d'abord votre adresse e-mail." };
  if (u.abonnement) return { erreur: "Vous avez déjà un abonnement. Pour changer de formule, arrêtez-le d'abord avec « Gérer mon abonnement »." };
  let url: string | null = null;
  try {
    const infos = { utilisateur: String(u.id), offre };
    const s = await stripe().checkout.sessions.create({
      mode: "subscription", line_items: [{ price: lire(`stripe_prix_${offre}`), quantity: 1 }], locale: "fr",
      ...(u.client_stripe ? { customer: u.client_stripe } : { customer_email: u.email }),
      client_reference_id: String(u.id), metadata: infos, subscription_data: { metadata: infos },
      success_url: `${adresseSite()}/compte?paiement=ok`, cancel_url: `${adresseSite()}/compte`,
    });
    url = s.url;
  } catch (e) { console.error("Paiement", e instanceof Error ? e.message : ""); }
  if (!url) return { erreur: "La page de paiement ne s'ouvre pas. Rien n'a été débité, réessayez dans quelques minutes." };
  redirect(url);
}
export async function gererAbonnement(): Promise<Etat> {
  const u = await exiger();
  await charger();
  if (!u.client_stripe) return { erreur: "Vous n'avez pas encore d'abonnement." };
  let url: string | null = null;
  try { url = (await stripe().billingPortal.sessions.create({ customer: u.client_stripe, return_url: `${adresseSite()}/compte`, locale: "fr", ...(lire("stripe_portail") ? { configuration: lire("stripe_portail") } : {}) })).url; }
  catch (e) { console.error("Portail", e instanceof Error ? e.message : ""); }
  if (!url) return { erreur: "La page d'abonnement ne s'ouvre pas. Réessayez dans quelques minutes." };
  redirect(url);
}

export async function devenirAdmin(_: Etat, f: FormData): Promise<Etat> {
  await charger();
  if (!(await autorise(`admin:${await adresse()}`, 20, HEURE))) return { erreur: "Trop d'essais. Attendez une heure." };
  const jeton = champ(f, "jeton");
  if (!(await tx((t) => jetonValable(t, "admin", jeton)))) return { erreur: "Ce lien a expiré ou a déjà servi." };
  const lu = Compte.safeParse({ email: champ(f, "email"), passe: champ(f, "passe") });
  if (!lu.success) return { valeurs: { email: champ(f, "email") }, erreur: lu.error.issues[0]?.path[0] === "email" ? "Cette adresse e-mail n'est pas complète." : "Choisissez un mot de passe d'au moins 10 caractères." };
  const passe = await chiffrer(lu.data.passe);
  const id = await tx(async (t) => {
    if (!(await utiliserJeton(t, "admin", jeton))) return null;
    await t.q("insert into utilisateurs(email,passe,cree,credits,verifie,admin) values($1,$2,$3,$4,true,true) on conflict(email) do update set passe=excluded.passe, verifie=true, admin=true", [lu.data.email, passe, maintenant(), OFFRES.gratuit.fiches]);
    const row = await t.un<{ id: number }>("select id from utilisateurs where email=$1", [lu.data.email]);
    await t.q("delete from sessions where utilisateur=$1", [row!.id]);
    return row!.id;
  });
  if (!id) return { erreur: "Ce lien a déjà servi." };
  await ouvrirSession(id);
  redirect("/reglages");
}
export async function relierGoogleReglage(_: Etat, f: FormData): Promise<Etat> {
  await exigerAdmin(); await charger();
  const id = champ(f, "id").trim(), secret = champ(f, "secret").trim();
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) return { valeurs: { id }, erreur: "L'identifiant client se termine par .apps.googleusercontent.com." };
  if (!secret && !lire("google_secret")) return { valeurs: { id }, erreur: "Ajoutez aussi le code secret du client." };
  await regler("google_id", id); if (secret) await regler("google_secret", secret);
  revalidatePath("/", "layout");
  return { ok: "Google est relié. Essayez depuis la page de connexion." };
}
export async function relierEmail(_: Etat, f: FormData): Promise<Etat> {
  await exigerAdmin(); await charger();
  const v = { hote: champ(f, "hote").trim(), port: champ(f, "port").trim(), utilisateur: champ(f, "utilisateur").trim(), nom: champ(f, "nom").trim() };
  if (!/^[\w.-]+$/.test(v.hote) || !/^\d{2,5}$/.test(v.port) || !z.email().safeParse(v.utilisateur).success) return { valeurs: v, erreur: "Vérifiez le serveur, le port et l'adresse." };
  const avant = Object.fromEntries((["smtp_hote", "smtp_port", "smtp_utilisateur", "smtp_nom", "smtp_passe"] as const).map((c) => [c, lire(c)]));
  await regler("smtp_hote", v.hote); await regler("smtp_port", v.port); await regler("smtp_utilisateur", v.utilisateur); await regler("smtp_nom", v.nom);
  if (champ(f, "passe")) await regler("smtp_passe", champ(f, "passe"));
  try { await verifierSmtp(); }
  catch (e) { for (const [c, x] of Object.entries(avant)) await regler(c as never, x); return { valeurs: v, erreur: `Le serveur d'e-mail refuse la connexion (${e instanceof Error ? e.message.slice(0, 120) : "raison inconnue"}). Rien n'a été changé.` }; }
  revalidatePath("/", "layout");
  return { ok: "L'adresse est reliée. Les confirmations et les mots de passe oubliés partiront d'ici." };
}
export async function relierStripe(_: Etat, f: FormData): Promise<Etat> {
  await exigerAdmin(); await charger();
  const cle = champ(f, "cle").trim();
  if (!/^(sk|rk)_(test|live)_\w+$/.test(cle)) return { erreur: "La clé secrète commence par sk_live_ ou sk_test_." };
  try { await preparerStripe(cle); }
  catch (e) { return { erreur: `Stripe n'a pas pu être relié : ${e instanceof Error ? e.message.replace(/(sk|rk)_\w+/g, "la clé").slice(0, 200) : "raison inconnue"}` }; }
  revalidatePath("/", "layout");
  return { ok: cle.includes("_test_") ? "Stripe est relié en mode essai. Aucun vrai paiement ne sera pris." : "Stripe est relié. Les abonnements sont ouverts." };
}
export async function relierClaude(_: Etat, f: FormData): Promise<Etat> {
  await exigerAdmin(); await charger();
  const cle = champ(f, "cle").trim();
  if (cle && !cle.startsWith("sk-ant-")) return { erreur: "Cette clé commence par sk-ant-." };
  await regler("claude_cle", cle);
  revalidatePath("/reglages");
  return { ok: cle ? "La rédaction assistée est activée." : "La rédaction assistée est désactivée." };
}
