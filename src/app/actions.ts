"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { autorise, sql, un, tx, maintenant } from "@/lib/db";
import { chiffrer, verifier } from "@/lib/passe";
import { adresse, exiger, exigerAdmin, fermerSession, garderSeulementIci, ouvrirSession, type Utilisateur } from "@/lib/session";
import { LIMITES, OFFRES, PAYANTES, estPayante, type Payante } from "@/lib/config";
import { refusDeChercher } from "@/lib/limites";
import { creditsDeBienvenue } from "@/lib/lancement";
import { etatFondateur, memeCode } from "@/lib/fondateur";
import { TAILLES } from "@/lib/naf";
import { choixValable } from "@/lib/viser";
import { DEPARTEMENTS } from "@/lib/departements";
import { cibler } from "@/lib/ciblage";
import { demander, iaActive } from "@/lib/claude";
import { TOUTES } from "@/lib/metiers";
import { estProfil } from "@/lib/profil";
import { jeton } from "@/lib/sources/emploi";
import { completer, menage, mettreEnFile } from "@/lib/moteur";
import { debloquer, retirer, sirenValide, STATUTS } from "@/lib/fiches";
import { envoyerOubli, envoyerVerification, verifierSmtp } from "@/lib/email";
import { creerJeton, jetonValable, utiliserJeton } from "@/lib/jetons";
import { clientStripe, preparerStripe, stripe } from "@/lib/paiement";
import { adresseSite, charger, emailActif, lire, lireFrais, paiementActif, regler } from "@/lib/reglages";
import { relierGoogle } from "@/lib/google";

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
  const r = await tx(async (t) => { const b = await creditsDeBienvenue(t, lu.data.email); return t.un<{ id: number }>("insert into utilisateurs(email,passe,cree,credits,lancement) values($1,$2,$3,$4,$5) on conflict(email) do nothing returning id", [lu.data.email, passe, maintenant(), b.credits, b.lancement]); });
  if (!r) return { valeurs, erreur: "Un compte existe déjà avec cette adresse. Connectez-vous." };
  await envoyerVerification(r.id, lu.data.email);
  await ouvrirSession(r.id);
  redirect(valeurs.offre ? `/bienvenue?offre=${encodeURIComponent(valeurs.offre)}` : "/bienvenue");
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
  // Le pilotage se fait avec une adresse à part, choisie chez l'hébergeur. Les comptes de l'app sont tous des comptes ordinaires
  if (process.env.PILOTE_EMAIL && email === process.env.PILOTE_EMAIL.trim().toLowerCase()) await sql("update utilisateurs set admin=true, verifie=true where id=$1", [u.id]);
  await ouvrirSession(u.id);
  redirect("/tableau");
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
const zoneDe = (f: FormData) => { const d = [...new Set(f.getAll("departement").map(String))].filter((x) => DEPS.has(x)); return d.length === DEPS.size ? [] : d; }; // vide : toute la France
type Demande = { offre: string; clients: string; taille: string; prix: string; profil: string };
/** Prépare une recherche : on propose qui viser, la personne corrige ensuite. */
async function preparer(u: Utilisateur, v: Demande, deps: string[]): Promise<{ id: number } | { erreur: string }> {
  await charger(); await menage();
  if (!(await autorise(`ciblage:${u.id}`, 30, 24 * HEURE))) return { erreur: "Vous avez préparé beaucoup de recherches aujourd'hui. Revenez demain." };
  const codes = await cibler(v.offre, v.clients, iaActive() ? demander : undefined);
  return (await un<{ id: number }>("insert into recherches(utilisateur,offre,departements,codes,taille,prix,cree,profil,etat) values($1,$2,$3,$4,$5,$6,$7,$8,'brouillon') returning id",
    [u.id, v.offre, JSON.stringify(deps), JSON.stringify(codes), v.taille in TAILLES ? v.taille : "toutes", Number(v.prix) || null, maintenant(), estProfil(v.profil) ? v.profil : "toutes"]))!;
}
export async function proposer(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const valeurs = { offre: champ(f, "offre").trim().slice(0, 300), clients: champ(f, "clients").trim().slice(0, 200), taille: champ(f, "taille"), prix: champ(f, "prix").replace(/[^\d]/g, "").slice(0, 7), profil: champ(f, "profil") };
  if (valeurs.offre.length < 5) return { valeurs, erreur: "Décrivez ce que vous vendez en quelques mots." };
  const r = await preparer(u, valeurs, zoneDe(f));
  if ("erreur" in r) return { valeurs, erreur: r.erreur };
  redirect(`/recherche/${r.id}`);
}

/* --- L'accueil, puis les réglages de chacun --- */
const texteCourt = (f: FormData, n: string, max: number) => champ(f, n).replace(/\s+/g, " ").trim().slice(0, max);
export async function terminerAccueil(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const offre = texteCourt(f, "offre", 300), zone = zoneDe(f), profil = estProfil(champ(f, "profil")) ? champ(f, "profil") : "toutes";
  if (offre.length < 5) return { erreur: "Décrivez ce que vous vendez en quelques mots." };
  const r = await preparer(u, { offre, clients: "", taille: "toutes", prix: "", profil }, zone);
  if ("erreur" in r) return { erreur: r.erreur };
  await sql("update utilisateurs set prenom=$1, societe=$2, offre_defaut=$3, zone_defaut=$4, accueil=$5, profil_defaut=$7 where id=$6", [texteCourt(f, "prenom", 60) || null, texteCourt(f, "societe", 100) || null, offre, JSON.stringify(zone), maintenant(), u.id, profil]);
  revalidatePath("/", "layout");
  redirect(`/recherche/${r.id}`);
}
export async function passerAccueil() {
  const u = await exiger();
  await sql("update utilisateurs set accueil=$1 where id=$2", [maintenant(), u.id]);
  redirect("/tableau");
}
export async function enregistrerProfil(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger(), valeurs = { prenom: texteCourt(f, "prenom", 60), societe: texteCourt(f, "societe", 100) };
  await sql("update utilisateurs set prenom=$1, societe=$2 where id=$3", [valeurs.prenom || null, valeurs.societe || null, u.id]);
  revalidatePath("/", "layout");
  return { valeurs, ok: "C'est enregistré." };
}
export async function enregistrerActivite(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger(), offre = texteCourt(f, "offre", 300);
  await sql("update utilisateurs set offre_defaut=$1, zone_defaut=$2, profil_defaut=$4 where id=$3", [offre || null, JSON.stringify(zoneDe(f)), u.id, estProfil(champ(f, "profil")) ? champ(f, "profil") : "toutes"]);
  return { valeurs: { offre }, ok: "C'est enregistré. Votre prochaine recherche partira de là." };
}
async function bonPasse(id: number, passe: string): Promise<boolean> {
  const l = await un<{ passe: string | null }>("select passe from utilisateurs where id=$1", [id]);
  return Boolean(l?.passe) && verifier(passe.slice(0, 200), l!.passe!);
}
export async function changerAdresse(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  await charger();
  const email = champ(f, "email").trim().toLowerCase().slice(0, 200), valeurs = { email };
  if (!z.email().safeParse(email).success) return { valeurs, erreur: "Cette adresse e-mail n'est pas complète." };
  if (email === u.email) return { valeurs, erreur: "C'est déjà votre adresse." };
  if (!(await autorise(`adresse:${u.id}`, 10, HEURE))) return { valeurs, erreur: "Trop d'essais. Attendez une heure." };
  if (!(await bonPasse(u.id, champ(f, "passe")))) return { valeurs, erreur: "Le mot de passe ne correspond pas. Rien n'a été changé." };
  if (await un("select 1 from utilisateurs where email=$1", [email])) return { valeurs, erreur: "Un compte existe déjà avec cette adresse." };
  await sql("update utilisateurs set email=$1, verifie=false, admin=false, google=null where id=$2", [email, u.id]);
  await sql("delete from jetons where utilisateur=$1", [u.id]);
  const envoye = await envoyerVerification(u.id, email);
  revalidatePath("/", "layout");
  return { ok: envoye ? `C'est changé. Un lien de confirmation vient de partir vers ${email}.` : "C'est changé. Connectez-vous avec cette adresse la prochaine fois." };
}
export async function changerPasse(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger(), passe = champ(f, "passe");
  if (passe.length < 10 || passe.length > 200) return { erreur: "Choisissez un mot de passe d'au moins 10 caractères." };
  if (!(await autorise(`passe:${u.id}`, 10, HEURE))) return { erreur: "Trop d'essais. Attendez une heure." };
  if (!(await bonPasse(u.id, champ(f, "actuel")))) return { erreur: "Le mot de passe actuel ne correspond pas. Rien n'a été changé." };
  await sql("update utilisateurs set passe=$1 where id=$2", [await chiffrer(passe), u.id]);
  await garderSeulementIci(u.id);
  revalidatePath("/reglages");
  return { ok: "C'est changé. Vos autres appareils sont déconnectés." };
}
export async function fermerAutresSessions(): Promise<Etat> {
  const u = await exiger();
  await garderSeulementIci(u.id);
  revalidatePath("/reglages");
  return { ok: "C'est fait." };
}

export async function lancerRecherche(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  if (!u.verifie && emailActif()) return { erreur: "Confirmez d'abord votre adresse, avec le lien reçu par e-mail. Vous pouvez en demander un autre dans vos Réglages." };
  const id = Number(champ(f, "id"));
  const codes = [...new Set(f.getAll("code").flatMap((c) => choixValable(String(c).slice(0, 80)) ?? []))].slice(0, 40);
  if (!codes.length) return { erreur: "Choisissez au moins une activité, ou écrivez la vôtre." };
  const r = await un<{ etat: string }>("select etat from recherches where id=$1 and utilisateur=$2 and etat in ('brouillon','echec')", [id, u.id]);
  if (!r) return { erreur: "Cette recherche est déjà lancée." };
  const refus = await refusDeChercher(u, id, r.etat === "echec");
  if (refus) return { erreur: refus };
  const lance = await un("update recherches set codes=$1, etat='en_cours', erreur=null, lancee=$2 where id=$3 and etat in ('brouillon','echec') returning id", [JSON.stringify(codes.includes(TOUTES) ? [TOUTES] : codes), maintenant(), id]);
  if (!lance) return {}; // un double clic ne lance pas deux fois
  mettreEnFile(id);
  revalidatePath(`/recherche/${id}`);
  return {};
}

export async function debloquerFiche(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const r = await debloquer(u.id, Number(champ(f, "recherche")) || 0, Number(champ(f, "rang")) || 0);
  if (r.etat === "quota") return { erreur: "Vous n'avez plus de crédits." };
  if (r.etat !== "ok") return { erreur: "Cette entreprise n'est plus disponible." };
  await completer(r.siren);
  revalidatePath("/", "layout"); // les crédits restants sont affichés partout
  redirect(`/fiches/${r.siren}`);
}

export async function suivre(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const statut = champ(f, "statut");
  if (!(statut in STATUTS)) return { erreur: "Ce statut n'existe pas." };
  await sql("update fiches set statut=$1, note=$2 where utilisateur=$3 and siren=$4", [statut, champ(f, "note").slice(0, 2000), u.id, champ(f, "siren")]);
  revalidatePath("/fiches", "layout");
  return { ok: "Suivi enregistré." };
}

/** Changer l'étape depuis la liste, sans toucher aux remarques. */
export async function changerEtape(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const statut = champ(f, "statut");
  if (!(statut in STATUTS)) return { erreur: "Cette étape n'existe pas." };
  await sql("update fiches set statut=$1 where utilisateur=$2 and siren=$3", [statut, u.id, champ(f, "siren")]);
  revalidatePath("/", "layout");
  return {};
}
export async function donnerAvis(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const texte = champ(f, "texte").trim().slice(0, 2000), page = champ(f, "page").replace(/[^\w/-]/g, "").slice(0, 80) || "/";
  if (texte.length < 3) return { valeurs: { texte }, erreur: "Écrivez quelques mots." };
  if (!(await autorise(`avis:${u.id}`, LIMITES.avis, 24 * HEURE))) return { valeurs: { texte }, erreur: "Vous en avez déjà envoyé plusieurs aujourd'hui, merci. Revenez demain." };
  await sql("insert into avis(utilisateur,page,texte,cree) values($1,$2,$3,$4)", [u.id, page, texte, maintenant()]);
  revalidatePath("/pilotage");
  return { ok: "Merci, c'est bien reçu. Chaque avis est lu." };
}

/** Fin des crédits : on demande la même chose à ceux qui continuent et à ceux qui s'arrêtent. */
export async function envoyerBilan(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger();
  const valeurs = { contact: champ(f, "contact"), suite: champ(f, "suite"), texte: champ(f, "texte").trim().slice(0, 2000) };
  if (!["resultat", "sans_reponse", "pas_encore"].includes(valeurs.contact) || !(estPayante(valeurs.suite) || valeurs.suite === "non")) return { valeurs, erreur: "Il manque une réponse." };
  if (valeurs.texte.length < 3) return { valeurs, erreur: "Dites-nous en quelques mots ce qu'on devrait améliorer." };
  if (!(await autorise(`avis:${u.id}`, LIMITES.avis, 24 * HEURE))) return { valeurs, erreur: "Vous en avez déjà envoyé plusieurs aujourd'hui, merci. Revenez demain." };
  await sql("insert into avis(utilisateur,page,texte,cree,contact,suite) values($1,'/bilan',$2,$3,$4,$5)", [u.id, valeurs.texte, maintenant(), valeurs.contact, valeurs.suite]);
  revalidatePath("/", "layout");
  return {};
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
  if (!j?.utilisateur) return { erreur: "Ce lien a expiré ou a déjà servi. Demandez-en un autre dans vos Réglages." };
  await sql("update utilisateurs set verifie=true where id=$1", [j.utilisateur]);
  revalidatePath("/", "layout");
  redirect("/tableau");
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
  redirect("/tableau");
}

export async function appliquerCode(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger(), valeurs = { code: champ(f, "code").trim().slice(0, 30) }, e = etatFondateur(u);
  if (!(await autorise(`code:${u.id}`, 20, HEURE))) return { valeurs, erreur: "Trop d'essais. Attendez une heure." };
  if (!memeCode(valeurs.code)) return { valeurs, erreur: "Ce code n'est pas le bon. Recopiez-le tel qu'il est écrit." };
  if (!e.eligible) return { valeurs, erreur: "Ce code est réservé aux 50 premiers comptes." };
  if (!e.ouvert && !e.code) return { valeurs, erreur: "Cette offre est terminée." };
  await sql("update utilisateurs set fondateur=coalesce(fondateur,$1) where id=$2", [maintenant(), u.id]);
  revalidatePath("/", "layout");
  return {};
}
export async function reserverPrix(_: Etat, f: FormData): Promise<Etat> {
  const u = await exiger(), offre = champ(f, "offre");
  if (!PAYANTES.includes(offre as Payante)) return { erreur: "Cette formule n'existe pas." };
  if (!etatFondateur(u).remise) return { erreur: "Appliquez d'abord votre code." };
  await sql("update utilisateurs set fondateur_offre=$1 where id=$2", [offre, u.id]);
  revalidatePath("/", "layout");
  return {};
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
      ...(etatFondateur(u).remise && lire("stripe_coupon") ? { discounts: [{ coupon: lire("stripe_coupon") }] } : {}),
      customer: await clientStripe(u), customer_update: { name: "auto", address: "auto" }, billing_address_collection: "required", tax_id_collection: { enabled: true },
      client_reference_id: String(u.id), metadata: infos, subscription_data: { metadata: infos },
      success_url: `${adresseSite()}/reglages?paiement=ok`, cancel_url: `${adresseSite()}/reglages`,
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
  try { url = (await stripe().billingPortal.sessions.create({ customer: u.client_stripe, return_url: `${adresseSite()}/reglages`, locale: "fr", ...(lire("stripe_portail") ? { configuration: lire("stripe_portail") } : {}) })).url; }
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
  redirect("/pilotage");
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
export async function relierEmploi(_: Etat, f: FormData): Promise<Etat> {
  await exigerAdmin(); await charger();
  const id = champ(f, "identifiant").trim(), cle = champ(f, "cle").trim() || (await lireFrais("emploi_secret"));
  if (!id) { await regler("emploi_id", ""); await regler("emploi_secret", ""); revalidatePath("/pilotage"); return { ok: "Les offres d'emploi sont désactivées." }; }
  if (!cle || !(await jeton(id, cle))) return { valeurs: { identifiant: id }, erreur: "France Travail refuse ces identifiants. Vérifiez que l'application a bien accès à l'API Offres d'emploi." };
  await regler("emploi_id", id); await regler("emploi_secret", cle);
  revalidatePath("/pilotage");
  return { ok: "Flair voit maintenant les entreprises qui recrutent." };
}
export async function relierClaude(_: Etat, f: FormData): Promise<Etat> {
  await exigerAdmin(); await charger();
  const cle = champ(f, "cle").trim();
  if (cle && !cle.startsWith("sk-ant-")) return { erreur: "Cette clé commence par sk-ant-." };
  await regler("claude_cle", cle);
  revalidatePath("/pilotage");
  return { ok: cle ? "Le ciblage assisté est activé." : "Le ciblage assisté est désactivé." };
}
